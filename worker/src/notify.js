// Bémol · notifications push — filtrage anti-bruit et mise en forme.
//
// Fonctions pures (aucun accès réseau/KV), testées par worker/test-notify.mjs.
// Prennent en entrée des entrées de data/changes.json (cf. CLAUDE.md pour le
// format exact) et le profil de filtres d'un abonné (mêmes champs que
// state.prefs côté app : listes, hiddenCategories, hiddenCatListes,
// hiddenActivities).

// Champs dont la modification fait rater quelque chose à un musicien :
// horaire, lieu, annulation. Les autres changements (activité…) n'y sont
// volontairement pas notifiés (bruit).
const NOTABLE_FIELDS = new Set(["start", "end", "location", "cancelled"])

export const DEFAULT_PREFS = {
  listes: [],
  hiddenCategories: [],
  hiddenCatListes: {},
  hiddenActivities: {},
  showCancelled: true,
  showNoOrchestra: true,
}

// Reprise de isNoOrchestra() (app.js) : même détection, dupliquée ici car le
// worker n'a pas accès au code de la page statique (cf. listeSlug() plus bas,
// même principe). Partagée avec le filtre de l'abonnement ICS (index.js).
// worker/test.mjs vérifie qu'elle classe chaque service du planning comme
// celle d'app.js (#169/#171).
export function isNoOrchestra(activity) {
  return (
    /sans orch(estre|\.|,)|sans osr/i.test(activity) ||
    /générale piano/i.test(activity) ||
    /technique/i.test(activity) ||
    (/choeur|chœur/i.test(activity) && !/avec|orch/i.test(activity))
  )
}

// Un événement du planning concerne-t-il ce profil ? Mêmes règles que le
// filtre de l'abonnement ICS (cf. filterIcs), à une exception près : on
// ignore volontairement showCancelled — une annulation doit être notifiée
// même si les services annulés sont masqués de l'affichage.
export function eventMatchesPrefs(event, prefs) {
  const listes = prefs.listes || []
  const hiddenCategories = prefs.hiddenCategories || []
  const hiddenCatListes = prefs.hiddenCatListes || {}
  const hiddenActivities = prefs.hiddenActivities || {}
  if (listes.length && !listes.includes(event.liste)) return false
  if (hiddenCategories.includes(event.category)) return false
  if ((hiddenCatListes[event.category] || []).includes(event.liste))
    return false
  // Comparaison insensible à la casse/espaces (cf. worker/src/index.js) :
  // Dièse laisse passer des variantes de casse pour un même service.
  const hidden = hiddenActivities[event.liste] || []
  if (hidden.length) {
    const key = event.activity.trim().toLowerCase()
    if (hidden.some((h) => h.trim().toLowerCase() === key)) return false
  }
  if (prefs.showNoOrchestra === false && isNoOrchestra(event.activity))
    return false
  return true
}

// Heure de Genève « 2026-08-13T21:15 », au format de planning.json (le worker
// tourne en UTC, alors que start/end sont en heure locale).
function genevaNow(now) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris" /* = Genève */,
    dateStyle: "short",
    timeStyle: "short",
  })
    .format(now)
    .replace(" ", "T")
}

// Un service déjà terminé n'a plus rien à faire notifier (même règle que le
// journal « Modifications » de l'app, cf. isPastEvent, retour #184 ; issue
// #207). Pour une modif, on juge l'état après changement.
function isPast(event, nowLocal) {
  return event.end < nowLocal
}

// Une liste dont tous les services sont passés (le mémo n'a pas d'horaire
// propre). Sans planning connu, on ne peut pas le dire : on notifie.
function isListeFinished(liste, planning, nowLocal) {
  const events = (planning || []).filter((e) => e.liste === liste)
  return events.length > 0 && events.every((e) => isPast(e, nowLocal))
}

// Un concours dont le poste était « à définir » vient d'être précisé (même
// règle que isConcoursDefini() d'app.js, issue #178).
function isConcoursDefini(mod) {
  return (
    mod.fields.includes("liste") &&
    /à définir/i.test(mod.before?.liste || "") &&
    !/à définir/i.test(mod.after?.liste || "")
  )
}

// Reprise de normText() et canonicalLocation() (app.js) : Dièse renomme ou
// recapitalise ses salles (« UM - Salle Marie LAGGÉ » → « ML - Grande salle »
// → « ML - grande salle ») sans que le lieu change. « Modifs » l'ignore déjà ;
// sans cela, chaque renommage notifiait un faux changement de lieu.
// worker/test.mjs vérifie que les deux versions donnent la même chose.
export function canonicalLocation(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\-–—→]+\s*/, "")
    .replace(/\s*[.\-–—→]+$/, "")
    .replace(/^um\b/, "ml")
    .replace(/salle marie lagge/, "grande salle")
}

