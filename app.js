// Bémol · Planning OSR — logique de l'application (sans dépendance, sans build)

const CATEGORIES = {
  concert: "Concert",
  representation: "Représentation (opéra/ballet)",
  generale: "Générale / Raccord",
  italienne: "Italienne / Scène & orch.",
  enregistrement: "Enregistrement",
  repetition: "Répétition / Lecture",
  concours: "Concours / Auditions / Titularisations",
  autre: "Autre",
  resa: "Résa de salles",
}

// Regroupement des Listes par genre de production, pour le filtre « par liste »
// des Réglages (#128 : remplace l'ancien filtre par type d'activité, jugé peu
// utile car il ne distinguait que répétition/générale/italienne d'une même
// production). Dièse ne fournit aucun champ « genre » : on le déduit du nom de
// la Liste et des catégories de ses services (cf. listeGenre ci-dessous), avec
// « autre » en repli pour tout ce qui ne correspond à aucun motif connu
// (Conseils de Fondation, réservations de salle, projets ponctuels…).
const GENRE_ORDER = [
  "symphonique",
  "chambre",
  "jeune-public",
  "opera",
  "concours",
  "autre",
]
const GENRE_LABELS = {
  symphonique: "Symphonique",
  chambre: "Musique de chambre",
  "jeune-public": "Scolaire / Jeune public",
  opera: "Opéra / Ballet",
  concours: "Concours / Auditions / Titularisations",
  autre: "Autre",
}

// Code couleur (#109) : une couleur par Liste (production), stable sur tous
// ses services (répétition, générale, concert…) plutôt que par type de
// service. Indice dérivé d'un hash du nom de la Liste (pas d'état à stocker :
// une même Liste retombe toujours sur la même couleur) dans une palette de
// LISTE_COLOR_COUNT teintes qui tournent, comme les calendriers colorés d'un
// agenda classique (au-delà de LISTE_COLOR_COUNT Listes actives à la fois,
// la couleur peut se répéter).
const LISTE_COLOR_COUNT = 12

function listeColorClass(liste) {
  let hash = 0
  for (let i = 0; i < liste.length; i++)
    hash = (hash * 31 + liste.charCodeAt(i)) | 0
  return `liste-color-${Math.abs(hash) % LISTE_COLOR_COUNT}`
}

// Services qui ne concernent pas les musicien·nes de l'orchestre (répétition
// chef+soliste(s)+piano, travail technique seul, chœur seul…) : cette
// distinction traverse plusieurs catégories (répétition, générale…) et
// n'existe pas comme catégorie à part entière côté Dièse — on la repère à
// plusieurs indices dans le libellé de l'activité :
// - la mention « (sans orchestre) » que Dièse ajoute elle-même (issue #116),
//   mais aussi sous des formes abrégées non détectées jusqu'ici (« sans
//   orch. », « sans orch, », « sans OSR » — issue #169) ;
// - « générale piano » des productions lyriques (chef+solistes+piano, sans
//   l'orchestre — Dièse ne l'annote pas « sans orchestre » sur celle-ci,
//   issue #117) ;
// - « technique » (technique RTS, technique vidéo…), toujours sans musicien
//   d'orchestre (issue #169) ;
// - une activité qui mentionne le chœur sans mentionner l'orchestre qui
//   l'accompagnerait (« musicale choeur », « raccord choeur seul ») : à
//   distinguer d'un service qui réunit orchestre et chœur, formulé
//   « (répétition/session) avec choeur(s) » (issue #169) ou
//   « raccord (chœur + orch.) ».
// Reprise par le worker (worker/src/notify.js) ; worker/test.mjs vérifie que
// les deux classent pareil chaque service du planning.
function isNoOrchestra(e) {
  const a = e.activity
  return (
    /sans orch(estre|\.|,)|sans osr/i.test(a) ||
    /générale piano/i.test(a) ||
    /technique/i.test(a) ||
    (/choeur|chœur/i.test(a) && !/avec|orch/i.test(a))
  )
}

// Abréviations de lieux, du plus spécifique au plus générique. Comparées en
// forme canonique (cf. canonicalLocation) : « UM - Salle Marie LAGGÉ » couvre
// aussi « ML - grande salle (st. A, B & P) », nouveau nom Dièse de la salle.
const LOCATION_SHORT = [
  ["Victoria Hall", "VH"],
  ["UM - Salle Marie LAGGÉ", "UM-ML"],
  ["UM - Studio", "UM-St."],
  ["ML - Tous les espaces", "UM"],
  ["Grand Théâtre - fosse", "GTG fosse"],
  ["Grand Théâtre de Genève", "GTG"],
  ["Grand Théâtre", "GTG"],
  ["Bâtiment des Forces Motrices", "BFM"],
  ["Théâtre de Beaulieu, Lausanne", "Beaulieu"],
  ["Arena de Genève", "Arena"],
  ["Genève-Plage", "Gve-Plage"],
  ["Salle Franz Liszt", "S. Liszt"],
  ["Auditorium Florimont", "Florimont"],
  ["Ecole Internationale de Genève", "Ecolint"],
  ["Institut Jaques-Dalcroze", "IJD"],
  ["Théâtre de la Cité Bleue", "Cité Bleue"],
  ["Kultur und Kongresszentrum Luzern", "KKL Luzern"],
  ["Rosey Concert Hall", "Rosey"],
  ["La Grange au Lac, Evian", "Evian"],
  ["Salle de Musique, La-Chaux-de-Fonds", "Chx-de-Fds"],
  ["Casino Bern", "Casino Bern"],
  ["Stadtcasino Basel", "Basel"],
  ["Tonhalle, Zürich", "Tonhalle"],
  ["à définir", "à définir"],
  ["lieu à définir", "à définir"],
]

const FIELD_LABELS = {
  start: "début",
  end: "fin",
  liste: "liste",
  activity: "activité",
  location: "lieu",
  project: "programme",
  cancelled: "statut",
  category: "catégorie",
}

const DAY_NAMES = ["Di", "Lu", "Ma", "Me", "Je", "Ve", "Sa"]
const DAY_NAMES_LONG = [
  "dimanche",
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
]
const MONTH_NAMES = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
]
const RECENT_DAYS = 14

const state = {
  events: [],
  changes: [],
  modifsFilter: null,
  productions: {}, // Liste → { chef, solistes, effectif, duree, info, contraires, tenue, works:[{ oeuvre, instrumentation, remarques, remarquesCordes, percussions, claviers, extra, detail, note, duree }], serviceWorks:{ uid: [n,...] }, serviceNotes:{ uid: texte } } (mémo de production, généré par scripts/update-memo.mjs)
  venues: [], // [{ match, name?, address, geo }] — adresses postales des salles (venues.json)
  salles: null, // occupation des salles d'Uni Mail (data/salles.json, scripts/update-salles.mjs)
  sallesDay: null, // jour affiché par la vue Salles (Date à minuit)
  updatedAt: null,
  season: null,
  seasonListes: new Set(), // noms des Listes de la saison (cf. loadData)
  view: null,
  paperFrom: "document", // onglet d'origine du calendrier papier / détail des Listes / salles
  recentUids: new Map(), // uid → date du dernier changement récent
  recentListes: new Map(), // liste (programme) → date du dernier changement récent du mémo
  prefs: loadPrefs(),
  searchOpen: false, // recherche ouverte depuis la loupe (setSearch)
}

function loadPrefs() {
  const defaults = {
    hiddenCategories: ["resa"],
    showNoOrchestra: true,
    showCancelled: true,
    // Repères vacances scolaires + jours fériés dans la Grille : une zone
    // (GE, VD ou France voisine) affichée si son code figure dans ce tableau
    // — cases à cocher indépendantes et additionnables (#191). Les trois
    // zones sont affichées par défaut. Codes en dur (et non déduits de
    // REGIONS, cf. plus bas) car `loadPrefs()` s'exécute à l'initialisation
    // de `state`, avant que `REGIONS` ne soit défini plus loin dans ce fichier.
    holidayRegions: ["GE", "VD", "FR"],
    listes: [], // listes sélectionnées ; vide = toutes les listes
    // Filtre fin « type d'activité → liste » : pour un type NON masqué
    // globalement (absent de hiddenCategories), listes masquées à l'intérieur
    // de ce seul type. { [catégorie]: ["Liste 04", …] }
    hiddenCatListes: {},
    // Filtre fin « service → liste » (#144) : au sein d'une Liste dont
    // certains services de répétition sont spécifiques à un pupitre (ex.
    // Liste 28b : « partielle (violons 1) », « partielle bois »…), services
    // masqués. { [liste]: ["partielle (violons 1)", …] } — libellés exacts
    // du champ `activity`, cf. partialActivitiesFor().
    hiddenActivities: {},
    // "auto" (suit prefers-color-scheme), "light" ou "dark"
    theme: "auto",
  }
  try {
    const stored = JSON.parse(localStorage.getItem("bemol-prefs") || "{}")
    // Migration : l'ancien filtre « liste » (une seule) devient « listes » (plusieurs)
    if (typeof stored.liste === "string" && !("listes" in stored))
      stored.listes = stored.liste ? [stored.liste] : []
    delete stored.liste
    // Migration (#128) : le sous-filtre « type d'activité → liste » a été retiré
    // des Réglages (remplacé par le regroupement par genre du filtre « liste »)
    // ; on efface d'éventuelles valeurs qu'aucune UI ne permettrait plus de
    // corriger, pour ne pas laisser un service masqué sans recours.
    delete stored.hiddenCatListes
    // Même chose pour les types masqués en entier : plus aucune case ne permet
    // de les réafficher.
    delete stored.hiddenCategories
    // Migration (#117) : « hideNoOrchestra » (négatif) devient « showNoOrchestra »
    // (positif, cohérent avec showCancelled/showHolidays)
    if ("hideNoOrchestra" in stored && !("showNoOrchestra" in stored))
      stored.showNoOrchestra = !stored.hideNoOrchestra
    delete stored.hideNoOrchestra
    // Migration (#191) : la case unique « showHolidays » devient un choix par
    // zone, additionnable (holidayRegions) — true valait « les trois zones »,
    // false valait « aucune ».
    if ("showHolidays" in stored && !("holidayRegions" in stored))
      stored.holidayRegions = stored.showHolidays ? ["GE", "VD", "FR"] : []
    delete stored.showHolidays
    return { ...defaults, ...stored }
  } catch {
    return defaults
  }
}

function storePrefs() {
  localStorage.setItem("bemol-prefs", JSON.stringify(state.prefs))
}

function savePrefs() {
  storePrefs()
  syncProfile()
}

// --- Mode sombre -------------------------------------------------------------
// "auto" suit la préférence système ; sinon la préférence utilisateur force le
// thème. Les couleurs réelles sont définies en CSS (variables, cf. style.css) ;
// ici on ne fait que poser l'attribut data-theme. La barre d'état PWA (meta
// theme-color d'index.html) reste à la couleur de l'en-tête, invariante par
// thème.
const prefersDarkMedia = window.matchMedia("(prefers-color-scheme: dark)")

function isDarkTheme() {
  if (state.prefs.theme === "dark") return true
  if (state.prefs.theme === "light") return false
  return prefersDarkMedia.matches
}

function applyTheme() {
  document.documentElement.dataset.theme = isDarkTheme() ? "dark" : "light"
}

applyTheme()
prefersDarkMedia.addEventListener("change", () => {
  if (state.prefs.theme === "auto") applyTheme()
})

// --- Utilitaires dates -----------------------------------------------------

// Les dates du JSON sont des chaînes locales "2026-08-13T21:15". Un jour seul
// ("2026-10-17", vacances scolaires) se lirait à minuit UTC, donc la veille à
// l'ouest de Greenwich : on le prend à minuit local.
const parseDate = (s) => new Date(s.length === 10 ? `${s}T00:00` : s)

function localKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function firstMondayOfAugust(year) {
  const d = new Date(year, 7, 1)
  d.setDate(1 + ((8 - d.getDay()) % 7))
  return d
}

// saison d'une date : année N si date ∈ [1er lundi d'août N, 1er lundi d'août N+1)
function seasonYear(date) {
  const y = date.getFullYear()
  return date >= firstMondayOfAugust(y) ? y : y - 1
}

const seasonLabel = (y) => `Saison ${y}-${String(y + 1).slice(2)}`

function addDays(d, n) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

function fmtDay(d, withYear = false, longDay = false) {
  const date = d.getDate() === 1 ? "1er" : d.getDate()
  const dayName = longDay ? DAY_NAMES_LONG[d.getDay()] : DAY_NAMES[d.getDay()]
  return `${dayName} ${date} ${MONTH_NAMES[d.getMonth()]}${withYear ? " " + d.getFullYear() : ""}`
}

// Formatte une plage de dates ("Du ... au ..."), en n'affichant l'année
// qu'une seule fois (sur la borne de fin) quand les deux bornes tombent la
// même année civile. Jours en toutes lettres (« samedi », pas « Sa ») : il
// s'agit ici de prose (détail des vacances scolaires), pas d'un en-tête de
// grille compact.
function fmtDateRange(start, end) {
  const sameYear = start.getFullYear() === end.getFullYear()
  return `Du ${fmtDay(start, !sameYear, true)} au ${fmtDay(end, true, true)}`
}

function fmtTime(s) {
  return s && s.includes("T") ? s.slice(11) : ""
}

// « 20:05 » : heure locale d'une Date.
function fmtClock(d) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

// Instant UTC (« 2026-10-15T18:00:55Z » : updatedAt, date d'un relevé) en
// date et heure locales. Le couper à 16 caractères en retirerait le Z : l'heure
// UTC se lirait alors comme une heure de Genève (deux heures de moins l'été).
function fmtInstant(iso, withTime = true) {
  const d = new Date(iso)
  return withTime ? `${fmtDay(d, true)} ${fmtClock(d)}` : fmtDay(d, true)
}

function fmtDateStr(s, withTime = true) {
  const d = parseDate(s)
  const base = fmtDay(d, true)
  return withTime && s.includes("T") ? `${base} ${fmtTime(s)}` : base
}

const LOCATION_SHORT_KEYS = LOCATION_SHORT.map(([full, short]) => [
  canonicalLocation(full),
  short,
])

// Les studios d'Uni Mail gardent leur lettre (« UM-St. B »), et la grande
// salle les studios qui lui sont adjoints (« UM-ML +St. ABP ») : sur une même
// Liste, les partielles se répartissent entre studios (retour sur #247).
function uniMailStudios(key) {
  const studio = key.match(/^ml - studio ([a-z])\b/)
  if (studio) return `UM-St. ${studio[1].toUpperCase()}`
  const extra = key.match(
    /^ml - grande salle \(\+? ?(?:st\.|studios) ([a-z, &]+)\)/,
  )
  if (extra)
    return `UM-ML +St. ${extra[1].replace(/[^a-z]/g, "").toUpperCase()}`
  return null
}

function shortLocation(loc) {
  if (!loc) return ""
  const key = canonicalLocation(loc)
  const studios = uniMailStudios(key)
  if (studios) return studios
  for (const [full, short] of LOCATION_SHORT_KEYS)
    if (key.includes(full)) return short
  return loc.length > 18 ? loc.slice(0, 16) + "…" : loc
}

// Fiche d'une salle (adresse postale, coordonnées) dans venues.json, ou null si
// le lieu n'y figure pas. Dièse ne donne que des noms d'usage internes
// (« UM - Salle Marie LAGGÉ », « HUG »…) : sans cette table, une app de plans
// n'a rien à se mettre sous la dent. Même table que le calendrier abonnable
// (scripts/build-ics.mjs), vérifiée par scripts/check-venues.mjs.
function venue(loc) {
  if (!loc) return null
  const key = loc
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
  return state.venues.find((v) => new RegExp(v.match).test(key)) || null
}

// Pas de plan à proposer si le lieu n'est pas encore connu (placeholders
// utilisés par Dièse en attendant confirmation).
function mapsUrl(loc) {
  if (!loc || /^(lieu )?à définir/i.test(loc.trim())) return null
  const v = venue(loc)
  // Adresse postale quand on la connaît. Sinon, repli sur le libellé brut, en
  // lui ajoutant la ville s'il n'en mentionne aucune (ambigu hors du contexte
  // genevois).
  const query = v
    ? `${v.name || loc}, ${v.address}`
    : /,|genève/i.test(loc)
      ? loc
      : `${loc}, Genève`
  return `https://maps.google.com/?q=${encodeURIComponent(query)}`
}

function shortListe(liste) {
  const m = liste.match(/^Liste (.+)$/)
  if (!m) return liste.length > 10 ? liste.slice(0, 9) + "…" : liste
  return /^\d/.test(m[1]) ? "L" + m[1] : m[1]
}

