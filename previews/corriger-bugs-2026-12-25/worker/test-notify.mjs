#!/usr/bin/env node
// Test du filtrage anti-bruit et de la mise en forme des notifications push
// (worker/src/notify.js, fonctions pures). Usage : node worker/test-notify.mjs
// — échoue (exit 1) à la moindre incohérence.

import {
  eventMatchesPrefs,
  changesForProfile as changesForProfileAt,
  buildNotificationPayload,
  summarizePushResults,
  addToTotals,
  DEFAULT_PREFS,
} from "./src/notify.js"

// Les événements des tests datent du 13/08/2026 : on fixe « maintenant » avant.
const NOW = new Date("2026-08-01T12:00:00Z")
const changesForProfile = (entries, prefs, options = {}) =>
  changesForProfileAt(entries, prefs, { now: NOW, ...options })

const fail = (msg) => {
  console.error(`✗ ${msg}`)
  process.exit(1)
}

const event = (over = {}) => ({
  uid: "u1",
  start: "2026-08-13T21:15",
  end: "2026-08-13T23:00",
  liste: "Liste 01",
  activity: "concert",
  category: "concert",
  location: "Victoria Hall",
  project: "OGP1",
  cancelled: false,
  ...over,
})

// --- eventMatchesPrefs -------------------------------------------------------

if (!eventMatchesPrefs(event(), DEFAULT_PREFS))
  fail("aucun filtre : tout événement devrait matcher")

if (
  eventMatchesPrefs(event({ liste: "Liste 02" }), {
    ...DEFAULT_PREFS,
    listes: ["Liste 01"],
  })
)
  fail("filtre listes : une autre liste ne devrait pas matcher")

if (
  !eventMatchesPrefs(event({ liste: "Liste 01" }), {
    ...DEFAULT_PREFS,
    listes: ["Liste 01"],
  })
)
  fail("filtre listes : la liste cochée devrait matcher")

if (
  eventMatchesPrefs(event({ category: "resa" }), {
    ...DEFAULT_PREFS,
    hiddenCategories: ["resa"],
  })
)
  fail("catégorie masquée : ne devrait pas matcher")

if (
  eventMatchesPrefs(event({ category: "repetition", liste: "Liste 04" }), {
    ...DEFAULT_PREFS,
    hiddenCatListes: { repetition: ["Liste 04"] },
  })
)
  fail("sous-case liste masquée dans une catégorie : ne devrait pas matcher")

// #144 : un service précis masqué dans une Liste (ex. « partielle (violons
// 1) » dans une Liste dont un musicien ne joue pas ces pupitres).
if (
  eventMatchesPrefs(
    event({ liste: "Liste 28b", activity: "partielle (violons 1)" }),
    {
      ...DEFAULT_PREFS,
      hiddenActivities: { "Liste 28b": ["partielle (violons 1)"] },
    },
  )
)
  fail("service masqué dans une liste : ne devrait pas matcher")

if (
  !eventMatchesPrefs(
    event({ liste: "Liste 28b", activity: "répétition tutti" }),
    {
      ...DEFAULT_PREFS,
      hiddenActivities: { "Liste 28b": ["partielle (violons 1)"] },
    },
  )
)
  fail(
    "service masqué dans une liste : les autres services de la liste devraient matcher",
  )

// Dièse laisse passer des variantes de casse pour un même service (observé
// sur une vraie Liste : « (sans OSR) » / « (Sans OSR) ») : la comparaison
// doit les traiter comme un seul et même service masqué.
if (
  eventMatchesPrefs(
    event({ liste: "Liste 10", activity: "partielle par pupitre (Sans OSR)" }),
    {
      ...DEFAULT_PREFS,
      hiddenActivities: { "Liste 10": ["partielle par pupitre (sans OSR)"] },
    },
  )
)
  fail(
    "service masqué dans une liste : une variante de casse devrait aussi matcher",
  )

// #146 : réplique côté worker le réglage « Afficher les services sans
// orchestre » de l'app — sans lui, ces services continuaient d'être notifiés
// (et de fuiter dans l'ICS abonné) même quand l'app les masque.
if (
  eventMatchesPrefs(event({ activity: "répétition (sans orchestre)" }), {
    ...DEFAULT_PREFS,
    showNoOrchestra: false,
  })
)
  fail(
    "showNoOrchestra désactivé : un service « sans orchestre » ne devrait pas matcher",
  )