function isNotableField(field, { before, after }) {
  if (field === "location")
    return (
      canonicalLocation(before?.location) !== canonicalLocation(after?.location)
    )
  return NOTABLE_FIELDS.has(field)
}

// Changements de planning notables d'une entrée de changes.json, pour un profil.
function planningChangesFor(entry, prefs, nowLocal) {
  const items = []
  for (const event of entry.added || [])
    if (eventMatchesPrefs(event, prefs) && !isPast(event, nowLocal))
      items.push({
        liste: event.liste,
        text: describePlanningChange("added", event),
      })
  for (const event of entry.removed || [])
    if (eventMatchesPrefs(event, prefs) && !isPast(event, nowLocal))
      items.push({
        liste: event.liste,
        text: describePlanningChange("removed", event),
      })
  for (const mod of entry.modified || []) {
    const defini = isConcoursDefini(mod)
    if (!defini && !mod.fields.some((f) => isNotableField(f, mod))) continue
    // Concours défini : l'abonné a coché « Concours à définir », donc on le
    // juge sur l'ancien état (la liste d'après n'est pas dans ses filtres).
    if (!eventMatchesPrefs(defini ? mod.before : mod.after, prefs)) continue
    if (isPast(mod.after, nowLocal)) continue
    items.push({
      liste: mod.after.liste,
      text: describePlanningChange(
        "modified",
        mod.after,
        mod.fields,
        mod.before,
      ),
    })
  }
  return items
}

// Changements de mémo notables pour un profil : le programme (œuvres, ou
// programme ajouté/retiré) et l'effectif (issue #207). Chef, solistes, durée
// et détails d'une œuvre ne notifient pas. Filtré par liste, et ignoré pour
// une série entièrement passée.
function isNotableProgram(p) {
  if (p.status !== "modified") return true
  return (
    (p.fields || []).some((f) => f.field === "effectif") ||
    Boolean(p.worksAdded?.length) ||
    Boolean(p.worksRemoved?.length)
  )
}

function memoChangesFor(entry, prefs, planning, nowLocal) {
  const listes = prefs.listes || []
  return (entry.programs || [])
    .filter((p) => !listes.length || listes.includes(p.liste))
    .filter(isNotableProgram)
    .filter((p) => !isListeFinished(p.liste, planning, nowLocal))
    .map((p) => ({ liste: p.liste, text: describeMemoProgram(p) }))
}

// "2026-08-13T21:15" → "13/08 21h15"
function shortDate(iso) {
  const [datePart, timePart] = iso.split("T")
  const [, m, d] = datePart.split("-")
  const [h, mi] = (timePart || "00:00").split(":")
  return `${d}/${m} ${h}h${mi}`
}

function describePlanningChange(kind, event, fields, before) {
  const when = shortDate(event.start)
  if (kind === "added")
    return `${event.liste} : nouveau service — ${event.activity} le ${when}`
  if (kind === "removed")
    return `${event.liste} : service supprimé — ${event.activity} du ${when}`
  // modified
  if (fields.includes("liste") && /à définir/i.test(before.liste || ""))
    return `${event.liste} : concours défini — ${event.activity} le ${when}`
  if (fields.includes("cancelled"))
    return event.cancelled
      ? `${event.liste} : ${event.activity} du ${shortDate(before.start)} annulé`
      : `${event.liste} : ${event.activity} du ${when} — annulation levée`
  if (fields.includes("start") || fields.includes("end"))
    return `${event.liste} : ${event.activity} du ${shortDate(before.start)} déplacé → ${when}`
  if (fields.includes("location"))
    return `${event.liste} : ${event.activity} du ${when} change de lieu → ${event.location}`
  return `${event.liste} : ${event.activity} du ${when} modifié`
}

function describeMemoProgram(p) {
  if (p.status === "added") return `${p.liste} : nouveau programme au mémo`
  if (p.status === "removed") return `${p.liste} : programme retiré du mémo`
  const bits = []
  const effectif = (p.fields || []).find((f) => f.field === "effectif")
  if (effectif) bits.push("effectif modifié")
  if (p.worksAdded?.length) bits.push(`+ ${p.worksAdded.join(", ")}`)
  if (p.worksRemoved?.length) bits.push(`− ${p.worksRemoved.join(", ")}`)
  if (!bits.length) bits.push("détails mis à jour")
  return `${p.liste} : programme modifié — ${bits.join(" · ")}`
}