// Normalise une chaîne pour la recherche : insensible à la casse et aux
// accents (« dvorak » retrouve « Dvořák »), aux ligatures (« choeur »
// retrouve « Chœur ») et à la forme de l'apostrophe (le mémo écrit « Les
// Nuits d’été », un clavier tape « d'été »).
function normalizeSearch(s) {
  return (s || "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .trim()
}

// --- Vacances scolaires & jours fériés (repères de la vue Grille) ------------
// À la demande des musiciens : montrer dans la Grille quand les écoles sont en
// vacances (utile pour caler ses propres congés) et les jours fériés (qui
// décalent souvent les services), pour le canton de Genève, le canton de
// Vaud ET la France voisine (zone A : académies de Lyon, Grenoble,
// Clermont-Ferrand).
//
// • Les JOURS FÉRIÉS sont CALCULÉS (fêtes fixes + fêtes mobiles dérivées de
//   Pâques) : fiables pour n'importe quelle saison, rien à maintenir.
// • Les VACANCES SCOLAIRES n'obéissent à aucune règle simple : leurs dates
//   sont SAISIES À LA MAIN ci-dessous, depuis les sources officielles :
//   ge.ch (Genève), le calendrier .ics de vd.ch (Vaud) et, pour la zone A, le
//   jeu de données « Calendrier scolaire » du ministère de l'Éducation
//   nationale (data.education.gouv.fr ; la page education.gouv.fr bloque les
//   accès automatisés). Toutes revérifiées ligne à ligne le 09/10/2026 (#203).
//   À prolonger quand une source publie la suite.
//
// Une région vaut "GE" (Genève), "VD" (Vaud) ou "FR" (France voisine, zone A).
const REGION_LABEL = {
  GE: "Genève",
  VD: "Vaud",
  FR: "France voisine (zone A)",
}
// Ordre d'affichage stable des régions (dégradés de couleur, lignes de vacances…).
const REGIONS = Object.keys(REGION_LABEL)

// Vacances scolaires, en jours calendaires INCLUS (week-ends compris) : `start`
// = premier jour sans école, `end` = dernier jour sans école (veille de la
// reprise). Les sources ne donnent souvent que les jours de semaine (« du lundi
// 19 au vendredi 23 octobre ») : on y ajoute les week-ends attenants. Les ponts
// (Ascension, Jeûne genevois) restent limités à leurs deux jours, comme dans le
// calendrier vaudois. Format "AAAA-MM-JJ".
const VACANCES_SCOLAIRES = [
  // Genève — source : ge.ch, une page par année scolaire
  // (www.ge.ch/vacances-scolaires-jours-feries/vacances-scolaires-2026-2027…),
  // publiées jusqu'en 2029-2030.
  // Vacances d'été : pages ge.ch ci-dessus (« du lundi 5 juillet au mercredi 25
  // août 2027 »…), week-end précédent inclus. Été 2026 non saisi : la page
  // 2025-2026 de ge.ch n'est plus en ligne (dates à confirmer).
  { region: "GE", nom: "Automne", start: "2026-10-17", end: "2026-10-25" },
  { region: "GE", nom: "Fin d'année", start: "2026-12-24", end: "2027-01-10" },
  { region: "GE", nom: "Février", start: "2027-02-13", end: "2027-02-21" },
  { region: "GE", nom: "Pâques", start: "2027-03-26", end: "2027-04-11" },
  { region: "GE", nom: "Ascension", start: "2027-05-06", end: "2027-05-07" },
  { region: "GE", nom: "Été", start: "2027-07-03", end: "2027-08-25" },
  { region: "GE", nom: "Jeûne", start: "2027-09-09", end: "2027-09-10" },
  { region: "GE", nom: "Automne", start: "2027-10-23", end: "2027-10-31" },
  { region: "GE", nom: "Fin d'année", start: "2027-12-24", end: "2028-01-09" },
  { region: "GE", nom: "Février", start: "2028-02-19", end: "2028-02-27" },
  { region: "GE", nom: "Pâques", start: "2028-04-13", end: "2028-04-23" },
  { region: "GE", nom: "Ascension", start: "2028-05-25", end: "2028-05-26" },
  { region: "GE", nom: "Été", start: "2028-07-01", end: "2028-08-23" },
  { region: "GE", nom: "Jeûne", start: "2028-09-07", end: "2028-09-08" },
  { region: "GE", nom: "Automne", start: "2028-10-21", end: "2028-10-29" },
  { region: "GE", nom: "Fin d'année", start: "2028-12-23", end: "2029-01-07" },
  { region: "GE", nom: "Février", start: "2029-02-17", end: "2029-02-25" },
  { region: "GE", nom: "Pâques", start: "2029-03-29", end: "2029-04-08" },
  { region: "GE", nom: "Ascension", start: "2029-05-10", end: "2029-05-11" },
  { region: "GE", nom: "Été", start: "2029-06-30", end: "2029-08-22" },
  { region: "GE", nom: "Jeûne", start: "2029-09-06", end: "2029-09-07" },
  { region: "GE", nom: "Automne", start: "2029-10-20", end: "2029-10-28" },
  { region: "GE", nom: "Fin d'année", start: "2029-12-22", end: "2030-01-06" },
  { region: "GE", nom: "Février", start: "2030-02-23", end: "2030-03-03" },
  { region: "GE", nom: "Pâques", start: "2030-04-18", end: "2030-04-28" },
  { region: "GE", nom: "Ascension", start: "2030-05-30", end: "2030-05-31" },
  { region: "GE", nom: "Été", start: "2030-06-29", end: "2030-08-21" },
  // Vaud — source : calendrier officiel de l'État de Vaud, fichier .ics publié
  // sur www.vd.ch/vacances (vacances_scolaires_vd_2023_2031.ics), jusqu'en
  // 2030-2031.
  { region: "VD", nom: "Été", start: "2026-06-27", end: "2026-08-16" },
  { region: "VD", nom: "Automne", start: "2026-10-10", end: "2026-10-25" },
  { region: "VD", nom: "Hiver", start: "2026-12-24", end: "2027-01-10" },
  { region: "VD", nom: "Relâches", start: "2027-02-06", end: "2027-02-14" },
  { region: "VD", nom: "Pâques", start: "2027-03-26", end: "2027-04-11" },
  { region: "VD", nom: "Ascension", start: "2027-05-06", end: "2027-05-07" },
  { region: "VD", nom: "Été", start: "2027-07-03", end: "2027-08-22" },
  { region: "VD", nom: "Automne", start: "2027-10-09", end: "2027-10-24" },
  { region: "VD", nom: "Hiver", start: "2027-12-24", end: "2028-01-09" },
  { region: "VD", nom: "Relâches", start: "2028-02-12", end: "2028-02-20" },
  { region: "VD", nom: "Pâques", start: "2028-04-14", end: "2028-04-30" },
  { region: "VD", nom: "Ascension", start: "2028-05-25", end: "2028-05-26" },
  { region: "VD", nom: "Été", start: "2028-07-01", end: "2028-08-20" },
  { region: "VD", nom: "Automne", start: "2028-10-14", end: "2028-10-29" },
  { region: "VD", nom: "Hiver", start: "2028-12-23", end: "2029-01-07" },
  { region: "VD", nom: "Relâches", start: "2029-02-10", end: "2029-02-18" },
  { region: "VD", nom: "Pâques", start: "2029-03-30", end: "2029-04-15" },
  { region: "VD", nom: "Ascension", start: "2029-05-10", end: "2029-05-11" },
  { region: "VD", nom: "Été", start: "2029-06-30", end: "2029-08-19" },
  { region: "VD", nom: "Automne", start: "2029-10-13", end: "2029-10-28" },
  { region: "VD", nom: "Hiver", start: "2029-12-22", end: "2030-01-06" },
  { region: "VD", nom: "Relâches", start: "2030-02-16", end: "2030-02-24" },
  { region: "VD", nom: "Pâques", start: "2030-04-19", end: "2030-05-05" },
  { region: "VD", nom: "Ascension", start: "2030-05-30", end: "2030-05-31" },
  { region: "VD", nom: "Été", start: "2030-07-06", end: "2030-08-25" },
  { region: "VD", nom: "Automne", start: "2030-10-12", end: "2030-10-27" },
  { region: "VD", nom: "Hiver", start: "2030-12-21", end: "2031-01-05" },
  { region: "VD", nom: "Relâches", start: "2031-02-15", end: "2031-02-23" },
  { region: "VD", nom: "Pâques", start: "2031-04-11", end: "2031-04-27" },
  { region: "VD", nom: "Ascension", start: "2031-05-22", end: "2031-05-23" },
  { region: "VD", nom: "Été", start: "2031-07-05", end: "2031-08-24" },
  // France voisine, zone A — source : data.education.gouv.fr, jeu de données
  // « Calendrier scolaire » (académies de Lyon, Grenoble, Clermont-Ferrand),
  // publié jusqu'en 2027-2028 (été 2028 pas encore publié ; été 2027 confirmé par
  // la capture education.gouv.fr du frère, fin des cours le samedi 3 juillet).
  // Ponts de l'Ascension : le jeu de données ne donne que le vendredi
  // (« Pont de l'Ascension » du 7 au 7 mai 2027), confirmé par la page
  // education.gouv.fr 2026-2027 (« pas classe le vendredi 7 mai 2027 ») ; en
  // 2028, du jeudi 25 au lundi 29 mai (reprise). Jeudi férié compris, comme
  // pour Genève et Vaud (#261).
  { region: "FR", nom: "Été", start: "2026-07-04", end: "2026-08-31" },
  { region: "FR", nom: "Toussaint", start: "2026-10-17", end: "2026-11-01" },
  { region: "FR", nom: "Noël", start: "2026-12-19", end: "2027-01-03" },
  { region: "FR", nom: "Hiver", start: "2027-02-13", end: "2027-02-28" },
  { region: "FR", nom: "Printemps", start: "2027-04-10", end: "2027-04-25" },
  { region: "FR", nom: "Ascension", start: "2027-05-06", end: "2027-05-07" },
  { region: "FR", nom: "Été", start: "2027-07-03", end: "2027-09-01" },
  { region: "FR", nom: "Toussaint", start: "2027-10-23", end: "2027-11-07" },
  { region: "FR", nom: "Noël", start: "2027-12-18", end: "2028-01-02" },
  { region: "FR", nom: "Hiver", start: "2028-02-19", end: "2028-03-05" },
  { region: "FR", nom: "Printemps", start: "2028-04-22", end: "2028-05-08" },
  { region: "FR", nom: "Ascension", start: "2028-05-25", end: "2028-05-26" },
]

// Rentrée scolaire = premier jour d'école après les vacances d'été. Un seul
// jour par région, SAISI À LA MAIN comme les vacances (aucune règle simple),
// mêmes sources que VACANCES_SCOLAIRES. Format "AAAA-MM-JJ".
const RENTREES = [
  { region: "GE", date: "2026-08-17" }, // Genève — lundi 17 août 2026
  { region: "GE", date: "2027-08-26" }, // Genève — jeudi 26 août 2027
  { region: "GE", date: "2028-08-24" }, // Genève — jeudi 24 août 2028
  { region: "GE", date: "2029-08-23" }, // Genève — jeudi 23 août 2029
  { region: "GE", date: "2030-08-22" }, // Genève — jeudi 22 août 2030
  { region: "VD", date: "2026-08-17" }, // Vaud — lundi 17 août 2026
  { region: "VD", date: "2027-08-23" }, // Vaud — lundi 23 août 2027
  { region: "VD", date: "2028-08-21" }, // Vaud — lundi 21 août 2028
  { region: "VD", date: "2029-08-20" }, // Vaud — lundi 20 août 2029
  { region: "VD", date: "2030-08-26" }, // Vaud — lundi 26 août 2030
  { region: "FR", date: "2026-09-01" }, // France zone A — mardi 1er septembre 2026
  { region: "FR", date: "2027-09-02" }, // France zone A — jeudi 2 septembre 2027
]

// Week-ends de repos officiels de l'orchestre, repris du « tableau de service »
// de la saison (en principe un par période). Ils NE se déduisent PAS du
// planning : un week-end de repos peut comporter des services SANS les musiciens
// de l'orchestre (raccords, répétitions techniques…), et à l'inverse un simple
// trou dans le planning n'est pas un week-end de repos officiel. Saisie à la
// main, à revérifier/compléter à chaque saison (source : tableau de service).
// On repère chaque week-end par la date de son SAMEDI, au format "AAAA-MM-JJ".
const WEEKENDS_REPOS = [
  // Saison 2026-2027 (source : tableau de service, mention « repos »)
  "2026-08-22", // Période 1
  "2026-09-12", // Période 2
  "2026-10-03", // Période 3
  "2026-11-14", // Période 4
  "2026-11-28", // Période 5
  "2027-01-02", // Période 6
  "2027-01-23", // Période 7
  "2027-02-20", // Période 8
  "2027-03-27", // Période 9
  "2027-04-24", // Période 10
  "2027-05-15", // Période 11
  "2027-06-26", // Période 12
  // Période 13 : aucun week-end « repos » dans le tableau de service.
]

// Dimanche de Pâques (algorithme de Meeus/Butcher, calendrier grégorien).
function easterSunday(year) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31) // 3 = mars, 4 = avril
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

// Jeûne genevois : jeudi qui suit le 1er dimanche de septembre.
function jeuneGenevois(year) {
  const d = new Date(year, 8, 1)
  d.setDate(1 + ((7 - d.getDay()) % 7)) // 1er dimanche de septembre
  return addDays(d, 4) // jeudi suivant
}

// Lundi du Jeûne (fédéral) vaudois : lundi qui suit le 3e dimanche de septembre.
function lundiDuJeune(year) {
  const d = new Date(year, 8, 1)
  d.setDate(1 + ((7 - d.getDay()) % 7) + 14) // 3e dimanche de septembre
  return addDays(d, 1) // lundi suivant
}

// Construit une Map localKey → [{ region, nom }] des jours fériés pour les
// années demandées (une saison en couvre deux : août→déc puis janv→juil).
function buildFeries(years) {
  const map = new Map()
  const add = (date, region, nom) => {
    const key = localKey(date)
    if (!map.has(key)) map.set(key, [])
    map.get(key).push({ region, nom })
  }
  for (const y of years) {
    const easter = easterSunday(y)
    const vendrediSaint = addDays(easter, -2)
    const lundiPaques = addDays(easter, 1)
    const ascension = addDays(easter, 39)
    const lundiPentecote = addDays(easter, 50)
    // Genève (fériés officiels du canton)
    add(new Date(y, 0, 1), "GE", "Nouvel An")
    add(vendrediSaint, "GE", "Vendredi Saint")
    add(lundiPaques, "GE", "Lundi de Pâques")
    add(ascension, "GE", "Ascension")
    add(lundiPentecote, "GE", "Lundi de Pentecôte")
    add(new Date(y, 7, 1), "GE", "Fête nationale suisse")
    add(jeuneGenevois(y), "GE", "Jeûne genevois")
    add(new Date(y, 11, 25), "GE", "Noël")
    add(new Date(y, 11, 31), "GE", "Restauration de la République")
    // Vaud (fériés officiels du canton, art. 123 loi sur le personnel de l'État de Vaud)
    add(new Date(y, 0, 1), "VD", "Nouvel An")
    add(new Date(y, 0, 2), "VD", "2 janvier")
    add(vendrediSaint, "VD", "Vendredi Saint")
    add(lundiPaques, "VD", "Lundi de Pâques")
    add(ascension, "VD", "Ascension")
    add(lundiPentecote, "VD", "Lundi de Pentecôte")
    add(new Date(y, 7, 1), "VD", "Fête nationale")
    add(lundiDuJeune(y), "VD", "Lundi du Jeûne")
    add(new Date(y, 11, 25), "VD", "Noël")
    // France (jours fériés nationaux)
    add(new Date(y, 0, 1), "FR", "Jour de l'An")
    add(lundiPaques, "FR", "Lundi de Pâques")
    add(new Date(y, 4, 1), "FR", "Fête du Travail")
    add(new Date(y, 4, 8), "FR", "Victoire 1945")
    add(ascension, "FR", "Ascension")
    add(lundiPentecote, "FR", "Lundi de Pentecôte")
    add(new Date(y, 6, 14), "FR", "Fête nationale")
    add(new Date(y, 7, 15), "FR", "Assomption")
    add(new Date(y, 10, 1), "FR", "Toussaint")
    add(new Date(y, 10, 11), "FR", "Armistice 1918")
    add(new Date(y, 11, 25), "FR", "Noël")
  }
  return map
}

// Nom de la période de vacances d'une région pour un jour donné, sinon null.
// (comparaison lexicographique sur "AAAA-MM-JJ", qui suit l'ordre des dates)
function vacanceNom(region, key) {
  for (const v of VACANCES_SCOLAIRES)
    if (v.region === region && key >= v.start && key <= v.end) return v.nom
  return null
}

// --- Chargement ------------------------------------------------------------

async function loadData() {
  const bust = `?t=${Date.now()}`
  const [planning, changes, productions, venues, salles] = await Promise.all([
    fetch(`data/planning.json${bust}`).then((r) => r.json()),
    fetch(`data/changes.json${bust}`)
      .then((r) => r.json())
      .catch(() => ({ entries: [] })),
    // Mémo de production (œuvres + effectif), généré depuis le mini-site Dièse.
    fetch(`productions.json${bust}`)
      .then((r) => r.json())
      .catch(() => ({})),
    // Adresses postales des salles (partagées avec le calendrier abonnable).
    // En cas d'échec, le lien 📍 retombe sur le libellé brut de Dièse.
    fetch(`venues.json${bust}`)
      .then((r) => r.json())
      .catch(() => []),
    // Occupation des salles d'Uni Mail (#264) : facultative, la vue Salles
    // dit simplement qu'elle n'est pas disponible.
    fetch(`data/salles.json${bust}`)
      .then((r) => r.json())
      .catch(() => null),
  ])
  state.events = planning.events
  state.updatedAt = planning.updatedAt
  state.changes = changes.entries || []
  state.productions = productions || {}
  state.venues = venues || []
  state.salles = salles
  // Les données ne contiennent qu'une saison (filtre ONLY_SEASON du pipeline) :
  // on l'adopte directement, sans sélecteur. Recalculée à chaque rechargement,
  // pour l'app restée ouverte pendant la bascule d'août.
  state.season = seasonsInData()[0]
  // Jours fériés de la saison (elle chevauche deux années civiles)
  state.holidays = { feries: buildFeries([state.season, state.season + 1]) }
  state.seasonListes = new Set(listesInSeason())
  migrateListes()

  // Marques « récent » recalculées de zéro : au retour au premier plan
  // (refreshData), celles d'avant auraient gardé leur date et ne vieilliraient
  // jamais.
  state.recentUids.clear()
  state.recentListes.clear()
  const cutoff = Date.now() - RECENT_DAYS * 86400e3
  for (const entry of state.changes) {
    if (new Date(entry.at).getTime() < cutoff) continue
    // Relevé du mémo de production : ce sont des programmes (listes) qui bougent.
    if (entry.type === "memo") {
      for (const prog of entry.programs)
        if (!state.recentListes.has(prog.liste))
          state.recentListes.set(prog.liste, entry.at)
      continue
    }
    for (const e of entry.added)
      if (!state.recentUids.has(e.uid)) state.recentUids.set(e.uid, entry.at)
    // Seules les modifs significatives (issue #178) marquent l'événement
    // "récent" : un simple correctif de casse du lieu, par exemple, ne doit
    // pas allumer la pastille sur sa fiche.
    for (const m of entry.modified)
      if (isSignificantModification(m) && !state.recentUids.has(m.after.uid))
        state.recentUids.set(m.after.uid, entry.at)
  }
}

// --- Fraîcheur des données ---------------------------------------------------

// Le planning est actualisé par un robot toutes les 2 h (update-data.yml).
// Si ce robot est en panne (jeton ICS expiré, changement côté Dièse…), le site
// continue de servir des données de plus en plus vieilles sans que rien ne le
// signale. On date donc le dernier passage RÉUSSI du robot via l'API publique
// de GitHub et on affiche un bandeau au-delà de STALE_HOURS (marge large :
// un incident GitHub de quelques heures ne doit pas crier au loup). En cas
// d'échec de l'appel (hors-ligne, quota API…), on ne montre rien : ce bandeau
// est un filet de sécurité, pas une dépendance.
//
// Ce endpoint est servi par un cache CDN GitHub (`Cache-Control: s-maxage=60`)
// qui, en pratique, conserve parfois une réponse bien plus vieille que 60 s
// pour une requête anonyme (constaté : jusqu'à ~16 jours, cf. #179) — sans
// doute une entrée jamais invalidée sur un nœud d'edge peu sollicité. Un
// paramètre de cache-busting force à chaque appel une réponse fraîche plutôt
// que ce cache, pour éviter un faux bandeau « données jamais actualisées ».
const STALE_HOURS = 26

async function checkDataFreshness() {
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return
  try {
    const r = await fetch(
      `https://api.github.com/repos/isc/bemol-osr/actions/workflows/update-data.yml/runs?status=success&per_page=1&_=${Date.now()}`,
      { cache: "no-store" },
    )
    if (!r.ok) return
    const runs = (await r.json()).workflow_runs
    if (!runs?.length) return
    const hours = (Date.now() - new Date(runs[0].updated_at)) / 36e5
    if (!(hours > STALE_HOURS)) return
    const age =
      hours < 48
        ? `${Math.round(hours)} heures`
        : `${Math.round(hours / 24)} jours`
    document
      .querySelector("header")
      .after(
        el(
          "div",
          { class: "stale-banner" },
          `⚠️ Les données n'ont pas pu être actualisées depuis ${age} : ` +
            `le planning affiché n'est peut-être plus à jour.`,
        ),
      )
  } catch {
    // silencieux : simple filet de sécurité
  }
}

// --- Version de l'app --------------------------------------------------------

// Les workflows de publication remplacent le « ?v=dev » d'index.html par le
// SHA du commit publié : la version servie se lit donc sur l'URL de ce script.
// Elle s'affiche en bas des Réglages, pour qu'on puisse vérifier qu'on a bien
// sous les yeux le commit annoncé dans une PR.
const APP_VERSION =
  new URL(document.currentScript?.src || location.href).searchParams.get("v") ||
  "dev"