if (
  eventMatchesPrefs(event({ activity: "générale piano" }), {
    ...DEFAULT_PREFS,
    showNoOrchestra: false,
  })
)
  fail("showNoOrchestra désactivé : une générale piano ne devrait pas matcher")

if (
  !eventMatchesPrefs(
    event({ activity: "répétition (sans orchestre)" }),
    DEFAULT_PREFS,
  )
)
  fail(
    "showNoOrchestra par défaut (affiché) : un service « sans orchestre » devrait matcher",
  )

// #169/#171 : les formes reconnues côté app (technique, chœur seul, « sans
// orch. » abrégé) doivent l'être aussi côté worker, sous peine de continuer à
// fuiter dans l'ICS abonné et les notifications malgré le réglage désactivé.
if (
  eventMatchesPrefs(event({ activity: "technique tv (sans orch.)" }), {
    ...DEFAULT_PREFS,
    showNoOrchestra: false,
  })
)
  fail(
    "showNoOrchestra désactivé : un service technique ne devrait pas matcher",
  )

if (
  eventMatchesPrefs(event({ activity: "musicale choeur" }), {
    ...DEFAULT_PREFS,
    showNoOrchestra: false,
  })
)
  fail(
    "showNoOrchestra désactivé : un service de chœur seul ne devrait pas matcher",
  )

if (
  !eventMatchesPrefs(event({ activity: "répétition avec choeur" }), {
    ...DEFAULT_PREFS,
    showNoOrchestra: false,
  })
)
  fail(
    "showNoOrchestra désactivé : un service avec orchestre ET chœur devrait toujours matcher",
  )

// Liste 16, 20/11/2026 : « raccord (chœur + orch.) » réunit les deux, sans
// le mot « avec » : il était masqué comme un chœur seul (retour du 18/10).
if (
  !eventMatchesPrefs(event({ activity: "raccord (chœur + orch.)" }), {
    ...DEFAULT_PREFS,
    showNoOrchestra: false,
  })
)
  fail(
    "showNoOrchestra désactivé : « raccord (chœur + orch.) » réunit orchestre et chœur, il devrait matcher",
  )

// --- anti-bruit : planning ---------------------------------------------------

const planningEntry = (over = {}) => ({
  added: [],
  removed: [],
  modified: [],
  ...over,
})

// Ajout / suppression : toujours notable.
{
  const items = changesForProfile(
    [planningEntry({ added: [event()], removed: [event({ uid: "u2" })] })],
    DEFAULT_PREFS,
  )
  if (items.length !== 2) fail(`ajout+suppression : ${items.length} ≠ 2 items`)
}

// Modification d'horaire : notable.
{
  const before = event({ start: "2026-08-13T20:00" })
  const after = event()
  const items = changesForProfile(
    [
      planningEntry({
        modified: [{ uid: "u1", fields: ["start"], before, after }],
      }),
    ],
    DEFAULT_PREFS,
  )
  if (items.length !== 1) fail("modification d'horaire : devrait être notable")
}

// Modification de simple activité (texte) : pas notable, silence.
{
  const before = event({ activity: "répétition" })
  const after = event({ activity: "répétition (+balance)" })
  const items = changesForProfile(
    [
      planningEntry({
        modified: [{ uid: "u1", fields: ["activity"], before, after }],
      }),
    ],
    DEFAULT_PREFS,
  )
  if (items.length !== 0)
    fail("modification d'activité seule : ne devrait pas notifier")
}

// Modification hors du profil (catégorie masquée) : filtrée.
{
  const before = event({ category: "resa", start: "2026-08-13T20:00" })
  const after = event({ category: "resa" })
  const items = changesForProfile(
    [
      planningEntry({
        modified: [{ uid: "u1", fields: ["start"], before, after }],
      }),
    ],
    { ...DEFAULT_PREFS, hiddenCategories: ["resa"] },
  )
  if (items.length !== 0)
    fail("catégorie masquée : la modification ne devrait pas notifier")
}

// --- anti-bruit : mémo --------------------------------------------------------