// Reprise de listeSlug() (app.js) : même transformation, dupliquée ici car le
// worker n'a pas accès au code de la page statique.
function listeSlug(liste) {
  const slug = liste
    .replace(/^Liste\s+/i, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return `liste-${slug}`
}

// Tous les changements notables d'un lot d'entrées (déjà triées du plus
// ancien au plus récent), pour un profil donné. `options.planning` : les
// événements de planning.json (pour reconnaître une série terminée) ;
// `options.now` : l'instant présent (injectable pour les tests).
export function changesForProfile(entries, prefs, options = {}) {
  const nowLocal = genevaNow(options.now || new Date())
  const items = []
  for (const entry of entries) {
    if (entry.type === "memo")
      items.push(...memoChangesFor(entry, prefs, options.planning, nowLocal))
    else items.push(...planningChangesFor(entry, prefs, nowLocal))
  }
  return items
}

// Regroupe les changements en une seule notification (jamais de rafale).
const MAX_LINES = 5

export function buildNotificationPayload(items) {
  const n = items.length
  const listes = [...new Set(items.map((i) => i.liste))]
  const listesLabel = listes.length === 1 ? listes[0] : "tes listes"
  const title =
    n === 1
      ? `Bémol — 1 changement dans ${listesLabel}`
      : `Bémol — ${n} changements dans ${listesLabel}`
  const lines = items.slice(0, MAX_LINES).map((i) => i.text)
  if (n > MAX_LINES) lines.push(`… et ${n - MAX_LINES} de plus.`)
  return {
    title,
    body: lines.join("\n"),
    url: listes.length === 1 ? `./#${listeSlug(listes[0])}` : "./",
  }
}

// --- Compteurs d'envoi -------------------------------------------------------
//
// Les échecs de sendPush() (endpoint refusé par Apple/Google, abonnement
// expiré, clé VAPID invalide…) ne se voient nulle part : ils partent dans un
// console.error que personne ne lit, et le musicien voit « Activées » sans
// jamais rien recevoir. On agrège donc le résultat de chaque cycle dans le KV
// (cf. runScheduled), relu par le workflow « Diagnostic notifications ».
//
// Ne retient QUE des comptes, jamais un endpoint ni une clé d'appareil : le
// diagnostic les publie dans des journaux d'Actions publics. Seule exception :
// `reasons`, le texte d'erreur renvoyé par le service push lui-même (Apple,
// Google…) — un message générique du protocole ("BadJwtToken"…), jamais une
// donnée d'appareil, mais le seul moyen de distinguer une config cassée d'un
// incident ponctuel quand tout part en 400 (cf. issue #158).

// `outcomes` : un verdict par envoi tenté — "sent" (accepté par le service
// push), "expired" (404/410, abonnement périmé, effacé du KV) ou "failed"
// (tout le reste : HTTP non-2xx, exception de signature…). `statuses` garde le
// détail des codes HTTP rencontrés, `reasons` un exemple de texte d'erreur par
// code — seuls indices utiles quand ça casse.
export function summarizePushResults(outcomes) {
  const summary = { attempted: outcomes.length, sent: 0, expired: 0, failed: 0 }
  const statuses = {}
  const reasons = {}
  for (const o of outcomes) {
    summary[o.kind] = (summary[o.kind] || 0) + 1
    const label = o.status ? String(o.status) : o.error || "exception"
    statuses[label] = (statuses[label] || 0) + 1
    // Un seul exemple par code suffit à diagnostiquer — pas la peine de
    // garder un doublon par abonné concerné par la même panne.
    if (o.reason && !reasons[label]) reasons[label] = o.reason
  }
  summary.statuses = statuses
  if (Object.keys(reasons).length) summary.reasons = reasons
  return summary
}

// Cumul depuis toujours, pour distinguer « ça n'a jamais marché » de « une
// panne récente ». Les compteurs sont additionnés cycle par cycle ; le cron
// est unique (toutes les 15 min), donc pas de concurrence à craindre.
export function addToTotals(totals, summary) {
  const base = totals || { attempted: 0, sent: 0, expired: 0, failed: 0 }
  return {
    attempted: (base.attempted || 0) + summary.attempted,
    sent: (base.sent || 0) + summary.sent,
    expired: (base.expired || 0) + summary.expired,
    failed: (base.failed || 0) + summary.failed,
    since: base.since || new Date().toISOString(),
  }
}