const PREVIEW_SLUG = location.pathname.match(/\/previews\/([^/]+)\//)?.[1]

function versionLabel() {
  return (
    `Version ${APP_VERSION.slice(0, 7)}` +
    (PREVIEW_SLUG ? ` · preview « ${PREVIEW_SLUG} »` : "")
  )
}

// Une app installée sur l'écran d'accueil reste en mémoire des jours entiers :
// au retour au premier plan, elle n'est pas rechargée et garde l'ancienne
// version même après une mise à jour (d'où des « rien n'a changé » sur les
// previews, cf. #114). On relit donc index.html au retour au premier plan et,
// si son app.js porte une autre version, on propose de recharger.
let updateBannerShown = false

async function checkAppUpdate() {
  if (APP_VERSION === "dev" || updateBannerShown) return
  try {
    const r = await fetch("./", { cache: "no-cache" })
    if (!r.ok) return
    const served = (await r.text()).match(/app\.js\?v=([^"']+)/)?.[1]
    if (!served || served === APP_VERSION) return
    updateBannerShown = true
    document
      .querySelector("header")
      .after(
        el(
          "div",
          { class: "update-banner" },
          "Une nouvelle version de Bémol est disponible. ",
          el(
            "button",
            { type: "button", onclick: () => location.reload() },
            "Mettre à jour",
          ),
        ),
      )
  } catch {
    // hors-ligne : on réessaiera au prochain retour au premier plan
  }
}

// Sur mobile, l'app reste très souvent ouverte en arrière-plan (écran
// verrouillé, changement d'appli) sans jamais être refermée : loadData() ne
// s'exécutant qu'au chargement initial, le planning affiché peut vieillir
// silencieusement pendant des heures. On force donc un rechargement dès que
// l'app repasse au premier plan, avec un délai minimal pour ne pas déclencher
// une rafale de requêtes si l'utilisateur alterne rapidement entre applis.
const MIN_REFRESH_INTERVAL_MS = 60_000
let lastDataLoad = 0
let refreshing = false
let initialized = false // init() allée jusqu'au bout (onglets branchés…)

async function refreshData() {
  if (refreshing || Date.now() - lastDataLoad < MIN_REFRESH_INTERVAL_MS) return
  refreshing = true
  try {
    // Premier chargement raté (hors-ligne au lancement) : init() s'était
    // arrêté avant de brancher les onglets, on la relance en entier.
    if (!initialized) return await init()
    await loadData()
    lastDataLoad = Date.now()
    render()
    updatePeriodLabel()
    showUpdateInfo()
  } catch (err) {
    console.warn("Rafraîchissement du planning impossible :", err)
  } finally {
    refreshing = false
  }
}

function showUpdateInfo() {
  if (state.updatedAt)
    document.getElementById("update-info").textContent =
      `Dernière évolution des données : ${fmtInstant(state.updatedAt)} · ${state.events.length} événements`
}

// --- Filtres ---------------------------------------------------------------

// Le filtre « Mes Listes » retient des NOMS de Listes. Dièse en renomme
// (14 renommages en août-septembre 2026 : « Concours Premir.ère… » devenu
// « Premier.ère… »), et d'une saison à l'autre « Liste 04 » désigne une autre
// production. Au chargement, on suit donc les renommages du journal et, à la
// bascule de saison, on repart de zéro (toutes les Listes). Une sélection de
// toutes les Listes (ancien bouton « Toutes ») revient aussi à zéro : sinon,
// une Liste ajoutée ensuite resterait masquée.
function migrateListes() {
  const p = state.prefs
  const known = state.seasonListes
  if (!known.size) return
  const renamed = new Map() // ancien nom → nouveau (relevé le plus récent)
  for (const entry of state.changes)
    if (entry.type !== "memo")
      for (const { before, after } of entry.modified)
        if (before.liste !== after.liste && !renamed.has(before.liste))
          renamed.set(before.liste, after.liste)
  const follow = (liste) => {
    const seen = new Set()
    while (!known.has(liste) && renamed.has(liste) && !seen.has(liste)) {
      seen.add(liste)
      liste = renamed.get(liste)
    }
    return liste
  }
  const newSeason = p.listesSeason != null && p.listesSeason !== state.season
  const listes = allListesIfComplete(
    newSeason ? [] : [...new Set(p.listes.map(follow))],
  )
  // Services masqués d'une Liste (#144), rangés eux aussi par nom.
  const hiddenActivities = newSeason
    ? {}
    : Object.fromEntries(
        Object.entries(p.hiddenActivities).map(([l, a]) => [follow(l), a]),
      )
  const changed =
    JSON.stringify([listes, hiddenActivities]) !==
    JSON.stringify([p.listes, p.hiddenActivities])
  if (!changed && p.listesSeason === state.season) return
  Object.assign(p, { listes, hiddenActivities, listesSeason: state.season })
  // Le seul tampon de saison ne concerne pas le worker.
  if (changed) savePrefs()
  else storePrefs()
}

// Une sélection qui couvre toutes les Listes de la saison s'enregistre vide
// (= toutes) : sinon, une Liste ajoutée ensuite au planning resterait masquée.
function allListesIfComplete(listes) {
  return [...state.seasonListes].every((l) => listes.includes(l)) ? [] : listes
}

// Listes cochées présentes dans la saison, pour l'agenda comme pour le worker.
// Un nom disparu ne compte pas, sans quoi l'agenda se viderait (« 1 liste
// cochée », aucune case cochée). Il reste enregistré : si la Liste revient
// (export Dièse incomplet), elle est de nouveau cochée.
function selectedListes() {
  return state.prefs.listes.filter((l) => state.seasonListes.has(l))
}

function visibleEvents() {
  const p = state.prefs
  const listes = selectedListes()
  return state.events.filter(
    (e) =>
      !p.hiddenCategories.includes(e.category) &&
      !(p.hiddenCatListes[e.category] || []).includes(e.liste) &&
      !isActivityHidden(p.hiddenActivities[e.liste], e.activity) &&
      (p.showNoOrchestra || !isNoOrchestra(e)) &&
      (p.showCancelled || !e.cancelled) &&
      (!listes.length || listes.includes(e.liste)) &&
      seasonYear(parseDate(e.start)) === state.season,
  )
}

// Tous les services de la saison, sans tenir compte des préférences
// d'affichage personnelles (catégories/listes masquées, services sans
// orchestre…) : la vue Bible est le document de référence de la saison
// complète, il ne doit pas dépendre du filtre courant du musicien qui la
// consulte (retour #114).
function allSeasonEvents() {
  return state.events.filter(
    (e) => seasonYear(parseDate(e.start)) === state.season,
  )
}

function seasonsInData() {
  const set = new Set(state.events.map((e) => seasonYear(parseDate(e.start))))
  return [...set].sort()
}

function listesInSeason() {
  const set = new Set(
    state.events
      .filter((e) => seasonYear(parseDate(e.start)) === state.season)
      .map((e) => e.liste),
  )
  return [...set].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }))
}

// Genre d'une Liste, déduit de son nom et des catégories de ses services
// (cats = Set des `category` rencontrées sur ses événements de la saison).
// Motifs observés dans les données Dièse (cf. discussion #128) : les Listes
// lettrées et les productions lyriques portent des services `representation`
// (opéra/ballet) ; « Musique De Chambre N », « Concerts pour Petites
// Oreilles N », « Doudou Concert N » et « Atelier Découverte… » sont nommées
// explicitement ; les auditions/concours n'ont que des services `concours` ;
// le gros des « Liste NN » numérotées est la saison symphonique. Le reste
// (Conseils de Fondation, résas de salle, projets ponctuels…) tombe en
// « autre ».
function listeGenre(liste, cats) {
  if (/chambre/i.test(liste)) return "chambre"
  if (cats.has("representation")) return "opera"
  if (/petites oreilles|doudou|atelier découverte/i.test(liste))
    return "jeune-public"
  if (cats.has("concours") && !cats.has("concert") && !cats.has("repetition"))
    return "concours"
  if (/^liste\s+\d/i.test(liste)) return "symphonique"
  return "autre"
}

// Listes de la saison courante, groupées par genre (ordre GENRE_ORDER), pour
// les sous-menus dépliables du filtre « par liste » des Réglages.
function listesByGenre() {
  const catsByListe = new Map()
  for (const e of state.events) {
    if (seasonYear(parseDate(e.start)) !== state.season) continue
    if (!catsByListe.has(e.liste)) catsByListe.set(e.liste, new Set())
    catsByListe.get(e.liste).add(e.category)
  }
  const groups = {}
  for (const liste of listesInSeason()) {
    const genre = listeGenre(liste, catsByListe.get(liste) || new Set())
    ;(groups[genre] ||= []).push(liste)
  }
  return groups
}

// Libellés (exacts, `activity`) des services de répétition d'une Liste qui
// distinguent un pupitre/instrument dans leur texte (#144) — reconnus au mot
// « partielle » tapé par le planificateur dans Dièse (ex. Liste 28b :
// « partielle (violons 1) », « partielle bois »…) : c'est un texte libre,
// sans vocabulaire ni casse standardisés, donc pas de liste d'instruments à
// maintenir à la main — seulement ce mot pivot, observé stable sur toutes
// les Listes du même genre. Deux libellés identiques (même pupitre à deux
// dates) ne comptent qu'une fois : coché/décoché ensemble.
function partialActivitiesFor(liste) {
  // Clé insensible à la casse/espaces : Dièse laisse passer des variantes
  // comme « partielle par pupitre (sans OSR) » / « (Sans OSR) » qui ne
  // devraient pas devenir deux cases distinctes — on garde la première
  // graphie rencontrée comme libellé affiché.
  const byKey = new Map()
  for (const e of state.events) {
    if (e.liste !== liste) continue
    if (seasonYear(parseDate(e.start)) !== state.season) continue
    if (!/^partielle\b/i.test(e.activity)) continue
    const key = e.activity.trim().toLowerCase()
    if (!byKey.has(key)) byKey.set(key, e.activity)
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "fr"))
}

// L'activité `activity` d'un événement est-elle dans la liste des libellés
// masqués `hidden` (comparaison insensible à la casse/espaces, cf.
// partialActivitiesFor) ?
function isActivityHidden(hidden, activity) {
  if (!hidden || !hidden.length) return false
  const key = activity.trim().toLowerCase()
  return hidden.some((h) => h.trim().toLowerCase() === key)
}

// --- Rendu : éléments communs ----------------------------------------------

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v)
    else if (v !== null && v !== undefined) node.setAttribute(k, v)
  }
  node.append(...children.filter((c) => c !== null && c !== undefined))
  return node
}

// Icônes au trait (24×24, à la manière de Tabler Icons), dessinées par CSS
// avec currentColor : elles prennent la couleur du texte, dans les deux
// thèmes. Chaînes fixes, jamais de données du planning.
const ICONS = {
  search: '<circle cx="10" cy="10" r="7"/><path d="M21 21l-6-6"/>',
  message: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
  calendarPlus:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M12 14v4M10 16h4"/>',
  book: '<path d="M5 19.5V5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2 2 2 0 0 0 2 2h12"/>',
  history:
    '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 3"/>',
  sliders:
    '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  printer:
    '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  phone:
    '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  music:
    '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h0M4.5 12h0M4.5 18h0"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
}

function fillIcon(svg, name) {
  svg.setAttribute("viewBox", "0 0 24 24")
  svg.setAttribute("aria-hidden", "true")
  svg.classList.add("icon")
  svg.innerHTML = ICONS[name]
  return svg
}

function icon(name) {
  return fillIcon(
    document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    name,
  )
}

// Icônes déclarées dans index.html (`<svg data-icon="…">`).
function hydrateIcons() {
  for (const svg of document.querySelectorAll("svg[data-icon]"))
    fillIcon(svg, svg.dataset.icon)
}

// Bouton « Fermer » (✕) à placer en premier dans le contenu généré en JS
// d'un dialogue (Détail, Liste) : flotte à droite du titre (cf. .close-btn-top-form),
// en plus du bouton « Fermer » du bas, pour éviter de devoir tout faire
// défiler si on n'a besoin de voir que le haut du dialogue.
function closeBtnTop() {
  return el(
    "form",
    { method: "dialog", class: "close-btn-top-form" },
    el("button", { class: "close-btn-top", "aria-label": "Fermer" }, icon("x")),
  )
}

function eventChip(e, { showDate = false } = {}) {
  const classes = ["evt", listeColorClass(e.liste)]
  if (isNoOrchestra(e)) classes.push("no-orchestra")
  if (e.cancelled) classes.push("cancelled")
  if (state.recentUids.has(e.uid)) classes.push("recent")
  const chip = el(
    "button",
    {
      class: classes.join(" "),
      title: `${e.liste} — ${e.activity}`,
      onclick: () => showDetail(e),
    },
    el("b", {}, `${shortListe(e.liste)} ${fmtTime(e.start)}`),
    " ",
    el("span", { class: "evt-loc" }, shortLocation(e.location)),
    el("br"),
    showDate ? `${fmtDay(parseDate(e.start))} · ` : "",
    e.activity + (e.project ? ` · ${e.project}` : ""),
  )
  return chip
}

// Compositeurs d'une Liste (« DEBUSSY, RAVEL »), tirés des œuvres du mémo
// (« Claude DEBUSSY — Pelléas et Mélisande… ») : de quoi reconnaître le
// programme d'un coup d'œil en tête de fiche. Majuscules de tout l'Unicode
// (« DVOŘÁK », pas « DVO ») ; un intitulé tout en capitales (« [DIVERS
// COMPOSITEURS] », « PIÈCE(S) À DÉFINIR ») n'est pas un nom de compositeur.
function composers(liste) {
  const names = ((state.productions[liste] || {}).works || [])
    .map((w) => (typeof w === "string" ? w : w.oeuvre) || "")
    .map((t) => t.split(" — ")[0])
    .filter((head) => /\p{Ll}/u.test(head))
    .map((head) => head.match(/\p{Lu}[\p{Lu}'’-]{2,}/gu)?.at(-1))
    .filter(Boolean)
  return [...new Set(names)].join(", ")
}

// Sections du mémo toutes repliées derrière leur titre (demande de Loïc sur
// #235 : la fiche se lit mieux réduite aux intitulés), chacune se déplie d'un
// tap. Les séries contraires, info clé (#219), et les effectifs identiques
// sont déjà en encadré plus haut, et le chef en tête de fiche.
const DETAIL_SKIPPED_SECTIONS = ["contraires", "chef"]

// Lignes de l'« Information générale » qui imposent un effectif identique à
// celui d'une autre Liste (« Effectif Berlioz+Tchaïkovski strictement
// identique pour Liste 42… ») : remontées en encadré, comme les contraires.
function identicalLines(info) {
  return (info || "")
    .split("\n")
    .map((l) => l.replace(/^\s*(attention\s*:)?\s*-?\s*/i, "").trim())
    .filter((l) => /identique|m[êe]me effectif/i.test(l))
    .map((l) => l.charAt(0).toUpperCase() + l.slice(1))
}

function foldedSections(liste) {
  return productionSections(liste)
    .filter(({ key }) => !DETAIL_SKIPPED_SECTIONS.includes(key))
    .map(({ key, title, count, body }) =>
      el(
        "details",
        { class: "detail-fold" },
        el("summary", {}, count > 1 ? `${title} (${count})` : title),
        body,
      ),
    )
}

// `gone` : service ouvert depuis un relevé de la vue Modifs, qui n'existe plus
// au planning (cf. showChangedEvent).
function showDetail(e, { gone = false } = {}) {
  const dlg = document.getElementById("detail-dialog")
  const box = document.getElementById("detail-content")
  const prod = state.productions[e.liste] || {}
  const recent = state.recentUids.get(e.uid) || state.recentListes.get(e.liste)
  const byline = [composers(e.liste), prod.chef && `dir. ${prod.chef}`]
    .filter(Boolean)
    .join(" · ")
  const mapUrl = mapsUrl(e.location)
  const place = venue(e.location)

  box.replaceChildren(
    closeBtnTop(),
    el(
      "div",
      { class: "detail-tags" },
      el(
        "button",
        {
          class: `liste-pill ${listeColorClass(e.liste)}`,
          title: "Voir toute la production de cette liste",
          onclick: () => showListe(e.liste),
        },
        e.liste,
      ),
      el("span", { class: "detail-cat" }, CATEGORIES[e.category]),
      ...(recent
        ? [
            el(
              "span",
              { class: "recent-tag" },
              `● modifié le ${fmtInstant(recent, false)}`,
            ),
          ]
        : []),
    ),
    el(
      "h2",
      { class: "detail-title" },
      e.activity.charAt(0).toUpperCase() + e.activity.slice(1),
      e.cancelled ? " (annulé)" : "",
    ),
    ...(gone
      ? [
          el(
            "p",
            { class: "detail-gone" },
            "Ce service a été supprimé du planning depuis ce relevé.",
          ),
        ]
      : []),
    ...(byline ? [el("p", { class: "detail-byline" }, byline)] : []),
    el(
      "div",
      { class: "detail-facts" },
      el(
        "div",
        { class: "fact" },
        el("small", {}, fmtDay(parseDate(e.start), true)),
        el(
          "strong",
          {},
          `${fmtTime(e.start)}${e.end ? " – " + fmtTime(e.end) : ""}`,
        ),
      ),
      el(
        mapUrl ? "a" : "div",
        {
          class: "fact",
          ...(mapUrl
            ? { href: mapUrl, target: "_blank", rel: "noopener" }
            : {}),
        },
        el("small", {}, place ? place.address : "Lieu"),
        el(
          "strong",
          {},
          e.location || "—",
          ...(mapUrl ? [" ", icon("pin")] : []),
        ),
      ),
    ),
    ...(prod.contraires
      ? [el("p", { class: "contraires-callout" }, prod.contraires)]
      : []),
    ...identicalLines(prod.info).map((l) =>
      el("p", { class: "identique-callout" }, l),
    ),
    el(
      "div",
      { class: "detail-actions" },
      el(
        "a",
        {
          class: "pill",
          href: SCORE_PORTAL_URL,
          target: "_blank",
          rel: "noopener noreferrer",
        },
        icon("music"),
        " Partitions",
      ),
      el(
        "button",
        { type: "button", class: "pill", onclick: () => showListe(e.liste) },
        icon("list"),
        " Toute la Liste",
      ),
    ),
    ...(e.project && e.project !== e.liste
      ? [el("p", { class: "detail-project" }, `Programme ${e.project}`)]
      : []),
    ...serviceWorksDetail(e),
    ...foldedSections(e.liste),
    ...historyDetail(e.uid),
  )
  dlg.showModal()
}

// Valeur affichable d'un champ d'événement dans un diff (vue Modifs,
// historique de fiche ci-dessous).
function fieldDiffValue(f, v) {
  if (f === "cancelled") return v ? "annulé" : "confirmé"
  if (f === "start" || f === "end") return fmtDateStr(String(v))
  if (f === "category") return CATEGORIES[v] || v
  return String(v || "—")
}

// Champs de planning dont un changement est assez significatif pour être
// montré dans la vue Modifs (issue #178). "activity" et "liste" en sont
// volontairement absents : Dièse republie très souvent l'export ICS avec de
// simples corrections de formulation ou de typo sur ces deux champs (ex.
// « Premir.ère » → « Premier.ère », « Audition 1 de musicien·nes » →
// « Audition de cors supplémentaires »), sans aucun impact réel sur le
// planning du musicien — cf. isSignificantField ci-dessous pour l'exception
// « concours défini ».
const SIGNIFICANT_DIFF_FIELDS = [
  "start",
  "end",
  "location",
  "project",
  "cancelled",
  "category",
]

// Normalisation légère (accents, casse, espaces) pour comparer deux valeurs
// de champ texte sans être trompé par une simple variation de forme. Dièse
// republie parfois un nom (lieu, programme) avec un simple point, tiret ou
// flèche ajouté devant/derrière sans changer le nom lui-même (retour sur
// #183) : ces décorations en tête/queue sont donc retirées avant comparaison.
function normText(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\-–—→]+\s*/, "")
    .replace(/\s*[.\-–—→]+$/, "")
}

// Dièse a renommé le bâtiment d'Uni Mail : le préfixe "UM" est devenu "ML",
// et sa salle "Salle Marie LAGGÉ" s'appelle maintenant "Grande salle" — même
// lieu physique, seule la dénomination change (retour #180). Sans ce
// second niveau de normalisation, ce pur changement d'étiquette apparaissait
// à tort comme un vrai changement de lieu dans la vue Modifs.
function canonicalLocation(s) {
  return normText(s)
    .replace(/^um\b/, "ml")
    .replace(/salle marie lagge/, "grande salle")
}

// Un concours dont le poste était encore « à définir » vient d'être précisé
// (issue #178, ex. « Concours à définir » → « Concours Premier.ère soliste
// des clarinettes ») : le seul signal visible pour le musicien passe par ce
// changement du champ `liste`, qu'on tient donc pour significatif même si
// "liste" est par ailleurs exclu de SIGNIFICANT_DIFF_FIELDS.
function isConcoursDefini(before, after) {
  return /à définir/i.test(before || "") && !/à définir/i.test(after || "")
}

// Un champ modifié d'un événement mérite-t-il d'apparaître dans la vue
// Modifs ? "location"/"project" sont comparés en texte normalisé : Dièse
// republie très souvent l'un des deux avec une simple variation de casse
// (« ML - Grande salle » / « ML - grande salle ») ou en le vidant
// transitoirement (« project » qui repasse à "" puis revient), sans qu'il y
// ait de réel avenant au planning. "location" passe en plus par
// canonicalLocation pour absorber le renommage UM → ML (même lieu physique).
function isSignificantField(field, before, after) {
  if (field === "liste") return isConcoursDefini(before, after)
  if (!SIGNIFICANT_DIFF_FIELDS.includes(field)) return false
  if (
    field === "project" &&
    (!String(before || "").trim() || !String(after || "").trim())
  )
    return false
  if (field === "location")
    return canonicalLocation(before) !== canonicalLocation(after)
  if (field === "project") return normText(before) !== normText(after)
  return true
}

// Sous-ensemble significatif des champs modifiés d'un événement (vue Modifs
// + badge + pastille « récent »).
function significantFields(m) {
  return m.fields.filter((f) => isSignificantField(f, m.before[f], m.after[f]))
}

function isSignificantModification(m) {
  return significantFields(m).length > 0
}

// Historique des changements d'un événement (issue #58), croisé par uid avec
// le journal `data/changes.json`. Ce journal est déjà plafonné (cf.
// MAX_CHANGE_ENTRIES côté scripts/update-data.mjs) : l'historique reste donc
// "récent" sans qu'il soit besoin de le borner ici. Une ligne par relevé où
// l'événement a été ajouté ou modifié, la plus récente en premier (comme
// state.changes).
function eventHistory(uid) {
  const lines = []
  for (const entry of state.changes) {
    if (entry.type === "memo") continue
    const date = fmtDay(new Date(entry.at))
    if (entry.added.some((e) => e.uid === uid)) lines.push(`Ajouté le ${date}`)

    const m = entry.modified.find((m) => m.uid === uid)
    if (!m) continue
    const fields = significantFields(m)
    if (!fields.length) continue
    const diffs = []
    if (fields.includes("start") || fields.includes("end")) {
      const sameDay = m.before.start.slice(0, 10) === m.after.start.slice(0, 10)
      const horaire = (ev) =>
        (sameDay ? "" : `${fmtDay(parseDate(ev.start))} `) +
        `${fmtTime(ev.start)}–${fmtTime(ev.end)}`
      diffs.push(`horaire ${horaire(m.before)} → ${horaire(m.after)}`)
    }
    for (const f of fields.filter((f) => f !== "start" && f !== "end"))
      diffs.push(
        `${FIELD_LABELS[f] || f} ${fieldDiffValue(f, m.before[f])} → ${fieldDiffValue(f, m.after[f])}`,
      )
    for (const d of diffs) lines.push(`Modifié le ${date} : ${d}`)
  }
  return lines
}

// Quelques lignes discrètes en bas de la fiche d'un événement, uniquement
// s'il y a un historique (rien à afficher sinon).
function historyDetail(uid) {
  const lines = eventHistory(uid)
  if (!lines.length) return []
  return [
    el(
      "div",
      { class: "detail-history" },
      ...lines.map((l) => el("p", {}, "⏱ ", l)),
    ),
  ]
}

// Détail d'instrumentation d'une œuvre, repris tel quel du mémo de production
// (abréviations conservées). Les libellés reprennent ceux du mémo, familiers
// aux musiciens.
const WORK_FIELDS = [
  ["instrumentation", "Instrumentation"],
  ["remarques", "Remarques"],
  ["remarquesCordes", "Remarques cordes"],
  ["percussions", "Percussions"],
  ["claviers", "Claviers"],
  ["extra", "Extra"],
  ["detail", "Détail"],
  ["note", "Note"],
]

// Libellés lisibles des champs d'œuvre, réutilisés par la vue Modifs (diff du
// mémo de production).
const WORK_FIELD_LABELS = { ...Object.fromEntries(WORK_FIELDS), duree: "durée" }

// Construit le <li> d'une œuvre : le titre (« Compositeur — Titre ») et, si le
// mémo le précise, un bloc de détail (instrumentation, remarques, etc.). Une
// œuvre est soit une chaîne, soit un objet { oeuvre, instrumentation, … }.
function workNode(w) {
  const title = typeof w === "string" ? w : w.oeuvre
  const head = [el("span", { class: "work-title" }, title)]
  if (typeof w === "object" && w.duree) {
    head.push(" ", el("span", { class: "work-dur" }, w.duree))
  }
  const rows =
    typeof w === "object"
      ? WORK_FIELDS.filter(([k]) => w[k]).map(([k, label]) =>
          el(
            "div",
            { class: "wd-row" },
            el("span", { class: "wd-label" }, label),
            el("span", { class: "wd-val" }, w[k]),
          ),
        )
      : []
  return el(
    "li",
    {},
    el("div", { class: "work-head" }, ...head),
    rows.length ? el("div", { class: "work-detail" }, ...rows) : null,
  )
}

// Lien vers le portail de partitions Dièse (issue #79), affiché juste sous
// le titre de la fiche (juste sous le bouton de Liste cliquable — #80) pour
// rester visible sans défiler. Reste générique (page de connexion, pas de
// partition précise) : Bémol est un site statique sans compte utilisateur,
// il ne sait ni qui consulte la page ni quel instrument iel joue, et n'a pas
// non plus accès à un système de partitions par production côté Dièse.
const SCORE_PORTAL_URL = "https://osr.opas-online.com/documents.php"

function scorePortalLink() {
  return el(
    "p",
    { class: "score-portal-row" },
    el(
      "a",
      {
        class: "score-portal-link",
        href: SCORE_PORTAL_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
      "🎼 Portail partitions (Dièse)",
    ),
  )
}

// Œuvres travaillées pendant CE service précis (issue #110), d'après le
// tableau des services du mémo de production (scripts/update-memo.mjs,
// prod.serviceWorks : { uid → [n,...] }, n étant l'index 1-based dans
// prod.works). Absent si le mémo ne le précise pas pour ce service ou si le
// rapprochement avec le planning était ambigu — pas de repli approximatif.
// Seul le titre de chaque œuvre est repris ici : le détail complet
// (instrumentation, remarques, durée…) est déjà affiché juste en dessous par
// « Œuvres au programme » (productionDetail) — le répéter ici via workNode()
// (issue #161) faisait doublon et alourdissait la fiche pour rien (retour
// PR #164, issue #168). Seule info propre à CE service et absente plus bas :
// la remarque éventuelle du mémo (ex. « extraits »), via prod.serviceNotes[e.uid].
// Un service sans œuvre peut n'avoir qu'une remarque : elle s'affiche alors
// seule, en clair (ex. les rendez-vous de chacun aux audiogrammes, issue #258).
function serviceWorksDetail(e) {
  const prod = state.productions[e.liste] || {}
  const note = (prod.serviceNotes || {})[e.uid]
  const works = prod.works || []
  // Toujours dans l'ordre du programme (prod.works, dans l'ordre de jeu), pas
  // dans l'ordre où le mémo les liste pour ce service (retour PR #113).
  const list = [...((prod.serviceWorks || {})[e.uid] || [])]
    .sort((a, b) => a - b)
    .map((i) => works[i - 1])
    .filter(Boolean)
  if (!list.length && !note) return []
  return [
    el(
      "h3",
      { class: "detail-section" },
      list.length
        ? "Œuvres travaillées pendant ce service"
        : "Remarques pour ce service",
    ),
    ...(list.length
      ? [
          el(
            "ul",
            { class: "works" },
            ...list.map((w) =>
              el("li", {}, typeof w === "string" ? w : w.oeuvre),
            ),
          ),
        ]
      : []),
    // box.replaceChildren() (appelant, showDetail()) est l'API DOM native, pas
    // le helper el() : un `null` glissé ici, à la différence d'un enfant de
    // el(), n'est pas filtré mais coercé en la chaîne "null" et affiché tel
    // quel (retour #168) — d'où ce tableau de longueur variable plutôt qu'un
    // `note ? … : null` en position fixe.
    ...(note
      ? [
          el(
            "p",
            { class: list.length ? "service-note" : "service-note seule" },
            note,
          ),
        ]
      : []),
  ]
}

// Infos du mémo de production (chef, solistes, œuvres avec leur détail
// d'instrumentation, effectif, durée) pour une Liste donnée, section par
// section : la fiche d'un service les replie (foldedSections), les autres
// vues les affichent à plat (productionDetail).
function productionSections(liste) {
  const prod = state.productions[liste] || {}
  const solistes = (prod.solistes || []).filter(Boolean)
  const works = (prod.works || []).filter(Boolean)
  const text = (key, title, cls, value) =>
    value && { key, title, body: el("p", { class: cls }, value) }
  return [
    text("contraires", "Séries contraires", "contraires", prod.contraires),
    text("chef", "Direction musicale", "chef", prod.chef),
    solistes.length && {
      key: "solistes",
      title: solistes.length > 1 ? "Solistes" : "Soliste",
      count: solistes.length,
      body: el(
        "ul",
        { class: "solistes" },
        ...solistes.map((s) => el("li", {}, s)),
      ),
    },
    works.length && {
      key: "works",
      title: "Œuvres au programme",
      count: works.length,
      body: el("ul", { class: "works" }, ...works.map((w) => workNode(w))),
    },
    text("info", "Information générale", "info-generale", prod.info),
    text("tenue", "Tenue", "tenue", prod.tenue),
    text("effectif", "Effectif orchestral (max)", "effectif", prod.effectif),
    text("duree", "Durée totale approximative", "duree", prod.duree),
  ].filter(Boolean)
}

function productionDetail(liste) {
  return productionSections(liste).flatMap(({ title, body }) => [
    el("h3", { class: "detail-section" }, title),
    body,
  ])
}

// --- Vue par Liste (programme complet d'une production) --------------------

// Champ + bouton « copier » pour une URL donnée (abonnement au calendrier,
// lien partageable d'une Liste…).
function copyLinkRow(url) {
  const field = el("input", {
    class: "subscribe-url",
    type: "text",
    readonly: "",
    value: url,
    onfocus: (ev) => ev.target.select(),
  })
  const btn = el(
    "button",
    {
      type: "button",
      class: "copy-btn",
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(url)
          btn.textContent = "Lien copié ✓"
        } catch {
          // Presse-papier indisponible (http, navigateur ancien) : on
          // sélectionne le champ pour un copier-coller manuel.
          field.focus()
          field.select()
          btn.textContent = "Sélectionné — copie-le"
        }
        setTimeout(() => (btn.textContent = "Copier le lien"), 2500)
      },
    },
    "Copier le lien",
  )
  return el("div", { class: "subscribe-url-row" }, field, btn)
}