{
  const memoEntry = {
    type: "memo",
    programs: [
      {
        liste: "Liste 01",
        status: "modified",
        fields: [{ field: "effectif", before: "", after: "X" }],
        worksAdded: [],
        worksRemoved: [],
      },
      { liste: "Liste 02", status: "added" },
    ],
  }
  const all = changesForProfile([memoEntry], DEFAULT_PREFS)
  if (all.length !== 2) fail(`mémo sans filtre : ${all.length} ≠ 2 items`)

  const filtered = changesForProfile([memoEntry], {
    ...DEFAULT_PREFS,
    listes: ["Liste 01"],
  })
  if (filtered.length !== 1)
    fail(`mémo filtré par liste : ${filtered.length} ≠ 1 item`)

  // Une catégorie masquée ne doit pas filtrer un changement de mémo (pas lié
  // à une catégorie de service).
  const withHiddenCat = changesForProfile([memoEntry], {
    ...DEFAULT_PREFS,
    hiddenCategories: ["concert"],
  })
  if (withHiddenCat.length !== 2)
    fail(
      "mémo : une catégorie masquée ne devrait pas filtrer les changements de programme",
    )
}

// --- buildNotificationPayload -------------------------------------------------

{
  const p = buildNotificationPayload([{ liste: "Liste 01", text: "a" }])
  if (!p.title.includes("1 changement")) fail("titre au singulier incorrect")
  if (!p.url.includes("#liste-01")) fail(`lien profond incorrect : ${p.url}`)
}

{
  const p = buildNotificationPayload([
    { liste: "Liste 01", text: "a" },
    { liste: "Liste 02", text: "b" },
  ])
  if (!p.title.includes("2 changements")) fail("titre au pluriel incorrect")
  if (p.url !== "./")
    fail("plusieurs listes : le lien devrait pointer vers la racine")
}

{
  const items = Array.from({ length: 8 }, (_, i) => ({
    liste: "Liste 01",
    text: `item ${i}`,
  }))
  const p = buildNotificationPayload(items)
  if (!p.body.includes("de plus"))
    fail("troncature manquante au-delà de MAX_LINES")
}

// --- summarizePushResults / addToTotals ---------------------------------------

{
  const s = summarizePushResults([
    { kind: "sent", status: 201 },
    { kind: "sent", status: 201 },
    { kind: "expired", status: 410 },
    { kind: "failed", status: 403 },
    { kind: "failed", error: "TypeError" },
  ])
  if (s.attempted !== 5) fail(`attempted incorrect : ${s.attempted}`)
  if (s.sent !== 2) fail(`sent incorrect : ${s.sent}`)
  if (s.expired !== 1) fail(`expired incorrect : ${s.expired}`)
  if (s.failed !== 2) fail(`failed incorrect : ${s.failed}`)
  if (s.statuses["201"] !== 2) fail("détail des codes HTTP incorrect")
  // Une exception sans code HTTP doit rester visible : c'est le symptôme
  // d'une clé VAPID invalide, la panne qu'on cherche justement à détecter.
  if (s.statuses.TypeError !== 1) fail("exception non comptée dans statuses")
  if (s.reasons)
    fail("aucun outcome n'a de reason ici : reasons ne devrait pas apparaître")
}

// #158 : un code HTTP seul ne dit pas pourquoi ça casse — le texte renvoyé
// par le service push (reason) doit remonter, un seul exemple par code.
{
  const s = summarizePushResults([
    { kind: "failed", status: 400, reason: "BadJwtToken" },
    {
      kind: "failed",
      status: 400,
      reason: "un autre message pour le même code",
    },
    { kind: "failed", status: 403 },
  ])
  if (s.reasons?.["400"] !== "BadJwtToken")
    fail("reason manquante ou incorrecte pour le code 400")
  if ("403" in (s.reasons || {}))
    fail("un outcome sans reason ne devrait pas apparaître dans reasons")
}

{
  const s = summarizePushResults([])
  if (s.attempted !== 0 || s.sent !== 0) fail("cycle vide mal résumé")
}