// Identifiant d'URL d'une Liste (fragment de hash), ex. "Liste 04" → "liste-04",
// "Liste 24b" → "liste-24b", "Atelier Découverte 1" → "liste-atelier-decouverte-1".
// Toujours ASCII (accents retirés) pour rester lisible/copiable tel quel
// (ex. dans un groupe WhatsApp de pupitre).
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

// Retrouve la Liste correspondant à un fragment de hash ("liste-04"), parmi
// les Listes présentes dans les données chargées (une seule saison à la fois,
// donc pas d'ambiguïté entre saisons).
function listeFromSlug(slug) {
  const listes = new Set(state.events.map((e) => e.liste))
  for (const liste of listes) if (listeSlug(liste) === slug) return liste
  return null
}

// URL absolue et partageable d'une Liste (chemin relatif à la page courante,
// fonctionne donc aussi bien en production que dans une preview de PR).
function listeUrl(liste) {
  return new URL(`#${listeSlug(liste)}`, location.href).href
}

// Construit le contenu du dialogue « Liste » : mémo de production complet
// (chef, solistes, œuvres, effectif, durée — réutilise productionDetail) et
// tous les services de cette Liste, triés chronologiquement (réutilise
// eventChip). Les services annulés et toutes les catégories sont inclus,
// indépendamment des filtres de la vue courante : c'est le programme complet
// de la production qu'on veut voir ici.
function renderListeDialog(liste) {
  const box = document.getElementById("liste-content")
  const events = state.events
    .filter((e) => e.liste === liste)
    .sort((a, b) => a.start.localeCompare(b.start))

  box.replaceChildren(
    closeBtnTop(),
    el(
      "h2",
      {},
      el("span", { class: `liste-swatch ${listeColorClass(liste)}` }),
      " ",
      liste,
      state.recentListes.has(liste)
        ? el(
            "span",
            {
              class: "recent-dot",
              title: "Mémo de production modifié récemment",
            },
            "●",
          )
        : null,
    ),
    scorePortalLink(),
    ...productionDetail(liste),
    el("h3", { class: "detail-section" }, `Services (${events.length})`),
    events.length
      ? el(
          "div",
          { class: "liste-events" },
          ...events.map((e) => eventChip(e, { showDate: true })),
        )
      : el(
          "p",
          { class: "empty-msg" },
          "Aucun service trouvé pour cette liste.",
        ),
    el("h3", { class: "detail-section" }, "Lien partageable"),
    copyLinkRow(listeUrl(liste)),
  )
}

// Ouvre le dialogue « Liste » pour la Liste donnée, et met à jour l'URL
// (fragment #liste-04) pour permettre de la partager (ex. dans un groupe
// WhatsApp de pupitre).
function showListe(liste) {
  const detailDlg = document.getElementById("detail-dialog")
  if (detailDlg.open) detailDlg.close()
  renderListeDialog(liste)
  const slug = listeSlug(liste)
  if (location.hash.slice(1) !== slug) history.pushState(null, "", `#${slug}`)
  document.getElementById("liste-dialog").showModal()
}

// Synchronise le dialogue « Liste » avec le hash de l'URL courante : l'ouvre
// si le hash pointe vers une Liste connue (lien partagé, rechargement de
// page…), le referme si on navigue ailleurs (bouton précédent du navigateur).
function syncListeFromHash() {
  const slug = location.hash.slice(1)
  const liste = slug.startsWith("liste-") ? listeFromSlug(slug) : null
  if (liste) showListe(liste)
  else {
    const dlg = document.getElementById("liste-dialog")
    if (dlg.open) dlg.close()
  }
}

// --- Repères vacances / fériés dans la Grille --------------------------------

// Petites pastilles "GE"/"VD"/"FR" (une par région fériée ce jour) posées dans
// l'en-tête de colonne du jour, cliquables pour afficher le détail.
function feriesTags(date, feries) {
  return el(
    "div",
    { class: "ferie-tags" },
    ...feries.map((f) =>
      el(
        "button",
        {
          class: `ferie-tag ferie-${f.region.toLowerCase()}`,
          title: `Jour férié · ${REGION_LABEL[f.region]} : ${f.nom}`,
          onclick: () => showFeries(date, feries),
        },
        f.region,
      ),
    ),
  )
}

// Ligne de bandeaux "vacances" d'une région pour une semaine (7 jours). Les
// jours contigus d'une même période sont fusionnés (colspan) et portent le nom
// de la période ; la rentrée scolaire y figure comme un bandeau « Rentrée » d'un
// seul jour. Renvoie null si la semaine ne contient ni vacances ni rentrée.
function vacancesRow(region, days) {
  const noms = days.map((d) => vacanceNom(region, localKey(d)))
  const isRentree = days.map((d) =>
    RENTREES.some((r) => r.region === region && r.date === localKey(d)),
  )
  if (noms.every((n) => !n) && isRentree.every((r) => !r)) return null
  const row = el(
    "tr",
    { class: "vac-row" },
    el("td", { class: `vac-label vac-label-${region.toLowerCase()}` }, region),
  )
  let i = 0
  while (i < days.length) {
    // La rentrée est un jour isolé : bandeau « Rentrée » d'une seule colonne.
    if (isRentree[i]) {
      const day = days[i]
      row.append(
        el(
          "td",
          { class: `vac vac-${region.toLowerCase()}` },
          el(
            "button",
            {
              class: "vac-band rentree-band",
              title: `Rentrée scolaire · ${REGION_LABEL[region]}`,
              onclick: () => showRentree(region, day),
            },
            `Rentrée ${region}`,
          ),
        ),
      )
      i++
      continue
    }
    let j = i + 1
    while (j < days.length && !isRentree[j] && noms[j] === noms[i]) j++
    const span = j - i
    const nom = noms[i]
    const key = localKey(days[i])
    if (nom) {
      row.append(
        el(
          "td",
          { class: `vac vac-${region.toLowerCase()}`, colspan: span },
          el(
            "button",
            {
              class: "vac-band",
              title: `Vacances scolaires · ${REGION_LABEL[region]} : ${nom}`,
              onclick: () => showVacance(region, key),
            },
            nom,
          ),
        ),
      )
    } else {
      row.append(el("td", { class: "vac-empty", colspan: span }))
    }
    i = j
  }
  return row
}

// Réutilise le dialogue de détail pour présenter un férié / des vacances.
function showHolidayDialog(tag, ...content) {
  const dlg = document.getElementById("detail-dialog")
  const box = document.getElementById("detail-content")
  box.replaceChildren(
    closeBtnTop(),
    el("span", { class: "detail-cat" }, tag),
    ...content.filter((c) => c !== null && c !== undefined),
  )
  dlg.showModal()
}

function showFeries(date, feries) {
  showHolidayDialog(
    feries.length > 1 ? "Jours fériés" : "Jour férié",
    el("h2", {}, fmtDay(date, true)),
    el(
      "ul",
      { class: "holiday-list" },
      ...feries.map((f) =>
        el("li", {}, `${REGION_LABEL[f.region]} — ${f.nom}`),
      ),
    ),
  )
}

// Pastille « Repos » posée dans l'en-tête du samedi et du dimanche d'un
// week-end de repos (tableau de service) ; cliquable pour rappeler ce que ça
// signifie (public = musiciens, pas devs).
function reposTag(sat, sun) {
  return el(
    "button",
    {
      class: "repos-tag",
      title: "Week-end de repos de l'orchestre (tableau de service)",
      onclick: () => showRepos(sat, sun),
    },
    "Repos",
  )
}

function showRepos(sat, sun) {
  showHolidayDialog(
    "Repos",
    el("h2", {}, "Week-end de repos"),
    el("p", {}, `Du ${fmtDay(sat)} au ${fmtDay(sun)}.`),
    el(
      "p",
      {},
      "Week-end de repos de l'orchestre, tel qu'indiqué au tableau de service. " +
        "Des services techniques peuvent y figurer, mais sans les musicien·nes de l'orchestre.",
    ),
  )
}

// `key` : un jour ("AAAA-MM-JJ") de la période touchée. Un même nom revient
// chaque année (« Automne »…) : c'est ce jour qui désigne la bonne période.
function showVacance(region, key) {
  const v = VACANCES_SCOLAIRES.find(
    (x) => x.region === region && key >= x.start && key <= x.end,
  )
  showHolidayDialog(
    "Vacances scolaires",
    el("h2", {}, `${v.nom} — ${REGION_LABEL[region]}`),
    el("p", {}, fmtDateRange(parseDate(v.start), parseDate(v.end))),
  )
}

function showRentree(region, date) {
  showHolidayDialog(
    "Rentrée scolaire",
    el("h2", {}, `Rentrée — ${REGION_LABEL[region]}`),
    el("p", {}, `Premier jour d'école : ${fmtDay(date, true)}.`),
  )
}

// --- Vue grille (Bible) ------------------------------------------------------

function slotOf(e) {
  const h = parseInt(fmtTime(e.start).slice(0, 2) || "0", 10)
  return h < 12 ? 0 : h < 18 ? 1 : 2
}

const SLOT_NAMES = ["Matin", "Ap-midi", "Soir"]

// Calendrier papier : le matin court jusqu'à 13 h, l'après-midi jusqu'à 19 h.
function paperSlotOf(e) {
  const h = parseInt(fmtTime(e.start).slice(0, 2) || "0", 10)
  return h < 13 ? 0 : h < 19 ? 1 : 2
}

// Découpage de la saison courante en périodes de 4 semaines à partir du 1er
// lundi d'août (cf. § Vocabulaire métier de CLAUDE.md), même découpage que la
// « Bible » papier. Partagé entre la vue Grille et la vue Document.
function seasonPeriodes() {
  const start = firstMondayOfAugust(state.season)
  const end = firstMondayOfAugust(state.season + 1)
  const nWeeks = Math.round((end - start) / (7 * 86400e3))
  const nPeriodes = Math.ceil(nWeeks / 4)
  const periodes = []
  for (let p = 0; p < nPeriodes; p++) {
    const pStart = addDays(start, p * 28)
    const pEndExcl = p === nPeriodes - 1 ? end : addDays(pStart, 28)
    const pEnd = addDays(pEndExcl, -1)
    const weeksInPeriode = Math.round((pEndExcl - pStart) / (7 * 86400e3))
    periodes.push({ index: p, pStart, pEnd, pEndExcl, weeksInPeriode })
  }
  return periodes
}

function periodeTitle({ index, pStart, pEnd }) {
  return `Période ${index + 1} — du ${pStart.getDate()} ${MONTH_NAMES[pStart.getMonth()]} au ${pEnd.getDate()} ${MONTH_NAMES[pEnd.getMonth()]} ${pEnd.getFullYear()}`
}

// Regroupe par jour les événements visibles, et rassemble les repères
// (fériés, week-ends de repos) nécessaires à la construction des grilles de
// semaine. Partagé entre la vue Grille et la vue Document.
function weekTableContext(events = visibleEvents()) {
  const byDay = new Map()
  for (const e of events) {
    const key = e.start.slice(0, 10)
    if (!byDay.has(key)) byDay.set(key, [])
    byDay.get(key).push(e)
  }
  return {
    events,
    byDay,
    todayKey: localKey(new Date()),
    holidayRegions: new Set(state.prefs.holidayRegions),
    feriesMap: (state.holidays && state.holidays.feries) || new Map(),
    // Week-ends de repos officiels (repris du tableau de service, cf.
    // WEEKENDS_REPOS), repérés par la date de leur samedi. Ne se déduisent pas
    // du planning : un week-end de repos peut comporter des services sans les
    // musiciens de l'orchestre.
    reposSaturdays: new Set(WEEKENDS_REPOS),
  }
}

// Construit le <table class="week"> d'une semaine (grille de 7 jours × 3
// créneaux), avec repères jour courant / week-end de repos / jours fériés.
// L'étiquette de la semaine est son numéro ISO dans l'année (S1 à S52 ou S53),
// comme sur le calendrier papier, et non plus son rang dans la période (#237).
// Partagé entre la vue Grille et la vue Document (impression).
function buildWeekTable(days, ctx) {
  const { byDay, todayKey, holidayRegions, feriesMap, reposSaturdays } = ctx
  const hasToday = days.some((d) => localKey(d) === todayKey)
  // Week-end « repos » : week-end signalé « repos » dans le tableau de
  // service (repéré par la date de son samedi, days[5]). Les deux jours sont
  // alors teintés et portent chacun une pastille « Repos ».
  const [sat, sun] = [days[5], days[6]]
  const reposWeekend = reposSaturdays.has(localKey(sat))

  const table = el("table", { class: "week" })
  if (hasToday) table.id = "current-week"
  const headRow = el(
    "tr",
    {},
    el("th", { class: "week-label" }, `S${isoWeek(days[0])}`),
  )
  for (const d of days) {
    const key = localKey(d)
    const feries = (feriesMap.get(key) || []).filter((f) =>
      holidayRegions.has(f.region),
    )
    const isWeekend = d.getDay() === 0 || d.getDay() === 6
    // Une classe "ferie-<région>" par région fériée ce jour-là : la case
    // se colore alors du dégradé des seules régions concernées (cf.
    // règles CSS th.ferie-ge / .ferie-vd / .ferie-fr et leurs
    // combinaisons), au lieu d'une teinte "férié" générique qui ne disait
    // pas quelle(s) région(s) étaient concernées.
    const ferieRegions = REGIONS.filter((r) =>
      feries.some((f) => f.region === r),
    )
    const cls = [
      key === todayKey ? "today" : "",
      ...ferieRegions.map((r) => `ferie-${r.toLowerCase()}`),
      reposWeekend && isWeekend ? "repos" : "",
    ]
      .filter(Boolean)
      .join(" ")
    const th = el("th", { class: cls }, fmtDay(d))
    if (feries.length) th.append(feriesTags(d, feries))
    if (reposWeekend && isWeekend) th.append(reposTag(sat, sun))
    headRow.append(th)
  }
  const thead = el("thead", {}, headRow)
  for (const region of REGIONS) {
    if (!holidayRegions.has(region)) continue
    const vacRow = vacancesRow(region, days)
    if (vacRow) thead.append(vacRow)
  }
  table.append(thead)

  const tbody = el("tbody")
  for (let slot = 0; slot < 3; slot++) {
    const row = el("tr", {}, el("td", { class: "slot-name" }, SLOT_NAMES[slot]))
    for (const d of days) {
      const isWeekend = d.getDay() === 0 || d.getDay() === 6
      const cls = [
        localKey(d) === todayKey ? "today" : "",
        reposWeekend && isWeekend ? "repos" : "",
      ]
        .filter(Boolean)
        .join(" ")
      const cell = el("td", { class: cls })
      const dayEvents = (byDay.get(localKey(d)) || []).filter(
        (e) => slotOf(e) === slot,
      )
      for (const e of dayEvents) cell.append(eventChip(e))
      row.append(cell)
    }
    tbody.append(row)
  }
  table.append(tbody)
  return table
}

// Grille de la saison filtrée par les Réglages, sous le bandeau commun
// (viewToolbar). La recherche ne vit plus dans la vue : elle s'ouvre depuis
// la loupe de l'en-tête (setSearch).
function renderGrille(main) {
  const gridBody = el("div", { class: "grille-body" })
  main.append(viewToolbar("grille"), gridBody)

  const ctx = weekTableContext()

  for (const periode of seasonPeriodes()) {
    const section = el("section", {
      class: "periode",
      id: `periode-${periode.index + 1}`,
    })
    section.append(el("h2", { class: "periode-title" }, periodeTitle(periode)))

    for (let w = 0; w < periode.weeksInPeriode; w++) {
      const monday = addDays(periode.pStart, w * 7)
      const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
      section.append(
        el("div", { class: "week-scroll" }, buildWeekTable(days, ctx)),
      )
    }
    gridBody.append(section)
  }
}

// --- Vue document (saison complète imprimable) ------------------------------

// Listes ayant au moins un service dans une période, avec leur fiche de
// programme complète (chef, solistes, œuvres, instrumentation) — seulement
// celles dont le mémo de production dit quelque chose (sinon la fiche serait
// vide : beaucoup de programmes lointains n'ont pas encore de mémo publié).
function periodeListeCards(periode, ctx) {
  const startKey = localKey(periode.pStart)
  const endKeyExcl = localKey(periode.pEndExcl)
  const listes = [
    ...new Set(
      ctx.events
        .filter((e) => {
          const key = e.start.slice(0, 10)
          return key >= startKey && key < endKeyExcl
        })
        .map((e) => e.liste),
    ),
  ].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }))
  return listes
    .map((liste) => ({ liste, detail: productionDetail(liste) }))
    .filter(({ detail }) => detail.length)
}

// Une période, avec sa grille de services puis les fiches de programme
// (chef, solistes, œuvres, instrumentation) des Listes travaillées pendant
// cette période — reprend l'esprit de l'ancienne Bible de saison papier
// (retour #114 : PDF fourni en exemple par @schneiderflute-create, dont on
// ne reprend que la mise en page, pas les données), en deux pages dédiées
// plutôt qu'une seule : le planning, agrandi, occupe sa propre page (cf.
// .doc-periode-planning dans style.css), suivi d'un saut de page vers le
// détail des Listes. Un planning ou un détail trop chargé déborde
// simplement sur la page suivante, l'objectif étant une page pleine par
// partie dans le cas courant, pas une garantie absolue.
function renderPeriodePage(periode, ctx) {
  const planning = el("div", { class: "doc-periode-planning" })
  planning.append(el("h2", { class: "periode-title" }, periodeTitle(periode)))
  for (let w = 0; w < periode.weeksInPeriode; w++) {
    const monday = addDays(periode.pStart, w * 7)
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
    planning.append(
      el("div", { class: "week-scroll" }, buildWeekTable(days, ctx)),
    )
  }

  const cards = periodeListeCards(periode, ctx)
  const listes = cards.length
    ? el(
        "div",
        { class: "doc-periode-listes" },
        ...cards.map(({ liste, detail }) =>
          el(
            "div",
            { class: "detail-box doc-liste-card" },
            el("h3", { class: "doc-liste-title" }, liste),
            ...detail,
          ),
        ),
      )
    : null

  return el(
    "section",
    {
      class: "doc-periode-page" + (listes ? "" : " no-listes"),
      id: `doc-periode-${periode.index + 1}`,
    },
    planning,
    ...(listes ? [listes] : []),
  )
}

// Reprend la grille de services de la vue Grille, avec, à côté de chaque
// période, les fiches de programme des Listes qui y sont travaillées —
// l'équivalent des « encarts Listes » de l'ancienne Bible de saison papier
// (cf. issue #111 et retour #114). Ces fiches sont construites ici pour les
// deux usages de la vue Bible mais ne s'affichent qu'à l'impression
// (`.doc-periode-listes` masquée à l'écran, restaurée sous @media print,
// cf. style.css) : à l'écran, le détail d'une Liste reste à un clic (dialogue
// Liste), la fiche complète n'apportait qu'un encombrement inutile (retour
// #134) — seule la Bible PDF exportée reste le document complet.
// Pensée pour l'impression (@media print, cf. style.css) : contrairement à
// l'ancienne Bible papier, toujours à jour puisqu'elle vient des mêmes
// données que le reste de l'app, sans pipeline de génération périodique à
// maintenir en plus.
// Volontairement indépendante des Réglages du musicien qui la consulte
// (catégories/listes masquées, services sans orchestre…, cf. allSeasonEvents) :
// c'est le document de référence de la saison complète, pas une vue
// personnalisée (retour #114).
function renderDocument(main) {
  const docBody = el("div", { class: "doc-body" })
  const ctx = weekTableContext(allSeasonEvents())
  for (const periode of seasonPeriodes())
    docBody.append(renderPeriodePage(periode, ctx))
  main.append(viewToolbar("document"), docBody)
}

// --- Vue calendrier papier (agenda à imprimer en paysage) -------------------

// Calendrier simplifié à imprimer : une période de 4 semaines par page A4
// paysage, toutes les semaines de la même hauteur, et dans chaque case
// seulement « n° de Liste · heures · lieu » — de quoi s'en servir comme agenda
// papier général, où l'on note au stylo ses autres rendez-vous (issue #224).
// Ne remplace ni la Bible complète ni l'Agenda personnalisé, qui restent
// inchangés. Les services annulés n'y figurent jamais.
// Numéro de semaine ISO (1-53, la semaine 1 contient le premier jeudi de
// l'année) : celui des agendas et calendriers du commerce.
function isoWeek(d) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7))
  const jan4 = new Date(t.getFullYear(), 0, 4)
  return (
    1 + Math.round(((t - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7)
  )
}

// « 10h00–13h00 » : heure de début et heure de fin (issue #226). Sans heure de
// fin utilisable (absente, ou un autre jour), on garde le début seul.
function paperRange(e) {
  const h = (s) => fmtTime(s).replace(":", "h")
  const sameDay = e.end && e.end.slice(0, 10) === e.start.slice(0, 10)
  return sameDay && fmtTime(e.end) && e.end !== e.start
    ? `${h(e.start)}–${h(e.end)}`
    : h(e.start)
}

function paperCell(d, events) {
  const first = d.getDate() === 1
  return el(
    "div",
    { class: "paper-day" + ([0, 6].includes(d.getDay()) ? " weekend" : "") },
    el(
      "div",
      { class: "paper-date" },
      first ? `1er ${MONTH_NAMES[d.getMonth()]}` : String(d.getDate()),
    ),
    // Trois cases par jour (matin, après-midi, soir) pour garder les services
    // lisibles et laisser de la place au stylo (retour sur #225).
    ...SLOT_NAMES.map((name, slot) =>
      el(
        "div",
        { class: "paper-slot", "data-slot": name[0] },
        ...events
          .filter((e) => paperSlotOf(e) === slot)
          .map((e) =>
            el(
              "div",
              { class: `paper-evt evt ${listeColorClass(e.liste)}` },
              el("b", {}, e.liste.replace(/^Liste\s+/i, "")),
              ` ${paperRange(e)} ${shortLocation(e.location)}`,
            ),
          ),
      ),
    ),
  )
}

function renderPaper(main) {
  const global = state.paperFrom === "document"
  const events = (global ? allSeasonEvents() : visibleEvents()).filter(
    (e) => !e.cancelled,
  )
  const ctx = weekTableContext(events)
  const stamp = fmtDay(new Date(), true)

  main.append(
    el(
      "div",
      { class: "view-toolbar paper-toolbar" },
      el(
        "div",
        { class: "doc-intro" },
        el(
          "p",
          {},
          global
            ? "Saison complète, non filtrée : une période par page, uniquement n° de Liste, heure et lieu."
            : "Selon tes choix dans les Réglages : une période par page, uniquement n° de Liste, heure et lieu.",
        ),
        el(
          "p",
          {},
          "À l'impression, choisis le format A4 en orientation Paysage.",
        ),
        el(
          "div",
          { class: "agenda-actions-btns" },
          el(
            "button",
            { type: "button", onclick: () => setView(state.paperFrom) },
            "← Retour",
          ),
          el(
            "button",
            {
              type: "button",
              class: "doc-print-btn",
              onclick: () => window.print(),
            },
            "🖨️ Imprimer / exporter en PDF",
          ),
        ),
      ),
    ),
  )

  const pages = el("div", { class: "paper-pages" })
  for (const periode of seasonPeriodes()) {
    const grid = el(
      "div",
      { class: "paper-grid", style: `--weeks:${periode.weeksInPeriode}` },
      el("div", { class: "paper-head" }, "Sem."),
      ...[1, 2, 3, 4, 5, 6, 0].map((i) =>
        el("div", { class: "paper-head" }, DAY_NAMES_LONG[i]),
      ),
    )
    for (let w = 0; w < periode.weeksInPeriode; w++) {
      const monday = addDays(periode.pStart, w * 7)
      grid.append(el("div", { class: "paper-week" }, String(isoWeek(monday))))
      for (let i = 0; i < 7; i++) {
        const d = addDays(monday, i)
        const dayEvents = (ctx.byDay.get(localKey(d)) || [])
          .slice()
          .sort((a, b) => a.start.localeCompare(b.start))
        grid.append(paperCell(d, dayEvents))
      }
    }
    pages.append(
      el(
        "section",
        { class: "paper-page" },
        el(
          "h2",
          { class: "paper-title" },
          periodeTitle(periode),
          el(
            "small",
            {},
            `${seasonLabel(state.season)} · ${global ? "Bible" : "Agenda personnalisé"} · généré le ${stamp}`,
          ),
        ),
        grid,
      ),
    )
  }
  main.append(el("div", { class: "paper-scroll" }, pages))
}

// --- Vue détail des Listes (document compact à imprimer) -------------------

// Document sans planning : uniquement la fiche de chaque Liste (chef,
// solistes, œuvres, instrumentation, séries contraires), rangée en colonnes
// qui se remplissent l'une après l'autre pour limiter le nombre de pages
// (retour sur #225). Comme le calendrier papier, il reprend la saison
// complète depuis la Bible, ou les seules Listes de l'Agenda personnalisé.
function renderListes(main) {
  const global = state.paperFrom === "document"
  const events = (global ? allSeasonEvents() : visibleEvents()).filter(
    (e) => !e.cancelled,
  )
  const range = new Map()
  for (const e of events) {
    const r = range.get(e.liste) || { first: e.start, last: e.start }
    if (e.start < r.first) r.first = e.start
    if (e.start > r.last) r.last = e.start
    range.set(e.liste, r)
  }
  // Ordre chronologique (premier service), puis numéro de Liste à égalité.
  const cards = [...range.keys()]
    .sort(
      (a, b) =>
        range.get(a).first.localeCompare(range.get(b).first) ||
        a.localeCompare(b, "fr", { numeric: true }),
    )
    .map((liste) => ({ liste, detail: productionDetail(liste) }))
    .filter(({ detail }) => detail.length)

  main.append(
    el(
      "div",
      { class: "view-toolbar paper-toolbar" },
      el(
        "div",
        { class: "doc-intro" },
        el(
          "p",
          {},
          global
            ? "Saison complète, non filtrée : le détail de chaque Liste, sans le planning."
            : "Selon tes choix dans les Réglages : le détail de chaque Liste, sans le planning.",
        ),
        el(
          "p",
          {},
          "Les fiches suivent l’ordre chronologique de la saison et sont rangées en colonnes pour tenir sur le moins de pages possible. Seules les Listes dont le mémo de production est publié apparaissent.",
        ),
        el(
          "div",
          { class: "agenda-actions-btns" },
          el(
            "button",
            { type: "button", onclick: () => setView(state.paperFrom) },
            "← Retour",
          ),
          el(
            "button",
            {
              type: "button",
              class: "doc-print-btn",
              onclick: () => window.print(),
            },
            "🖨️ Imprimer / exporter en PDF",
          ),
        ),
      ),
    ),
    el(
      "div",
      { class: "listes-sheet" },
      ...cards.map(({ liste, detail }) => {
        const r = range.get(liste)
        const from = new Date(r.first)
        const to = new Date(r.last)
        const dates =
          localKey(from) === localKey(to)
            ? fmtDay(from)
            : `${fmtDay(from)} → ${fmtDay(to)}`
        return el(
          "div",
          { class: "detail-box doc-liste-card" },
          el("h3", { class: "doc-liste-title" }, liste),
          el("p", { class: "liste-dates" }, dates),
          ...detail,
        )
      }),
    ),
  )
}

// Bandeau sticky commun aux vues Agenda et Bible, juste sous l'en-tête
// (`--header-h`, posée par observeHeaderHeight) : « Aujourd'hui », la période
// affichée (mise à jour au défilement, cf. updatePeriodLabel) et « ⋯ », qui
// range les actions rares (openMenu). Il remplace l'ancien sous-menu de
// cinq boutons, la phrase d'introduction et le champ de recherche, qui
// occupaient le tiers de l'écran d'un téléphone avant le premier service.
function viewToolbar(from) {
  return el(
    "div",
    { class: "view-toolbar" },
    el(
      "div",
      { class: "view-bar" },
      el(
        "button",
        { type: "button", class: "pill", onclick: showTodayDialog },
        "Aujourd'hui",
      ),
      el("span", { class: "period-label" }),
      el(
        "button",
        {
          type: "button",
          class: "pill icon-pill",
          "aria-label": "Plus d'actions",
          onclick: () => openMenu(from),
        },
        icon("dots"),
      ),
    ),
  )
}

// « Période 4 — du 26 oct. au 22 nov. 2026 » → « Période 4 · 26 oct. – 22 nov. »
function shortPeriodTitle(title) {
  return title.replace(/ — du (.+) au (.+) \d{4}$/, " · $1 – $2")
}

// Période dont le titre est passé sous le bandeau : c'est celle qu'on lit.
function updatePeriodLabel() {
  const label = document.querySelector(".period-label")
  if (!label) return
  const bar = document.querySelector(".view-toolbar").getBoundingClientRect()
  let current = null
  for (const h of document.querySelectorAll("#main .periode-title")) {
    if (h.getBoundingClientRect().top > bar.bottom + 40) break
    current = h
  }
  current ??= document.querySelector("#main .periode-title")
  const text = current ? shortPeriodTitle(current.textContent) : ""
  if (label.textContent !== text) label.textContent = text
}

let periodLabelQueued = false
window.addEventListener("scroll", () => {
  if (periodLabelQueued) return
  periodLabelQueued = true
  requestAnimationFrame(() => {
    periodLabelQueued = false
    updatePeriodLabel()
  })
})

// Menu « ⋯ » : feuille qui monte du bas de l'écran, une ligne par action.
function menuItem(iconName, label, hint, action) {
  return el(
    "button",
    {
      type: "button",
      class: "menu-item",
      onclick: () => {
        document.getElementById("menu-dialog").close()
        action()
      },
    },
    icon(iconName),
    el(
      "span",
      { class: "menu-text" },
      label,
      hint ? el("small", {}, hint) : null,
    ),
    icon("chevron"),
  )
}

function openMenu(from) {
  const openPaper = (view) => () => {
    state.paperFrom = from
    setView(view)
  }
  const items =
    from === "grille"
      ? [
          menuItem(
            "calendarPlus",
            "S'abonner dans mon agenda",
            "iPhone, Google, Outlook…",
            openSubscribeDialog,
          ),
          menuItem(
            "bell",
            "Notifications",
            "Être prévenu des changements",
            () => {
              setView("reglages")
              document.getElementById("prefs-notifs").scrollIntoView()
            },
          ),
        ]
      : [
          menuItem(
            "printer",
            "Imprimer / exporter en PDF",
            "Toute la saison, avec le détail des Listes",
            () => window.print(),
          ),
        ]
  items.push(
    menuItem(
      "pin",
      "Salles Marie Laggé",
      "Grande salle et studios : libres ou occupés",
      openPaper("salles"),
    ),
    menuItem(
      "calendar",
      "Calendrier papier",
      "Une période par page A4",
      openPaper("papier"),
    ),
    menuItem(
      "file",
      "Détail des Listes",
      "Programmes et effectifs, à imprimer",
      openPaper("listes"),
    ),
  )
  if (!isStandalone())
    items.push(
      menuItem("phone", "Installer l'app", "Sur l'écran d'accueil", () => {
        renderInstall()
        document.getElementById("install-dialog").showModal()
      }),
    )
  document
    .getElementById("menu-content")
    .replaceChildren(el("div", { class: "sheet-grab" }), ...items)
  document.getElementById("menu-dialog").showModal()
}

// --- Vue Salles : occupation des salles d'Uni Mail (#264) -------------------

// Pour savoir, avant d'appeler la régie, si la grande salle Marie Laggé ou un
// studio est libre. Lecture seule : on ne réserve pas depuis Bémol. Un jour à
// la fois, une frise par salle (de SALLES_FROM à SALLES_TO heures) et la liste
// de ses occupations.
const SALLES_FROM = 7
const SALLES_TO = 23
// Occupation de tout le bâtiment (montage, auditions…) : vaut pour chaque salle.
const SALLES_TOUTES = "Tous les espaces"

function renderSalles(main) {
  const data = state.salles
  const todayKey = localKey(new Date())
  const covers = (k) => k >= data.from && k <= data.to
  state.sallesDay ??= parseDate(
    !data || covers(todayKey) ? todayKey : data.from,
  )
  const day = state.sallesDay
  const key = localKey(day)
  const go = (d) => () => {
    state.sallesDay = d
    renderContent()
  }
  const navBtn = (label, delta, glyph) =>
    el(
      "button",
      { type: "button", "aria-label": label, onclick: go(addDays(day, delta)) },
      glyph,
    )

  main.append(
    el(
      "div",
      { class: "view-toolbar" },
      el(
        "div",
        { class: "agenda-actions-btns" },
        el(
          "button",
          { type: "button", onclick: () => setView(state.paperFrom) },
          "← Retour",
        ),
        el(
          "button",
          {
            type: "button",
            onclick: go(parseDate(todayKey)),
            disabled: key === todayKey ? "" : null,
          },
          "Aujourd'hui",
        ),
      ),
      el(
        "div",
        { class: "view-bar salles-nav" },
        navBtn("Jour précédent", -1, "‹"),
        el("h2", {}, fmtDay(day, true, true)),
        navBtn("Jour suivant", 1, "›"),
      ),
    ),
  )

  if (!data) {
    main.append(
      el(
        "p",
        { class: "empty-msg" },
        "L'occupation des salles n'est pas encore disponible.",
      ),
    )
    return
  }
  if (!covers(key)) {
    main.append(
      el(
        "p",
        { class: "empty-msg" },
        `Pas d'information pour ce jour : le planning des salles couvre ${fmtDateRange(parseDate(data.from), parseDate(data.to)).toLowerCase()}.`,
      ),
    )
    return
  }

  const ofDay = data.bookings.filter((b) => b.start.slice(0, 10) === key)
  const hour = (s) => {
    const [h, m] = fmtTime(s).split(":").map(Number)
    return Math.min(Math.max(h + m / 60, SALLES_FROM), SALLES_TO)
  }
  // Fin à minuit, notée « 00:00 » du même jour : la frise va jusqu'au bout.
  const endHour = (b) => (b.end <= b.start ? SALLES_TO : hour(b.end))
  const pos = (h) => ((h - SALLES_FROM) / (SALLES_TO - SALLES_FROM)) * 100

  main.append(
    ...data.salles.map((salle) => {
      const list = ofDay.filter(
        (b) => b.salle === salle || b.salle === SALLES_TOUTES,
      )
      return el(
        "section",
        { class: "salle-card" },
        el("h3", {}, salle),
        el(
          "div",
          { class: "salle-frise", "aria-hidden": "true" },
          ...list.map((b) =>
            el("span", {
              class: "salle-occ",
              style: `left:${pos(hour(b.start))}%;right:${100 - pos(endHour(b))}%`,
            }),
          ),
        ),
        el(
          "div",
          { class: "salle-heures", "aria-hidden": "true" },
          ...[8, 12, 16, 20].map((h) =>
            el("span", { style: `left:${pos(h)}%` }, `${h}h`),
          ),
        ),
        list.length
          ? el(
              "ul",
              {},
              ...list.map((b) =>
                el(
                  "li",
                  {},
                  el("b", {}, paperRange(b)),
                  ` ${b.activity}`,
                  b.liste ? ` · ${b.liste}` : "",
                  b.salle === SALLES_TOUTES ? " (tout le bâtiment)" : "",
                ),
              ),
            )
          : el("p", { class: "salle-libre" }, "✓ Libre toute la journée"),
      )
    }),
    el(
      "p",
      { class: "salles-note" },
      `D'après le planning des salles de Dièse, dernière évolution : ${fmtInstant(data.updatedAt)}. ` +
        "Bémol ne fait qu'afficher : pour réserver, rien ne change.",
    ),
  )
}

// --- Vue modifications --------------------------------------------------------

function changeLine(e) {
  return `${fmtDateStr(e.start)} · ${e.liste} ${e.activity} · ${shortLocation(e.location)}`
}

// En-tête d'un relevé (date + heure), commun aux changements de planning et de mémo.
function changeEntryHeading(at) {
  const d = new Date(at)
  return `Relevé du ${fmtDay(d, true)} à ${fmtClock(d)}`
}

// Un événement déjà terminé au moment de la consultation (fin avant
// l'instant présent, pas au moment du relevé) : ajouté, modifié ou
// supprimé, il n'y a plus rien à en faire une fois qu'il a eu lieu — la
// notification n'est plus qu'un rappel inutile d'un service déjà passé
// (retour #184, dans la continuité de #182/#183). Pour une modif, on
// regarde l'état après changement (m.after) : c'est lui qui détermine si
// l'événement, tel qu'il existe désormais, est passé ou non.
function isPastEvent(e) {
  return new Date(e.end) < new Date()
}

// Une série (liste/production) entièrement terminée : plus aucun de ses
// événements n'est à venir. Un programme du mémo de production n'a pas
// d'horaire propre (juste un chef, des œuvres…) — à la différence d'un
// service du planning, seule sa série dans son ensemble peut être dite
// passée (retour #184, suite de #185 : les changements du mémo restaient
// affichés indéfiniment, même pour une production entièrement jouée).
function isListeFinished(liste) {
  return state.events.filter((e) => e.liste === liste).every(isPastEvent)
}

// Nombre de changements « atomiques » d'un relevé (planning ou mémo), pour le
// badge. Un ajout/suppression/modif touchant un service « sans orchestre »
// (cf. isNoOrchestra) ou un événement déjà passé (cf. isPastEvent) n'est pas
// compté : à la différence du planning lui-même (où ces services restent
// visibles par défaut, préférence showNoOrchestra), le journal des
// changements les exclut systématiquement — c'est le journal qui encombre,
// pas la présence du service au planning (retour #182, ex. un service
// technique ; retour #184 pour les événements passés, et pour les
// programmes du mémo dont la série est terminée, cf. isListeFinished).
function countChanges(entry) {
  if (entry.type === "memo")
    return entry.programs
      .filter((p) => !isListeFinished(p.liste))
      .reduce(
        (n, p) =>
          p.status === "modified"
            ? n +
              (p.fields ? p.fields.length : 0) +
              (p.worksAdded ? p.worksAdded.length : 0) +
              (p.worksRemoved ? p.worksRemoved.length : 0) +
              (p.worksModified ? p.worksModified.length : 0)
            : n + 1,
        0,
      )
  return (
    entry.added.filter((e) => !isNoOrchestra(e) && !isPastEvent(e)).length +
    entry.removed.filter((e) => !isNoOrchestra(e) && !isPastEvent(e)).length +
    entry.modified.filter(
      (m) =>
        isSignificantModification(m) &&
        !isNoOrchestra(m.after) &&
        !isPastEvent(m.after),
    ).length
  )
}

// Libellés des champs d'un programme dans le diff du mémo de production.
const MEMO_FIELD_LABELS = {
  chef: "chef",
  effectif: "effectif",
  duree: "durée",
  info: "information générale",
  contraires: "séries contraires",
  tenue: "tenue",
  solistes: "solistes",
}

// Un relevé garde l'événement tel qu'il était à ce moment-là : la fiche montre
// le service tel qu'il est aujourd'hui (horaire, lieu…), ou cet instantané
// avec une mention s'il a été supprimé depuis.
function showChangedEvent(e) {
  const current = state.events.find((x) => x.uid === e.uid)
  showDetail(current || e, { gone: !current })
}

// Boîte d'un relevé de changements de planning (ajouts / modifs / suppressions).
// Ne montre que les modifs significatives (issue #178, cf. significantFields),
// écarte les services sans orchestre (#183) et les événements déjà passés
// (#184, cf. isPastEvent), et rend `null` si le relevé, une fois filtré, n'a
// plus rien à montrer (ex. un relevé qui ne contenait qu'une correction de
// casse du lieu).
function planningEntryBox(entry) {
  const added = entry.added.filter((e) => !isNoOrchestra(e) && !isPastEvent(e))
  const removed = entry.removed.filter(
    (e) => !isNoOrchestra(e) && !isPastEvent(e),
  )
  const modified = entry.modified
    .map((m) => ({ m, fields: significantFields(m) }))
    .filter(
      (x) =>
        x.fields.length && !isNoOrchestra(x.m.after) && !isPastEvent(x.m.after),
    )

  if (!added.length && !modified.length && !removed.length) return null

  const box = el("div", { class: "change-entry" })
  box.append(el("h3", {}, changeEntryHeading(entry.at)))

  for (const e of added)
    box.append(
      el(
        "div",
        {
          class: "change-item added",
          "data-kind": "added",
          onclick: () => showChangedEvent(e),
        },
        `➕ Ajouté : ${changeLine(e)}`,
      ),
    )

  for (const { m, fields } of modified) {
    // Un concours dont le poste passe de « à définir » à un poste précis
    // (issue #178) mérite d'être bien plus visible qu'une modif ordinaire :
    // c'est le seul avertissement dont dispose le musicien qui n'avait pas
    // sélectionné ce concours faute de savoir de quel poste il s'agissait.
    const concoursDefini = fields.includes("liste")
    const item = el(
      "div",
      {
        class: `change-item modified${concoursDefini ? " concours-defini" : ""}`,
        "data-kind": concoursDefini ? "concours-defini" : "modified",
        onclick: () => showChangedEvent(m.after),
      },
      concoursDefini
        ? `🎯 Concours défini : ${changeLine(m.after)}`
        : `✏️ Modifié : ${changeLine(m.after)}`,
    )
    for (const f of fields) {
      item.append(
        el(
          "div",
          { class: "field-diff" },
          `${FIELD_LABELS[f] || f} : `,
          el("span", { class: "old" }, fieldDiffValue(f, m.before[f])),
          " → ",
          el("span", { class: "new" }, fieldDiffValue(f, m.after[f])),
        ),
      )
    }
    box.append(item)
  }

  for (const e of removed)
    box.append(
      el(
        "div",
        { class: "change-item removed", "data-kind": "removed" },
        `➖ Supprimé : ${changeLine(e)}`,
      ),
    )

  return box
}

// Ancien → nouveau d'un champ du mémo. Un texte long (l'« Information
// générale » fait souvent vingt lignes) affiché en entier deux fois, barré
// puis en vert, est illisible : on n'y voyait pas qu'une seule ligne avait été
// ajoutée. Au-delà de DIFF_MIN_LENGTH caractères, on compare donc mot à mot et
// on ne montre que ce qui change, entouré de quelques mots de contexte.
const DIFF_MIN_LENGTH = 60
const DIFF_CONTEXT_WORDS = 5

function textDiff(before, after) {
  if (
    !before ||
    !after ||
    Math.max(before.length, after.length) < DIFF_MIN_LENGTH
  )
    return [
      el("span", { class: "old" }, before || "—"),
      " → ",
      el("span", { class: "new" }, after || "—"),
    ]

  // Mots seuls : les espaces et retours à la ligne ne comptent pas comme des
  // changements.
  const a = before.split(/\s+/).filter(Boolean)
  const b = after.split(/\s+/).filter(Boolean)
  // Plus longue sous-suite commune (table remplie depuis la fin).
  const lcs = Array.from(
    { length: a.length + 1 },
    () => new Uint16Array(b.length + 1),
  )
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] =
        a[i] === b[j]
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1])

  // Suite de segments { op: "eq" | "del" | "ins", words }.
  const runs = []
  const push = (op, word) => {
    const last = runs.at(-1)
    if (last?.op === op) last.words.push(word)
    else runs.push({ op, words: [word] })
  }
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push("eq", a[i++])
      j++
    } else if (
      i < a.length &&
      (j === b.length || lcs[i + 1][j] >= lcs[i][j + 1])
    )
      // À égalité, l'ancien texte (barré) avant le nouveau.
      push("del", a[i++])
    else push("ins", b[j++])
  }

  const nodes = []
  runs.forEach(({ op, words }, k) => {
    if (op !== "eq") {
      nodes.push(
        el("span", { class: op === "del" ? "old" : "new" }, words.join(" ")),
        " ",
      )
      return
    }
    // Texte inchangé : seulement quelques mots de contexte de part et d'autre
    // d'un changement.
    const n = DIFF_CONTEXT_WORDS
    const head = k > 0 ? words.slice(0, n) : []
    const tail = k < runs.length - 1 ? words.slice(-n) : []
    if (words.length <= head.length + tail.length)
      nodes.push(words.join(" ") + " ")
    else
      nodes.push([...head, "…", ...tail].join(" ") + (tail.length ? " " : ""))
  })
  return nodes
}