{
  const summary = summarizePushResults([
    { kind: "sent", status: 201 },
    { kind: "failed", status: 403 },
  ])
  const first = addToTotals(null, summary)
  if (first.sent !== 1 || first.failed !== 1) fail("premier cumul incorrect")
  if (!first.since) fail("date de début du cumul manquante")
  const second = addToTotals(first, summary)
  if (second.sent !== 2 || second.attempted !== 4) fail("cumul non additif")
  if (second.since !== first.since)
    fail("la date de début du cumul ne doit jamais être réécrite")
}

// --- issue #207 : événements passés, mémo réduit au programme/effectif ------

{
  const past = event({ start: "2026-07-01T10:00", end: "2026-07-01T12:00" })
  const added = changesForProfile(
    [planningEntry({ added: [past] })],
    DEFAULT_PREFS,
  )
  if (added.length) fail("service passé ajouté : ne devrait pas notifier")
  const mod = changesForProfile(
    [
      planningEntry({
        modified: [
          {
            uid: "u1",
            fields: ["start"],
            before: { ...past, start: "2026-07-01T09:00" },
            after: past,
          },
        ],
      }),
    ],
    DEFAULT_PREFS,
  )
  if (mod.length) fail("service passé modifié : ne devrait pas notifier")
}

{
  const memo = (p) => ({
    type: "memo",
    programs: [{ liste: "Liste 01", ...p }],
  })
  const n = (p, o) => changesForProfile([memo(p)], DEFAULT_PREFS, o).length
  if (n({ status: "modified", fields: [{ field: "chef", after: "X" }] }))
    fail("changement de chef seul : ne devrait pas notifier")
  if (n({ status: "modified", fields: [{ field: "solistes", after: "X" }] }))
    fail("changement de solistes seul : ne devrait pas notifier")
  if (
    n({
      status: "modified",
      worksModified: [{ oeuvre: "A", fields: ["duree"] }],
    })
  )
    fail("détail d'une œuvre seul : ne devrait pas notifier")
  if (!n({ status: "modified", worksAdded: ["A — B"] }))
    fail("œuvre ajoutée : devrait notifier")
  if (!n({ status: "modified", fields: [{ field: "effectif", after: "X" }] }))
    fail("effectif : devrait notifier")
  const planning = [event({ end: "2026-07-01T12:00" })]
  if (n({ status: "added" }, { planning }))
    fail("série terminée : le mémo ne devrait pas notifier")
  if (!n({ status: "added" }, { planning: [event()] }))
    fail("série à venir : le mémo devrait notifier")
}

{
  const before = event({ liste: "Concours à définir", category: "concours" })
  const after = { ...before, liste: "Concours Premier.ère soliste des cors" }
  const entry = [
    { at: "x", modified: [{ uid: "u1", fields: ["liste"], before, after }] },
  ]
  const prefs = { ...DEFAULT_PREFS, listes: ["Concours à définir"] }
  if (changesForProfile(entry, prefs).length !== 1)
    fail("concours défini, abonné à « à définir » : devrait notifier")
  if (
    changesForProfile(entry, { ...DEFAULT_PREFS, listes: ["Liste 02"] }).length
  )
    fail("concours défini, autre liste : ne devrait pas notifier")
  const typo = [
    {
      at: "x",
      modified: [
        {
          uid: "u1",
          fields: ["liste"],
          before: event({ liste: "Liste 01" }),
          after: event({ liste: "Liste 1" }),
        },
      ],
    },
  ]
  if (changesForProfile(typo, DEFAULT_PREFS).length)
    fail("simple renommage de liste : ne devrait pas notifier")
}

// Salle renommée ou recapitalisée par Dièse : même lieu, rien à notifier.
{
  const move = (from, to) =>
    changesForProfile(
      [
        planningEntry({
          modified: [
            {
              uid: "u1",
              fields: ["location"],
              before: event({ location: from }),
              after: event({ location: to }),
            },
          ],
        }),
      ],
      DEFAULT_PREFS,
    ).length
  if (move("UM - Salle Marie LAGGÉ", "ML - Grande salle"))
    fail("salle renommée : ne devrait pas notifier")
  if (move("ML - Grande salle", "ML - grande salle"))
    fail("casse du lieu : ne devrait pas notifier")
  if (!move("ML - grande salle", "Victoria Hall de Genève"))
    fail("vrai changement de lieu : devrait notifier")
}

console.log("✓ notify.js OK — filtrage anti-bruit, mise en forme et compteurs")