// Un programme dans un relevé de mémo : champs modifiés (chef, effectif, durée,
// solistes) et œuvres ajoutées / retirées / modifiées.
function memoProgramItem(p) {
  const tag = el("span", { class: "change-tag" }, "Mémo de production")
  if (p.status === "added")
    return el(
      "div",
      {
        class: "change-item memo added",
        "data-kind": "memo",
        onclick: () => showListe(p.liste),
      },
      tag,
      ` ${p.liste} : nouveau programme au mémo`,
    )
  if (p.status === "removed")
    return el(
      "div",
      {
        class: "change-item memo removed",
        "data-kind": "memo",
        onclick: () => showListe(p.liste),
      },
      tag,
      ` ${p.liste} : programme retiré du mémo`,
    )

  const item = el(
    "div",
    {
      class: "change-item memo modified",
      "data-kind": "memo",
      onclick: () => showListe(p.liste),
    },
    tag,
    ` ${p.liste}`,
  )
  for (const f of p.fields || [])
    item.append(
      el(
        "div",
        { class: "field-diff" },
        `${MEMO_FIELD_LABELS[f.field] || f.field} : `,
        ...textDiff(f.before, f.after),
      ),
    )
  for (const oeuvre of p.worksAdded || [])
    item.append(
      el(
        "div",
        { class: "field-diff" },
        "œuvre ajoutée : ",
        el("span", { class: "new" }, oeuvre),
      ),
    )
  for (const oeuvre of p.worksRemoved || [])
    item.append(
      el(
        "div",
        { class: "field-diff" },
        "œuvre retirée : ",
        el("span", { class: "old" }, oeuvre),
      ),
    )
  for (const w of p.worksModified || [])
    item.append(
      el(
        "div",
        { class: "field-diff" },
        "œuvre modifiée : ",
        el("span", { class: "new" }, w.oeuvre),
        w.fields && w.fields.length
          ? ` (${w.fields.map((k) => WORK_FIELD_LABELS[k] || k).join(", ")})`
          : "",
      ),
    )
  return item
}

// Boîte d'un relevé de changements du mémo de production. Écarte les
// programmes dont la série est entièrement terminée (#184, cf.
// isListeFinished) et rend `null` si le relevé n'a plus rien à montrer.
function memoEntryBox(entry) {
  const programs = entry.programs.filter((p) => !isListeFinished(p.liste))
  if (!programs.length) return null

  const box = el("div", { class: "change-entry" })
  box.append(el("h3", {}, changeEntryHeading(entry.at)))
  for (const p of programs) box.append(memoProgramItem(p))
  return box
}

// Légende des couleurs de la vue Modifs (retour #180 : le code couleur par
// type de modification n'était visible qu'à travers un simple liseré, trop
// discret pour qu'on le remarque). Un type par couleur de fond des cases
// .change-item ci-dessous, réutilisées telles quelles ici.
const MODIFS_LEGEND = [
  ["added", "Ajouté"],
  ["removed", "Supprimé"],
  ["modified", "Modifié"],
  ["memo", "Mémo de production"],
  ["concours-defini", "Concours défini"],
]

// Filtre de la vue Modifs (demande #213) : un clic sur un type de la légende
// n'affiche que ce type, un second clic le désactive. Volontairement non
// mémorisé : on retrouve toujours la liste complète en rouvrant l'onglet.
function modifsLegend() {
  return el(
    "div",
    { class: "modifs-legend" },
    ...MODIFS_LEGEND.map(([cls, label]) =>
      el(
        "button",
        {
          type: "button",
          class: `modifs-legend-item${state.modifsFilter === cls ? " active" : ""}`,
          "aria-pressed": state.modifsFilter === cls ? "true" : "false",
          title:
            state.modifsFilter === cls
              ? "Cliquer pour tout réafficher"
              : `N'afficher que : ${label}`,
          onclick: () => {
            state.modifsFilter = state.modifsFilter === cls ? null : cls
            renderContent()
          },
        },
        el("span", { class: `modifs-legend-swatch ${cls}` }),
        " ",
        label,
      ),
    ),
  )
}

function renderModifs(main) {
  if (!state.changes.length) {
    main.append(
      el(
        "p",
        { class: "empty-msg" },
        "Aucune modification détectée pour l'instant. Cette page liste les changements de planning et du mémo de production au fil des mises à jour.",
      ),
    )
    return
  }

  main.append(modifsLegend())

  let shown = false
  for (const entry of state.changes) {
    const box =
      entry.type === "memo" ? memoEntryBox(entry) : planningEntryBox(entry)
    if (!box) continue
    if (state.modifsFilter) {
      for (const item of box.querySelectorAll(".change-item"))
        // Type au sens de la légende, posé à la construction : un programme
        // ajouté au mémo a aussi la classe « added », mais compte en Mémo.
        if (item.dataset.kind !== state.modifsFilter) item.remove()
      if (!box.querySelector(".change-item")) continue
    }
    main.append(box)
    shown = true
  }

  // Tous les relevés ne contenaient que des modifs mineures, filtrées (issue
  // #178), ou ne concernant que des événements déjà passés (#184) : le dire
  // plutôt que de laisser la page vide.
  if (!shown && state.modifsFilter)
    main.append(
      el(
        "p",
        { class: "empty-msg" },
        "Aucune modification de ce type récemment. Clique à nouveau sur le type choisi pour tout réafficher.",
      ),
    )
  else if (!shown)
    main.append(
      el(
        "p",
        { class: "empty-msg" },
        "Aucune modification importante récemment. Les corrections mineures de formulation ou de mise en forme, les modifications d'événements déjà passés, ainsi que les changements du mémo de production pour une série terminée, ne sont plus affichés ici.",
      ),
    )
}

// --- Recherche (intégrée aux vues Bible et Agenda personnalisé) --------------

// Cherche `query` dans le mémo de production (chef, solistes, œuvres) et dans
// les événements (activité, lieu, programme) de la saison courante, et
// regroupe les correspondances par Liste. Insensible à la casse et aux
// accents. Ne tient pas compte des préférences d'affichage (catégories/listes
// masquées) : la recherche doit pouvoir retrouver ce qu'on a caché ailleurs.
function searchResults(query) {
  const q = normalizeSearch(query)
  if (!q) return []

  const byListe = new Map() // liste → événements de la saison courante
  for (const e of state.events) {
    if (seasonYear(parseDate(e.start)) !== state.season) continue
    if (!byListe.has(e.liste)) byListe.set(e.liste, [])
    byListe.get(e.liste).push(e)
  }

  const results = []
  for (const [liste, events] of byListe) {
    const prod = state.productions[liste] || {}
    const solistes = (prod.solistes || []).filter(Boolean)
    const works = (prod.works || []).filter(Boolean)
    const workTitles = works.map((w) => (typeof w === "string" ? w : w.oeuvre))
    const haystack = [
      liste,
      prod.chef,
      ...solistes,
      ...workTitles,
      ...events.map((e) => e.activity),
      ...events.map((e) => e.location),
      ...events.map((e) => e.project),
    ]
      .filter(Boolean)
      .map(normalizeSearch)
      .join("   ")
    if (haystack.includes(q))
      results.push({
        liste,
        chef: prod.chef,
        solistes,
        workTitles,
        events: [...events].sort((a, b) => a.start.localeCompare(b.start)),
      })
  }

  return results.sort((a, b) =>
    a.liste.localeCompare(b.liste, "fr", { numeric: true }),
  )
}

// Boîte d'un résultat : infos du programme (chef, solistes, œuvres) suivies
// des services correspondants, réutilisant les chips habituelles (mêmes
// codes couleur, même détail au clic que les autres vues).
function searchGroupNode({ liste, chef, solistes, workTitles, events }) {
  const infoLines = []
  if (chef) infoLines.push(el("p", { class: "search-chef" }, chef))
  if (solistes.length)
    infoLines.push(el("p", { class: "search-solistes" }, solistes.join(" · ")))
  if (workTitles.length)
    infoLines.push(el("p", { class: "search-works" }, workTitles.join(" · ")))
  return el(
    "div",
    { class: "search-group" },
    el(
      "h3",
      {},
      el("span", { class: `liste-swatch ${listeColorClass(liste)}` }),
      " ",
      liste,
    ),
    ...infoLines,
    el(
      "div",
      { class: "search-dates" },
      ...events.map((e) => eventChip(e, { showDate: true })),
    ),
  )
}

// Recherche derrière la loupe de l'en-tête : le champ s'ouvre à la place du
// titre (classe « searching » sur l'en-tête), déjà sélectionné (focus dans le même geste que le tap, sinon iOS
// n'ouvre pas le clavier), et les résultats remplacent la vue en cours. Elle
// porte sur la saison complète, quels que soient les Réglages (cf.
// searchResults).
function setSearch(open) {
  state.searchOpen = open
  document.querySelector("header").classList.toggle("searching", open)
  const input = document.getElementById("search-input")
  input.value = ""
  if (open) {
    input.focus()
    renderContent()
  }
}

function renderSearchView(main) {
  const results = el("div", { class: "search-results" })
  renderSearchResults(results, document.getElementById("search-input").value)
  main.append(results)
}

function renderSearchResults(container, query) {
  const q = query.trim()
  if (!q) {
    container.replaceChildren(
      el(
        "p",
        { class: "empty-msg" },
        "Tape le nom d'une œuvre, d'un compositeur, d'un chef, d'un soliste, " +
          "d'un lieu ou d'une liste pour retrouver les programmes correspondants.",
      ),
    )
    return
  }
  const results = searchResults(q)
  if (!results.length) {
    container.replaceChildren(
      el("p", { class: "empty-msg" }, `Aucun résultat pour « ${q} ».`),
    )
    return
  }
  container.replaceChildren(...results.map(searchGroupNode))
}

// --- Préférences --------------------------------------------------------------

// --- Briques des Réglages : groupes en cartes, interrupteurs, dépliants ---

// Groupe de réglages : petit titre gris, carte, et une ligne d'aide dessous.
function prefsGroup(title, rows, foot, id) {
  return el(
    "section",
    { class: "prefs-group", id },
    el("h3", {}, title),
    el("div", { class: "prefs-card" }, ...rows),
    foot ? el("p", { class: "prefs-foot" }, foot) : null,
  )
}

// Option oui/non : libellé (et précision) à gauche, interrupteur à droite.
// C'est une case à cocher stylée en interrupteur (cf. .switch).
function switchRow(label, hint, checked, onchange) {
  const input = el("input", {
    type: "checkbox",
    class: "switch",
    onchange: (ev) => onchange(ev.target.checked),
  })
  input.checked = checked
  return el(
    "label",
    { class: "switch-row" },
    el("span", {}, label, hint ? el("small", {}, hint) : null),
    input,
  )
}

// En-tête dépliant (genre de production, détail par service) : un tap
// déplie ou replie `panel`, le chevron pivote.
function foldHead(label, panel) {
  const head = el(
    "button",
    {
      type: "button",
      class: "activite-tete",
      onclick: () => {
        panel.hidden = !panel.hidden
        head.classList.toggle("open", !panel.hidden)
      },
    },
    el("span", { class: "activite-option" }, label),
    icon("chevron"),
  )
  return head
}

function renderPrefs(box) {
  const listes = listesInSeason()

  // Note récapitulative mise à jour en place (sans reconstruire le panneau,
  // pour ne pas faire remonter la liste des cases au début à chaque coche).
  const note = el("strong", { class: "prefs-summary" })
  // Sélection vide = toutes les Listes, montrées toutes cochées (#279) : on
  // décoche ensuite celles où l'on ne joue pas. Toutes les cases cochées
  // s'enregistrent comme une sélection vide, sans quoi une Liste ajoutée
  // ensuite au planning resterait masquée. « Tout décocher », ou la dernière
  // case décochée, laisse au contraire les cases vides le temps de cocher les
  // siennes (`cleared`) ; l'agenda montre alors toutes les Listes.
  let cleared = false
  const checkboxes = new Map() // liste → <input>

  // Le bouton qui correspond à l'état des cases se met en évidence (#139).
  const updateSummary = () => {
    const selection = selectedListes()
    const n = selection.length
    note.textContent = n
      ? `${n} liste${n > 1 ? "s" : ""} cochée${n > 1 ? "s" : ""}`
      : cleared
        ? "Aucune cochée : toutes affichées"
        : "Toutes les listes"
    for (const [l, cb] of checkboxes)
      cb.checked = n ? selection.includes(l) : !cleared
    checkAllBtn.classList.toggle("active", !n && !cleared)
    uncheckAllBtn.classList.toggle("active", !n && cleared)
  }

  // Un nom absent de la saison reste enregistré (cf. selectedListes()).
  const setListes = (listes) => {
    cleared = !listes.length
    state.prefs.listes = [
      ...state.prefs.listes.filter((l) => !state.seasonListes.has(l)),
      ...allListesIfComplete(listes),
    ]
    savePrefs()
    updateSummary()
  }

  // Les cases à l'écran font la sélection. La page ne se reconstruit pas :
  // les genres dépliés restent dépliés, on peut cocher plusieurs cases à la
  // suite (l'agenda sera redessiné en revenant sur son onglet). Hors de cette
  // page, `cleared` est oublié : on retrouve toutes les cases cochées.
  const toggleListe = () =>
    setListes([...checkboxes].filter(([, cb]) => cb.checked).map(([l]) => l))

  // Les deux boutons effacent une sélection personnelle : on demande d'abord
  // confirmation (#279).
  const confirmReset = () =>
    !selectedListes().length ||
    confirm(
      "Tu vas perdre ton choix de Listes : il faudra recocher une à une les productions sur lesquelles tu joues. Continuer ?",
    )
  const checkAll = () => {
    if (confirmReset()) setListes([...state.seasonListes])
  }
  const uncheckAll = () => {
    if (confirmReset()) setListes([])
  }

  // Masque/affiche un service précis d'une Liste (#144), indépendamment de
  // la case de la Liste elle-même — cf. partialActivitiesFor().
  const toggleActivity = (liste, activity, on) => {
    // On retire toutes les graphies du libellé (cf. isActivityHidden) : Dièse
    // peut en avoir changé la casse depuis qu'il a été masqué.
    const hidden = new Set(
      (state.prefs.hiddenActivities[liste] || []).filter(
        (h) => !isActivityHidden([h], activity),
      ),
    )
    if (!on) hidden.add(activity)
    const next = { ...state.prefs.hiddenActivities }
    if (hidden.size) next[liste] = [...hidden]
    else delete next[liste]
    state.prefs.hiddenActivities = next
    savePrefs()
  }

  // Case d'une liste (checkbox + pastille couleur + nom), utilisée telle
  // quelle qu'elle soit affichée à plat ou dans un sous-menu de genre.
  const listeOption = (l) => {
    const cb = el("input", {
      type: "checkbox",
      onchange: toggleListe,
    })
    checkboxes.set(l, cb)
    return el(
      "label",
      { class: "liste-option" },
      cb,
      " ",
      el("span", { class: `liste-swatch ${listeColorClass(l)}` }),
      " ",
      l,
    )
  }

  // Sous-menu dépliable « Détail par service » (#144) : uniquement quand la
  // Liste a au moins deux services de répétition dont le libellé distingue
  // un pupitre (sinon rien à choisir). Replié par défaut, même logique que
  // les sous-menus de genre ci-dessous.
  const listeDetail = (l) => {
    const activities = partialActivitiesFor(l)
    if (activities.length < 2) return null
    const subList = el(
      "div",
      {
        class: "activite-sous-listes activite-sous-listes-niveau2",
        hidden: "",
      },
      el(
        "p",
        { class: "prefs-note sous-liste-note" },
        "Décoche les services qui ne concernent pas ton pupitre :",
      ),
      ...activities.map((a) => {
        const cb = el("input", {
          type: "checkbox",
          onchange: (ev) => toggleActivity(l, a, ev.target.checked),
        })
        cb.checked = !isActivityHidden(state.prefs.hiddenActivities[l], a)
        return el(
          "label",
          { class: "liste-option sous-liste-option" },
          cb,
          " ",
          a,
        )
      }),
    )
    return el(
      "div",
      { class: "liste-detail" },
      foldHead("Détail par service", subList),
      subList,
    )
  }

  // Ligne d'une liste dans le filtre : sa case, suivie (si pertinent) du
  // sous-menu « Détail par service ».
  const listeRow = (l) => {
    const detail = listeDetail(l)
    return detail
      ? el("div", { class: "liste-row" }, listeOption(l), detail)
      : listeOption(l)
  }

  // --- Regroupement par genre (#128) ---------------------------------------
  // Chaque genre est un sous-menu dépliable (▸) listant ses productions ;
  // toujours replié à l'ouverture des Réglages, même si une de ses listes
  // est déjà cochée (retour #129 : des sous-menus dépliés d'office rendaient
  // le panneau confus).
  const genreGroups = listesByGenre()
  const genreEntries = GENRE_ORDER.filter((g) => genreGroups[g]?.length)

  const listeGroups = genreEntries.map((genre) => {
    const listesDuGenre = genreGroups[genre]
    const subList = el(
      "div",
      { class: "activite-sous-listes", hidden: "" },
      ...listesDuGenre.map(listeRow),
    )
    return el(
      "div",
      { class: "activite-groupe" },
      foldHead(`${GENRE_LABELS[genre]} (${listesDuGenre.length})`, subList),
      subList,
    )
  })

  const checkAllBtn = el(
    "button",
    { type: "button", class: "link-btn", onclick: checkAll },
    "Tout cocher",
  )
  const uncheckAllBtn = el(
    "button",
    { type: "button", class: "link-btn", onclick: uncheckAll },
    "Tout décocher",
  )

  const listeRows = listes.length
    ? [
        el(
          "div",
          { class: "liste-filter-actions" },
          note,
          checkAllBtn,
          uncheckAllBtn,
        ),
        ...listeGroups,
      ]
    : [el("p", { class: "prefs-row" }, "Aucune liste dans cette saison.")]

  const setPref = (key) => (value) => {
    state.prefs[key] = value
    savePrefs()
  }

  // Une case par zone (#191) : indépendantes et additionnables, plutôt qu'un
  // seul interrupteur global GE+VD+France voisine.
  const holidayOptions = REGIONS.map((region) =>
    switchRow(
      REGION_LABEL[region],
      null,
      state.prefs.holidayRegions.includes(region),
      (on) => {
        const regions = new Set(state.prefs.holidayRegions)
        if (on) regions.add(region)
        else regions.delete(region)
        setPref("holidayRegions")([...regions])
      },
    ),
  )

  updateSummary()

  const themeLabels = { auto: "Auto", light: "Clair", dark: "Sombre" }
  const themeOptions = Object.keys(themeLabels).map((val) => {
    const input = el("input", {
      type: "radio",
      name: "theme",
      onchange: () => {
        state.prefs.theme = val
        savePrefs()
        applyTheme()
      },
    })
    input.checked = state.prefs.theme === val
    return el("label", {}, input, themeLabels[val])
  })

  // --- Notifications push --------------------------------------------------
  // Statut résolu de façon asynchrone (support du navigateur, abonnement
  // existant…) : le bouton reste caché le temps de la vérification.
  const notifStatus = el(
    "span",
    { class: "notif-status" },
    "Vérification du support de ton appareil…",
  )
  const notifDot = el("span", { class: "notif-dot" })
  const notifBtn = el(
    "button",
    { type: "button", class: "pill", hidden: "" },
    "…",
  )
  refreshNotifUI(notifStatus, notifBtn, notifDot)

  box.replaceChildren(
    prefsGroup(
      "Mes Listes",
      listeRows,
      "Décoche les productions sur lesquelles tu ne joues pas : seules les Listes cochées restent dans Mon agenda.",
    ),
    prefsGroup("Affichage", [
      switchRow(
        "Services annulés",
        "Affichés barrés",
        state.prefs.showCancelled,
        setPref("showCancelled"),
      ),
      switchRow(
        "Services sans orchestre",
        "Chef + solistes + piano, technique seule, chœur seul…",
        state.prefs.showNoOrchestra,
        setPref("showNoOrchestra"),
      ),
    ]),
    prefsGroup("Vacances scolaires et jours fériés", holidayOptions),
    prefsGroup(
      "Notifications",
      [
        el("div", { class: "prefs-row notif-row" }, notifDot, notifStatus),
        el("div", { class: "prefs-row" }, notifBtn),
      ],
      "Dès qu'un service de tes Listes change d'horaire ou de lieu, est annulé, ajouté ou supprimé, ou que son programme évolue.",
      "prefs-notifs",
    ),
    prefsGroup("Thème", [el("div", { class: "segmented" }, ...themeOptions)]),
    el(
      "p",
      { class: "prefs-foot" },
      `Réglages mémorisés sur cet appareil · ${versionLabel()}`,
    ),
  )
}

// --- Abonnement au calendrier (ICS) ------------------------------------------

// URL du worker Cloudflare qui filtre le calendrier à la volée (abonnement
// personnalisé par listes/catégories — voir worker/). La vider masque la
// fonctionnalité (le dialogue ne propose alors que l'abonnement complet).
const PERSONAL_CALENDAR_URL =
  "https://bemol-calendrier.ivan-schneider.workers.dev/planning.ics"

// URL du calendrier ICS, calculée par rapport à la page courante : fonctionne
// aussi bien en production que dans les previews de PR (sous-dossier). `webcal:`
// fait ouvrir directement l'app d'agenda sur la plupart des appareils.
function subscribeUrls() {
  const ics = new URL("data/planning.ics", location.href).href
  return { ics, webcal: ics.replace(/^https?:/, "webcal:") }
}

// Origine du worker (sans le chemin /planning.ics), pour ses autres routes
// (/profile/:jeton, /vapid-public-key).
function workerOrigin() {
  return PERSONAL_CALENDAR_URL ? new URL(PERSONAL_CALENDAR_URL).origin : null
}

// Jeton opaque identifiant cet appareil auprès du worker, généré une seule
// fois et conservé en local. Sert de clé au profil stocké dans son KV (cf.
// worker/src/index.js) : les mêmes Réglages alimentent à la fois le lien ICS
// personnalisé ci-dessous et les notifications push (Réglages).
function profileToken() {
  let token = localStorage.getItem("bemol-profile-token")
  if (!token) {
    token = crypto.randomUUID()
    localStorage.setItem("bemol-profile-token", token)
  }
  return token
}

// Sous-ensemble des Réglages pertinent pour le worker (filtre du calendrier /
// des notifications) — le thème et l'affichage des vacances n'en font pas partie.
function prefsPayload() {
  const {
    hiddenCategories,
    hiddenCatListes,
    hiddenActivities,
    showCancelled,
    showNoOrchestra,
  } = state.prefs
  return {
    listes: selectedListes(),
    hiddenCategories,
    hiddenCatListes,
    hiddenActivities,
    showCancelled,
    showNoOrchestra,
  }
}

let syncProfileTimer = null

// Resynchronise silencieusement le profil (Réglages actuels) auprès du
// worker, en tâche de fond : une panne réseau ne doit jamais gêner l'usage de
// l'app. Débouncé pour ne pas le spammer quand on coche plusieurs cases à la
// suite ; `immediate` court-circuite le délai (ouverture d'un dialogue, où le
// lien/l'état affiché dépend de ce profil).
function syncProfile(body = { prefs: prefsPayload() }, immediate = false) {
  if (!workerOrigin()) return
  // Le dernier profil complet envoyé (syncProfileAtLaunch) ne vaut plus : si
  // cet envoi-ci se perd, le prochain lancement doit le refaire, même quand les
  // Réglages sont revenus à leur état d'alors.
  localStorage.removeItem("bemol-profile-sync")
  const send = () => putProfile(JSON.stringify(body))
  clearTimeout(syncProfileTimer)
  if (immediate) send()
  else syncProfileTimer = setTimeout(send, 800)
}

// PUT du profil au worker ; résout à true s'il l'a accepté, jamais d'erreur.
function putProfile(json) {
  return fetch(`${workerOrigin()}/profile/${profileToken()}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: json,
  }).then(
    (res) => res.ok,
    () => false,
  )
}

// Au lancement, renvoie au worker le profil complet de cet appareil
// (Réglages et abonnement push actuel) s'il a changé depuis le dernier envoi
// réussi, et sinon une fois par mois pour reposer son TTL (cf. touchProfile
// du worker). Sans ça, un PUT d'activation perdu (réseau) n'était jamais
// renvoyé, et un profil expiré ne retrouvait jamais son abonnement push.
async function syncProfileAtLaunch() {
  if (!workerOrigin() || !localStorage.getItem("bemol-profile-token")) return
  const body = { prefs: prefsPayload() }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    const sub = await reg?.pushManager?.getSubscription()
    if (sub) body.subscription = sub.toJSON()
  } catch {
    // pas de service worker ou de push : on envoie les seuls Réglages
  }
  const json = JSON.stringify(body)
  let last = null
  try {
    last = JSON.parse(localStorage.getItem("bemol-profile-sync"))
  } catch {}
  if (last?.json === json && Date.now() - last.at < 30 * 24 * 3600 * 1000)
    return
  if (await putProfile(json))
    localStorage.setItem(
      "bemol-profile-sync",
      JSON.stringify({ at: Date.now(), json }),
    )
}

// URL d'abonnement personnalisée qui suit les Réglages actuels dans la durée
// (jeton résolu côté worker à chaque récupération du calendrier par l'agenda,
// cf. worker/src/index.js), ou null si aucun filtre n'est actif ou si le
// worker n'est pas déployé.
function personalSubscribeUrls() {
  if (!PERSONAL_CALENDAR_URL) return null
  const p = state.prefs
  const hasFilter =
    selectedListes().length ||
    p.hiddenCategories.length ||
    Object.keys(p.hiddenCatListes).length ||
    Object.keys(p.hiddenActivities).length ||
    !p.showCancelled ||
    !p.showNoOrchestra
  if (!hasFilter) return null
  const ics = `${PERSONAL_CALENDAR_URL}?profile=${profileToken()}`
  return { ics, webcal: ics.replace(/^https?:/, "webcal:") }
}

// --- Notifications push -------------------------------------------------

// Clé VAPID publique (base64url) → tableau d'octets attendu par
// PushManager.subscribe(). Conversion standard, cf. documentation Web Push.
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const raw = atob(base64)
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

// Sur certaines versions de Safari/iPadOS, la Promise renvoyée par
// Notification.requestPermission() ne se résout jamais (bug WebKit connu) :
// le bouton « Activer » reste alors désactivé indéfiniment. L'API accepte
// aussi, historiquement, un callback — plus fiable dans ce cas précis — donc
// on branche les deux et on garde le premier qui répond.
function requestNotificationPermission() {
  return new Promise((resolve, reject) => {
    const result = Notification.requestPermission(resolve)
    if (result) result.then(resolve, reject)
  })
}

const NOTIF_TIMEOUT_MS = 20000

// Filet de sécurité générique : si une Promise ne se règle jamais (le même
// bug WebKit peut aussi affecter serviceWorker.ready ou pushManager.subscribe),
// on redonne la main au bouton plutôt que de le laisser gelé sans recours.
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), ms),
    ),
  ])
}

// Résout (de façon asynchrone) le statut des notifications sur cet appareil
// et met à jour le bouton en place, sans reconstruire le panneau des Réglages.
// `message` (échec d'une activation) remplace le statut, qui l'effacerait.
async function refreshNotifUI(statusEl, btn, dot, message) {
  // Sur iOS/iPadOS, PushManager n'existe pas du tout hors mode standalone :
  // ce test doit donc passer avant le test générique ci-dessous, sans quoi
  // les utilisateurs iPhone/iPad non installés voient le message générique
  // au lieu du message actionnable (« installe d'abord Bémol… »).
  if (isIOS() && !isStandalone()) {
    statusEl.textContent =
      "Sur iPhone/iPad, installe d'abord Bémol sur l'écran d'accueil (menu ⋯ › " +
      "Installer l'app) : les notifications n'y sont possibles qu'une fois l'app installée."
    btn.hidden = true
    dot.classList.remove("is-on")
    return
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    statusEl.textContent = "Notifications non disponibles sur ce navigateur."
    btn.hidden = true
    dot.classList.remove("is-on")
    return
  }
  if (!workerOrigin()) {
    statusEl.textContent = "Notifications indisponibles pour le moment."
    btn.hidden = true
    dot.classList.remove("is-on")
    return
  }

  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  btn.hidden = false
  btn.disabled = false
  dot.classList.toggle("is-on", !!sub)
  btn.classList.toggle("notif-btn-on", !!sub)
  if (sub) {
    statusEl.textContent = "Activées sur cet appareil"
    btn.textContent = "Désactiver les notifications"
    btn.onclick = () => disableNotifications(statusEl, btn, dot)
  } else if (window.Notification?.permission === "denied") {
    // Le navigateur ne redemande plus : le bouton n'y pourrait rien.
    statusEl.textContent =
      "Bloquées par le navigateur : autorise les notifications pour ce site " +
      "dans ses réglages, puis reviens ici."
    btn.hidden = true
  } else {
    statusEl.textContent = "Désactivées sur cet appareil"
    btn.textContent = "Activer les notifications"
    btn.onclick = () => enableNotifications(statusEl, btn, dot)
  }
  if (message) statusEl.textContent = message
}

async function enableNotifications(statusEl, btn, dot) {
  btn.disabled = true
  let message
  try {
    const permission = await withTimeout(
      requestNotificationPermission(),
      NOTIF_TIMEOUT_MS,
    )
    // Refus définitif : refreshNotifUI() l'explique. Ici, la demande a
    // seulement été écartée, elle pourra être refaite.
    if (permission !== "granted") {
      if (permission !== "denied")
        message =
          "Autorisation non accordée : réessaie en acceptant la demande."
      return
    }
    const keyRes = await fetch(`${workerOrigin()}/vapid-public-key`)
    if (!keyRes.ok) throw new Error("clé VAPID indisponible")
    const { publicKey } = await keyRes.json()
    const reg = await withTimeout(
      navigator.serviceWorker.ready,
      NOTIF_TIMEOUT_MS,
    )
    const sub = await withTimeout(
      reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }),
      NOTIF_TIMEOUT_MS,
    )
    syncProfile({ prefs: prefsPayload(), subscription: sub.toJSON() }, true)
  } catch {
    message = "Échec de l'activation des notifications. Réessaie plus tard."
  } finally {
    refreshNotifUI(statusEl, btn, dot, message)
  }
}

async function disableNotifications(statusEl, btn, dot) {
  btn.disabled = true
  try {
    const reg = await withTimeout(
      navigator.serviceWorker.ready,
      NOTIF_TIMEOUT_MS,
    )
    const sub = await reg.pushManager.getSubscription()
    if (sub) await withTimeout(sub.unsubscribe(), NOTIF_TIMEOUT_MS)
    syncProfile({ subscription: null }, true)
  } catch {
    // best effort : l'abonnement navigateur est de toute façon déjà annulé
    // ci-dessus si la panne vient seulement de la synchronisation au worker.
  } finally {
    refreshNotifUI(statusEl, btn, dot)
  }
}

function renderSubscribe() {
  // Garantit que le profil existe côté worker dès que ce dialogue (qui en
  // dépend) s'ouvre, sans attendre un premier changement de Réglages.
  syncProfile(undefined, true)

  const box = document.getElementById("subscribe-content")
  const { ics, webcal } = subscribeUrls()
  const personal = personalSubscribeUrls()

  // Abonnement personnalisé : reflète les Réglages actuels, si le worker de
  // filtrage est déployé. Sinon (ou sans filtre actif), section absente.
  const personalSection = personal
    ? [
        el("h3", { class: "subscribe-h" }, "Mon planning (selon mes Réglages)"),
        el(
          "p",
          { class: "subscribe-intro" },
          "Reprend les filtres actifs dans les Réglages (listes cochées, " +
            "catégories masquées" +
            (state.prefs.showCancelled ? "" : ", sans les annulés") +
            (state.prefs.showNoOrchestra
              ? ""
              : ", sans les services sans orchestre") +
            "). Suit tes Réglages dans la durée : pas besoin de te réabonner " +
            "si tu les changes plus tard.",
        ),
        el(
          "a",
          { class: "subscribe-add", href: personal.webcal },
          "📅 Ajouter mon planning à mon agenda",
        ),
        el(
          "p",
          { class: "subscribe-or" },
          "…ou copie ce lien pour l'ajouter à la main :",
        ),
        copyLinkRow(personal.ics),
        el("h3", { class: "subscribe-h" }, "Calendrier complet"),
      ]
    : PERSONAL_CALENDAR_URL
      ? [
          el(
            "p",
            { class: "subscribe-intro" },
            "Astuce : coche tes listes ou masque des catégories dans " +
              "l'onglet Réglages, et ce dialogue te proposera aussi un abonnement " +
              "personnalisé ne contenant que ça.",
          ),
        ]
      : []

  box.replaceChildren(
    ...personalSection,
    el(
      "p",
      { class: "subscribe-intro" },
      "Ajoute le planning de l'OSR à ton agenda habituel (iPhone, Google Agenda, " +
        "Outlook…). Il se met à jour tout seul et reprend toutes les infos de la " +
        "Grille (chef, solistes, œuvres, instrumentation, effectif), avec un lien " +
        "vers le lieu sur Google Maps, le portail partitions et la série complète " +
        "de chaque programme.",
    ),
    el(
      "a",
      { class: "subscribe-add", href: webcal },
      "📅 Ajouter à mon agenda",
    ),
    el(
      "p",
      { class: "subscribe-or" },
      "…ou copie ce lien pour l'ajouter à la main :",
    ),
    copyLinkRow(ics),
    el(
      "details",
      { class: "subscribe-help" },
      el("summary", {}, "Comment faire selon l'appareil ?"),
      el(
        "ul",
        {},
        el(
          "li",
          {},
          el("b", {}, "iPhone / iPad : "),
          "touche « Ajouter à mon agenda », puis confirme l'abonnement dans l'app Calendrier.",
        ),
        el(
          "li",
          {},
          el("b", {}, "Mac : "),
          "« Ajouter à mon agenda » ouvre l'app Calendrier ; valide l'abonnement.",
        ),
        el(
          "li",
          {},
          el("b", {}, "Google Agenda : "),
          "sur ordinateur, « Autres agendas » → « À partir d'une URL », puis colle le lien copié.",
        ),
        el(
          "li",
          {},
          el("b", {}, "Outlook : "),
          "« Ajouter un calendrier » → « S'abonner à partir du Web », puis colle le lien.",
        ),
      ),
    ),
    el(
      "p",
      { class: "subscribe-note" },
      (personal
        ? "« Mon planning » reste lié à cet appareil : si tu vides les données du " +
          "site ou changes de navigateur, réabonne-toi (onglet Réglages, puis ce " +
          "dialogue te redonnera un lien). "
        : "Le calendrier complet contient tous les services de la saison (les filtres et " +
          "catégories masquées de l'app ne s'y appliquent pas). ") +
        "Une fois abonné·e, c'est ton app d'agenda (pas Bémol) qui décide quand " +
        "elle revérifie les mises à jour — ça peut prendre plusieurs heures, " +
        "parfois plus selon l'appareil, et Bémol ne peut pas l'accélérer. Pour " +
        "être averti·e sans délai d'un changement (horaire, lieu, annulation…), " +
        "active plutôt les notifications, dans l'onglet Réglages.",
    ),
  )
}

// --- Formulaire de retour (issue #125) --------------------------------------
// Point d'entrée : bouton de l'en-tête (💬), à côté des préférences et de
// l'abonnement au calendrier — un lien en pied de page passait inaperçu, il
// fallait défiler toute la grille de la saison pour l'atteindre (#133). Passe
// par le worker Cloudflare (POST /feedback, cf. worker/src/index.js) : masqué
// si le worker n'est pas déployé, comme les autres fonctionnalités qui en
// dépendent (abonnement personnalisé, notifications).

function renderFeedback() {
  const box = document.getElementById("feedback-content")

  const messageInput = el("textarea", {
    id: "feedback-message-input",
    class: "feedback-message",
    rows: "5",
    placeholder: "Un bug, une donnée manquante, une idée…",
  })
  const nameInput = el("input", {
    id: "feedback-name-input",
    type: "text",
    class: "feedback-name",
    maxlength: "200",
  })
  // Piège à robots : champ invisible pour un humain (masqué en CSS), qu'un
  // robot de formulaire remplit pourtant souvent automatiquement. On ne le
  // rend pas display:none pour ne pas se faire repérer trop facilement.
  const honeypot = el("input", {
    type: "text",
    name: "url",
    class: "feedback-honeypot",
    tabindex: "-1",
    autocomplete: "off",
    "aria-hidden": "true",
  })
  const status = el("p", { class: "feedback-status" })
  const submitBtn = el(
    "button",
    { type: "submit", class: "subscribe-add" },
    "Envoyer",
  )

  const form = el(
    "form",
    {
      class: "feedback-form",
      onsubmit: async (ev) => {
        ev.preventDefault()
        const message = messageInput.value.trim()
        if (!message) {
          status.textContent = "Écris d'abord un message."
          status.className = "feedback-status feedback-error"
          return
        }
        submitBtn.disabled = true
        status.textContent = "Envoi…"
        status.className = "feedback-status"
        try {
          const res = await fetch(`${workerOrigin()}/feedback`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              message,
              name: nameInput.value.trim(),
              url: honeypot.value,
            }),
          })
          if (res.status === 429) {
            status.textContent =
              "Un message a déjà été envoyé récemment depuis cet appareil : réessaie dans une minute."
            status.className = "feedback-status feedback-error"
            submitBtn.disabled = false
            return
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          form.replaceChildren(
            el(
              "p",
              { class: "feedback-status feedback-ok" },
              "Merci, ton message est envoyé !",
            ),
          )
        } catch {
          status.textContent = "Échec de l'envoi. Réessaie plus tard."
          status.className = "feedback-status feedback-error"
          submitBtn.disabled = false
        }
      },
    },
    el(
      "div",
      { class: "feedback-field" },
      el(
        "label",
        { class: "prefs-label", for: "feedback-message-input" },
        "Ton message :",
      ),
      messageInput,
    ),
    el(
      "div",
      { class: "feedback-field" },
      el(
        "label",
        { class: "prefs-label", for: "feedback-name-input" },
        "Ton nom / ton pupitre (facultatif) :",
      ),
      nameInput,
    ),
    honeypot,
    status,
    submitBtn,
  )

  box.replaceChildren(
    el(
      "p",
      { class: "subscribe-intro" },
      "Un bug, une donnée manquante, une suggestion… Aucun compte n'est " +
        "nécessaire, et rien n'est collecté au-delà de ce que tu écris ici.",
    ),
    form,
  )
}

// --- Installation de l'application (PWA) -----------------------------------

// Invite d'installation native mémorisée (Chrome / Android) pour la déclencher
// au bon moment. iOS ne la fournit pas : on affiche alors une aide manuelle.
let deferredInstallPrompt = null

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  )
}

function isIOS() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    // iPad récent se présente comme un Mac tactile
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  )
}

function renderInstall() {
  const box = document.getElementById("install-content")
  const steps = isIOS()
    ? [
        el("li", {}, "Ouvre Bémol dans ", el("b", {}, "Safari"), "."),
        el(
          "li",
          {},
          "Touche le bouton ",
          el("b", {}, "Partager"),
          " (le carré avec une flèche vers le haut).",
        ),
        el(
          "li",
          {},
          "Choisis ",
          el("b", {}, "« Sur l'écran d'accueil »"),
          ", puis ",
          el("b", {}, "« Ajouter »"),
          ".",
        ),
      ]
    : [
        el("li", {}, "Ouvre Bémol dans ", el("b", {}, "Chrome"), "."),
        el("li", {}, "Touche le menu ", el("b", {}, "⋮"), " en haut à droite."),
        el(
          "li",
          {},
          "Choisis ",
          el("b", {}, "« Installer l'application »"),
          " (ou « Ajouter à l'écran d'accueil »).",
        ),
      ]

  const children = [
    el(
      "p",
      { class: "install-intro" },
      "Ajoute Bémol à ton écran d'accueil pour l'ouvrir comme une vraie " +
        "application : en plein écran, d'un seul geste, et consultable même " +
        "sans connexion.",
    ),
  ]

  // Bouton d'installation natif quand le navigateur le propose (Android / Chrome).
  if (deferredInstallPrompt) {
    children.push(
      el(
        "button",
        {
          type: "button",
          class: "install-now",
          onclick: async () => {
            const prompt = deferredInstallPrompt
            deferredInstallPrompt = null
            document.getElementById("install-dialog").close()
            prompt.prompt()
          },
        },
        "📲 Installer maintenant",
      ),
      el("p", { class: "install-or" }, "…ou à la main :"),
    )
  }

  children.push(
    el("ol", { class: "install-steps" }, ...steps),
    el(
      "p",
      { class: "install-note" },
      "Une fois installée, l'application se met à jour toute seule quand tu " +
        "l'ouvres avec une connexion.",
    ),
  )

  box.replaceChildren(...children)
}

// --- Navigation / rendu global -------------------------------------------------

// Onglets rouverts au lancement suivant. Les vues papier sont des écrans
// d'impression, et les Réglages un détour : on rouvre plutôt l'onglet où l'on
// consultait le planning.
const PERSISTED_VIEWS = ["grille", "document", "modifs"]

function setView(view) {
  if (state.searchOpen) setSearch(false)
  state.view = view
  state.modifsFilter = null
  if (PERSISTED_VIEWS.includes(view)) localStorage.setItem("bemol-view", view)
  document.body.dataset.view = view
  if (view === "modifs") document.getElementById("modifs-badge").hidden = true
  for (const btn of document.querySelectorAll("#view-nav button[data-view]"))
    btn.classList.toggle("active", btn.dataset.view === view)
  render()
  updatePeriodLabel()
  // Repositionne sur la semaine en cours à chaque ouverture d'onglet (pas
  // seulement au premier chargement de l'app) — demande #186 : sans ça, il
  // fallait redéfiler manuellement après être passé par un autre onglet
  // (ex. Modifications).
  if (view === "papier" || view === "listes") window.scrollTo({ top: 0 })
  else if (view === "grille" || view === "document") scrollToToday()
  // Les modifications les plus récentes sont tout en haut de la liste (#213).
  else window.scrollTo({ top: 0 })
}

const VIEW_LABELS = {
  grille: "Agenda personnalisé",
  modifs: "Modifications",
  document: "Bible",
  papier: "Calendrier papier",
  listes: "Détail des Listes",
  salles: "Salles Marie Laggé",
  reglages: "Réglages",
}

function render() {
  renderContent()
}

// Date et heure de génération du PDF, avec rappel que le document n'est
// qu'un instantané (contrairement à l'app en ligne, cf. § Pipeline de
// données de CLAUDE.md) — n'apparaît que sur la vue Bible (retour #114) :
// c'est ce document, pensé pour être imprimé et conservé, qui a besoin de
// ce rappel ; les autres vues s'impriment plutôt pour un usage immédiat.
function printGenerationNotice() {
  const now = new Date()
  const stamp = `${fmtDay(now, true, true)} à ${fmtClock(now)}`
  return el(
    "p",
    { class: "print-disclaimer" },
    `Document généré le ${stamp}. Les informations sont susceptibles d'être modifiées : ` +
      "vérifie régulièrement la version en ligne de Bémol.",
  )
}

// Rendu du contenu affiché (vue courante), sans toucher au panneau des
// réglages : appelé quand on coche/décoche une liste pour ne pas reconstruire
// les cases (et donc ne pas faire remonter la liste).
function renderContent() {
  const main = document.getElementById("main")
  main.replaceChildren()
  // Titre affiché uniquement à l'impression (l'en-tête de navigation est masqué)
  main.append(
    el(
      "div",
      { class: "print-title" },
      el("h1", {}, `♭ Bémol — Planning OSR`),
      el(
        "p",
        {},
        `${seasonLabel(state.season)} · vue ${VIEW_LABELS[state.view] || ""}`,
      ),
      ...(state.view === "document" ? [printGenerationNotice()] : []),
    ),
  )
  if (state.searchOpen) renderSearchView(main)
  else if (state.view === "grille") renderGrille(main)
  else if (state.view === "document") renderDocument(main)
  else if (state.view === "papier") renderPaper(main)
  else if (state.view === "listes") renderListes(main)
  else if (state.view === "salles") renderSalles(main)
  else if (state.view === "reglages") renderReglages(main)
  else renderModifs(main)
}

// Aligne la semaine courante juste sous le bandeau sticky (en-tête + sous-menu)
// plutôt que de la centrer dans l'écran : un `block: "center"` peut, sur une
// semaine chargée (plus haute que l'écran, cf. téléphone), centrer une case du
// bas de la grille et laisser l'en-tête de la semaine — qui porte la date du
// jour — caché plus haut, hors champ. Retour #186 sur la PR #187 : le service
// du jour était bien visible, mais sans certitude sur la date exacte.
function scrollToToday() {
  const target = document.getElementById("current-week")
  if (!target) return
  const toolbar = document.querySelector(".view-toolbar")
  const headerH =
    parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue("--header-h"),
    ) || 0
  const stickyH =
    headerH + (toolbar ? toolbar.getBoundingClientRect().height : 0)
  const top = target.getBoundingClientRect().top + window.scrollY - stickyH - 8
  window.scrollTo({ top, behavior: "smooth" })
}

// Page des Réglages (onglet du bas) : listes suivies, affichage,
// notifications, thème.
function renderReglages(main) {
  // Garantit que le profil existe côté worker dès l'ouverture des Réglages
  // (dont dépendent le lien ICS personnel et les notifications push), sans
  // le resynchroniser à chaque rendu (changement de vue, etc.).
  syncProfile(undefined, true)
  const box = el("div", { id: "prefs-content", class: "prefs-page" })
  main.append(el("h2", { class: "page-title" }, "Réglages"), box)
  renderPrefs(box)
}

// Ouvre l'abonnement au calendrier, accessible depuis le sous-menu de la vue
// Agenda personnalisé (#131, #132).
function openSubscribeDialog() {
  renderSubscribe()
  document.getElementById("subscribe-dialog").showModal()
}

// Popup « Aujourd'hui » (#131), ouverte depuis le sous-menu de la vue
// courante (#132) : détaille la journée en cours, sans avoir à faire défiler
// la vue. Dans l'onglet Bible, tous les services du jour (document de
// référence, indépendant des filtres — cf. renderDocument) ; dans l'onglet
// Agenda personnalisé, uniquement ceux qui passent les Réglages courants
// (mêmes filtres que la vue elle-même). Le bouton ramène aussi la vue sur la
// semaine en cours (#205), même après avoir défilé loin dans la saison : la
// vue se repositionne derrière la popup, visible dès sa fermeture.
function showTodayDialog() {
  scrollToToday()
  const todayKey = localKey(new Date())
  const global = state.view === "document"
  const events = (global ? allSeasonEvents() : visibleEvents())
    .filter((e) => e.start.slice(0, 10) === todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))

  const children = [closeBtnTop(), el("h2", {}, fmtDay(new Date(), true, true))]
  if (!events.length) {
    children.push(
      el(
        "p",
        { class: "empty-msg" },
        global
          ? "Aucun service aujourd'hui."
          : "Aucun service aujourd'hui dans tes Listes.",
      ),
      ...(global
        ? []
        : [
            el(
              "button",
              {
                type: "button",
                class: "pill",
                onclick: () => {
                  document.getElementById("today-dialog").close()
                  setView("reglages")
                },
              },
              "Choisir mes Listes",
            ),
          ]),
    )
  } else {
    children.push(
      el("div", { class: "today-events" }, ...events.map((e) => eventChip(e))),
    )
  }

  document.getElementById("today-content").replaceChildren(...children)
  document.getElementById("today-dialog").showModal()
}

// Feuilles qui montent du bas (menu « ⋯ », fiche d'un service) : on les
// referme en les tirant vers le bas, comme le promet leur poignée. Le geste
// ne démarre que si la feuille est déjà tout en haut de son contenu : sinon,
// tirer vers le bas fait simplement remonter ce contenu.
const SHEET_DISMISS_PX = 80

function enableSheetSwipe(dlg) {
  let startY = null
  let dy = 0
  const reset = () => {
    dlg.style.transition = ""
    dlg.style.transform = ""
  }
  dlg.addEventListener(
    "touchstart",
    (ev) => {
      startY = dlg.scrollTop <= 0 ? ev.touches[0].clientY : null
      dy = 0
    },
    { passive: true },
  )
  dlg.addEventListener(
    "touchmove",
    (ev) => {
      if (startY === null) return
      dy = ev.touches[0].clientY - startY
      // Geste vers le haut : c'est un défilement ordinaire, on s'efface.
      if (dy < 0 && !dlg.style.transform) {
        startY = null
        return
      }
      ev.preventDefault()
      dlg.style.transition = "none"
      dlg.style.transform = `translateY(${Math.max(dy, 0)}px)`
    },
    { passive: false },
  )
  dlg.addEventListener("touchend", () => {
    if (startY === null) return
    startY = null
    dlg.style.transition = "transform 0.2s"
    if (dy < SHEET_DISMISS_PX) {
      dlg.style.transform = ""
      return
    }
    dlg.style.transform = "translateY(100%)"
    setTimeout(() => {
      dlg.close()
      reset()
    }, 200)
  })
  dlg.addEventListener("close", reset)
}

// Hauteur réelle de l'en-tête (variable selon l'écran et les zones de
// sécurité iOS), posée en variable CSS --header-h : le bandeau sticky des
// sous-menus (cf. viewToolbar) s'appuie dessus pour se coller juste en
// dessous de l'en-tête, jamais dessous ni par-dessus (retour #132).
// ResizeObserver plutôt qu'un calcul ponctuel : le bouton d'avis (masqué
// tant que le worker n'est pas prêt, cf. plus bas) ou le badge Modifs
// peuvent changer la hauteur de l'en-tête après ce premier calcul.
function observeHeaderHeight() {
  const header = document.querySelector("header")
  const setHeaderHeight = () =>
    document.documentElement.style.setProperty(
      "--header-h",
      `${header.offsetHeight}px`,
    )
  new ResizeObserver(setHeaderHeight).observe(header)
  setHeaderHeight()
}

async function init() {
  try {
    await loadData()
  } catch (err) {
    document.getElementById("loading").textContent =
      "Impossible de charger les données du planning. Réessaie plus tard."
    console.error(err)
    return
  }
  lastDataLoad = Date.now()
  initialized = true

  checkDataFreshness()
  observeHeaderHeight()
  hydrateIcons()

  // Sur une preview, un badge dans l'en-tête : sur Android, l'app installée
  // ouvre aussi les liens de preview (même préfixe d'adresse), sans rien qui
  // les distingue de l'app de production.
  if (PREVIEW_SLUG)
    document
      .querySelector("header h1")
      .append(
        el(
          "span",
          { class: "preview-badge", title: `Preview « ${PREVIEW_SLUG} »` },
          "Preview",
        ),
      )
  for (const btn of document.querySelectorAll("#view-nav button[data-view]"))
    btn.addEventListener("click", () => setView(btn.dataset.view))

  document
    .getElementById("search-btn")
    .addEventListener("click", () => setSearch(true))
  document
    .getElementById("search-cancel")
    .addEventListener("click", () => setView(state.view))
  const searchInput = document.getElementById("search-input")
  searchInput.addEventListener("input", () =>
    renderSearchResults(
      document.querySelector("#main .search-results"),
      searchInput.value,
    ),
  )
  // « Rechercher » du clavier : on le referme pour voir les résultats.
  document.getElementById("search-row").addEventListener("submit", (ev) => {
    ev.preventDefault()
    searchInput.blur()
  })

  // À l'ouverture, le focus va au dialogue lui-même (tabindex="-1" dans
  // index.html) plutôt qu'à son premier bouton : sinon le navigateur entoure
  // la croix de fermeture d'un anneau bleu, comme si on l'avait visée.
  for (const dlg of document.querySelectorAll("dialog")) {
    const showModal = dlg.showModal.bind(dlg)
    dlg.showModal = () => {
      showModal()
      dlg.focus()
    }
  }

  for (const dlg of document.querySelectorAll("dialog.sheet"))
    enableSheetSwipe(dlg)

  // Clic en dehors du contenu (sur le fond) : ferme le dialogue, sans avoir
  // à viser la croix ou le bouton Fermer. Le fond renvoie le clic au dialogue
  // lui-même ; Entrée dans un champ (« Donner un avis ») simule au contraire
  // un clic en (0, 0) sur le bouton d'envoi, qui ne doit rien fermer.
  for (const dlg of document.querySelectorAll("dialog"))
    dlg.addEventListener("click", (e) => {
      if (e.target !== dlg) return
      const r = dlg.getBoundingClientRect()
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dlg.close()
    })

  // Masqué (attribut `hidden` posé dans le HTML) tant que le worker n'est
  // pas déployé : le formulaire n'a pas d'autre destination que lui.
  if (workerOrigin()) {
    const feedbackBtn = document.getElementById("feedback-btn")
    feedbackBtn.hidden = false
    feedbackBtn.addEventListener("click", () => {
      renderFeedback()
      document.getElementById("feedback-dialog").showModal()
    })
  }

  // Vue par Liste : le lien partageable (#liste-04) rouvre le dialogue.
  // En quittant le dialogue (Fermer/Echap), on nettoie le hash sans laisser
  // d'entrée d'historique, pour pouvoir rouvrir le même lien plus tard.
  document.getElementById("liste-dialog").addEventListener("close", () => {
    if (location.hash)
      history.replaceState(null, "", location.pathname + location.search)
  })
  window.addEventListener("hashchange", syncListeFromHash)

  // Badge « modifs » : nombre de changements depuis la dernière visite (rien
  // à la toute première : tout le journal serait « nouveau »).
  const lastVisit = localStorage.getItem("bemol-last-visit")
  const count = lastVisit
    ? state.changes
        .filter((c) => c.at > lastVisit)
        .reduce((n, c) => n + countChanges(c), 0)
    : 0
  const badge = document.getElementById("modifs-badge")
  badge.textContent = count
  badge.hidden = !count
  localStorage.setItem("bemol-last-visit", new Date().toISOString())

  showUpdateInfo()

  // Vue du dernier lancement (une valeur inconnue, comme « agenda », ancien nom
  // de « grille », ramène à l'agenda).
  const storedView = localStorage.getItem("bemol-view")
  setView(PERSISTED_VIEWS.includes(storedView) ? storedView : "grille")
  syncListeFromHash()
  syncProfileAtLaunch()
}

// `refreshing` pendant ce premier chargement : un retour au premier plan avant
// son terme relançait sinon init() en parallèle, et la seconde remettait à zéro
// le badge « Modifs » (sa « dernière visite » datait de l'instant d'avant).
refreshing = true
const appStarted = init().finally(() => (refreshing = false))

// Voir la définition de refreshData() : on force un rechargement des données
// dès que l'app repasse au premier plan (écran rallumé, retour depuis une
// autre appli…), plutôt que de dépendre d'une réouverture complète.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return
  refreshData()
  checkAppUpdate()
})

// Installation « écran d'accueil » : on intercepte l'invite native (Android /
// Chrome) pour la déclencher depuis notre propre bouton, plus lisible.
window.addEventListener("beforeinstallprompt", (ev) => {
  ev.preventDefault()
  deferredInstallPrompt = ev
})

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null
})

// Service worker : rend l'app installable et consultable hors-ligne.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    // Première visite : une fois les données arrivées, on lui envoie les
    // adresses de ce que la page a chargé sans lui (cf. « cache-urls » dans
    // sw.js), pour qu'un premier lancement hors-ligne ne soit pas blanc.
    const firstVisit = !navigator.serviceWorker.controller
    navigator.serviceWorker.register("sw.js").catch((err) => {
      console.warn("Service worker non enregistré :", err)
    })
    if (firstVisit)
      Promise.all([navigator.serviceWorker.ready, appStarted]).then(([reg]) =>
        reg.active.postMessage({
          type: "cache-urls",
          urls: performance.getEntriesByType("resource").map((r) => r.name),
        }),
      )
  })
}
