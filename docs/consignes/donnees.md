# Données, worker et calendrier abonné

À lire en entier avant de toucher à `scripts/`, `worker/`, `venues.json` ou aux
données, et avant de répondre à une question sur un lien Dièse, les notifications,
le calendrier abonné ou la fraîcheur des données. Les règles à ne jamais enfreindre
sont aussi en tête de `CLAUDE.md`.

- `scripts/update-data.mjs` (Node ≥ 20, zéro dépendance) télécharge l'export
  ICS (URL dans le secret Actions `ICS_URL` — **jamais en clair dans le code**,
  elle contient un jeton d'accès), le convertit en `data/planning.json` et
  journalise les différences dans `data/changes.json`.
- Le workflow `.github/workflows/update-data.yml` l'exécute toutes les 2 h (en
  théorie, cf. ci-dessous) et publie le résultat **directement sur la branche `gh-pages`** (jamais de push
  sur `main`). Les données vivantes n'existent que sur `gh-pages` ; les copies
  de `data/` et `productions.json` présentes sur `main` ne sont que des
  **instantanés** pour le dev local et le smoke test (les workflows de deploy
  et de preview servent toujours les données de `gh-pages`).
  - **Conséquence, à ne pas oublier en relecture de PR.** Une preview sert donc
    les fichiers **déjà générés** de `gh-pages` (`planning.json`,
    `planning.ics`, `productions.json`) : elle **ne réexécute pas** les scripts
    du pipeline. Un changement apporté à `update-data.mjs`, `build-ics.mjs` ou
    `update-memo.mjs` **ne se voit donc pas dans la preview** — son effet
    n'apparaît qu'**après le merge**, au prochain passage du cron. En
    particulier, une évolution de l'`.ics` (nouvelle `LOCATION`, `GEO`…) ne peut
    **pas** être validée depuis une preview ni via un abonnement à la preview ;
    seul se teste en preview le code de l'app qui lit, côté client, des fichiers
    servis tels quels de la branche (ex. `venues.json` de #97). Le rendu du
    calendrier abonné, lui, ne se vérifie qu'une fois mergé (cf. la contrainte
    « calendriers ABONNÉS » plus bas).
- **L'export Dièse est une fenêtre glissante d'environ trois mois en arrière** :
  les services plus anciens en disparaissent chaque nuit. `update-data.mjs`
  garde donc, d'un passage à l'autre, les services passés antérieurs au premier
  de l'export (cf. `pastOutOfWindow`), sans quoi la saison perdait ses Listes
  déjà jouées dans la Bible, la recherche et l'agenda abonné.
- `scripts/update-memo.mjs` (Node ≥ 20 + `pdftotext`) régénère de la même façon
  `productions.json` (chef, solistes, œuvres, instrumentation par programme) à
  partir du « Mémo de Production » du mini-site Dièse — génération PDF côté
  serveur puis parsing. Workflow `update-memo.yml`, une fois par nuit.
  - **Lire un mémo soi-même : installer `pdftotext`, ne jamais le demander au
    frère.** `pdftotext` n'est pas préinstallé sur les runners des workflows
    Claude, mais Bash y est autorisé :
    `sudo apt-get update -qq && sudo apt-get install -y -qq poppler-utils`
    (comme `update-memo.yml`), puis `pdftotext -layout memo.pdf -`. Le mémo
    complet de la saison se récupère avec `node scripts/update-memo.mjs` (sans
    committer le `productions.json` régénéré). Dans #211, faute de
    `pdftotext`, Claude n'a lu que des fragments du PDF et a demandé au frère
    des captures de chaque mémo (« je pensais que tu avais accès au mémo ? »).
  - **Avant d'ajouter un champ du mémo, passer en revue tous ceux que le
    parseur ignore encore** : comparer les intitulés reconnus par la regex de
    `parseSection` aux champs déjà écrits dans `productions.json` (cf. sa clé
    `_lisezmoi`), et se demander lequel porte vraiment l'information
    demandée. #212 n'a repris que « Information générale » alors que les
    séries contraires, objet de la demande, sont dans « Services annuels &
    contraires », juste à côté : il a fallu une seconde issue (#219) et une
    seconde PR (#220).
  - **Une même Liste « modifiée » presque chaque jour dans « Modifs » est
    suspecte.** Les 11, 13, 14, 15, 16 et 20/11/2026, la Liste 15 y est
    apparue avec quatre œuvres « ajoutées » et quatre « retirées », alors que le mémo n'avait
    pas changé : le parseur appariait mal les compositeurs, et chaque génération
    du PDF donnait d'autres libellés (#284). Des notifications push sont parties
    pour rien, et c'est Ivan qui l'a vu, par hasard. Les journaux de
    `update-memo` affichaient pourtant chaque nuit « numérotation -layout
    incohérente ». Le repérer : une entrée `type: "memo"` dont `worksAdded` et
    `worksRemoved` ont la même taille, revenant sur la même Liste à quelques
    jours d'écart, ou ce message dans le journal du dernier run
    (`gh run view <id> --log | grep incohérente`). C'est un bug du parseur, à
    corriger, et non un vrai changement du mémo.
- `scripts/update-salles.mjs` (Node ≥ 20, zéro dépendance) régénère
  `data/salles.json`, l'occupation des salles d'Uni Mail (écran « Salles Marie
  Laggé », #264), à partir du planning des salles partagé par Dièse (URL dans le
  secret Actions `SALLES_URL` — **jamais en clair dans le code**, elle contient
  un jeton). Il tourne dans le cron du planning, après `update-data.mjs`. Son
  échec ne bloque pas le planning, qui se publie quand même : le run finit en
  échec, ce qui ouvre l'issue d'alerte si la panne dure, et l'écran reste sur la dernière version
  publiée. Seuls la salle, les horaires, le type d'activité et la Liste sont
  publiés : les remarques libres de Dièse (prénoms des musiciens qui réservent un
  studio…) n'en sortent pas.
- **Un lien Dièse collé dans un fil ne justifie pas une alerte.** Ces liens
  (`ICS_URL`, lien partagé `sp-…` de `SALLES_URL`…) n'ont pas d'authentification
  devant et, d'après Ivan, sont a priori fournis aux membres de l'orchestre : ce
  ne sont pas de vrais secrets. Le dépôt est public, en revanche, donc visible
  hors de l'orchestre, et le planning des salles porte les prénoms des musiciens
  qui réservent un studio (#264). Ne pas recopier un tel lien dans une PR, un
  commit ou un commentaire, et le retirer du message d'origine une fois le secret
  posé. Rien de plus : ni effacement de l'historique, ni régénération, ni
  reproche au musicien. Le seul point à demander à Ivan est de poser le secret,
  si la demande en a besoin.
- **Remplacer `ICS_URL` n'est pas un simple réglage.** Deux liens Dièse
  différents n'ont aucun `UID` en commun (constaté sur #270). Depuis #274,
  `update-data.mjs` les rapproche : quand plus de la moitié des UID reçus sont
  inconnus, chaque service identique à un ancien (début, fin, Liste, activité)
  en reprend l'UID, et la correspondance est gardée dans
  `data/uid-aliases.json`. « Modifs » ne montre alors que les vraies
  différences. Mais le nouveau lien peut couvrir un autre périmètre (sur #270 :
  588 événements contre 1 862, sans les services « sans orchestre », les
  trajets de tournée ni les « Résa VH ») : ce qui y manque part en retraits,
  avec une notification aux abonnés. Un run Claude dans un workflow ne peut
  lire aucun de ces liens : ne jamais écrire « il suffit de remplacer le
  secret, en une minute ». Écrire plutôt qu'Ivan doit d'abord comparer les deux
  exports (nombre d'événements, horizon, services présents d'un seul côté), et
  que la décision lui revient. De même, ne pas présenter comme établi (« le
  lien a changé, l'ancien n'affiche plus tout ») ce qui n'est qu'une hypothèse,
  surtout si le musicien compte le répéter à l'administration.
- **Changement de lien ICS : `scripts/check-lien-ics.mjs`** (cf. son
  en-tête). À chaque passage du cron du planning, il compare `ICS_URL` au lien
  affiché sur la page Dièse où Loïc le récupère (secret `DIESE_PAGE_URL`). S'ils
  diffèrent, l'issue « ⚠️ Dièse affiche un nouveau lien ICS » prévient Ivan, à
  qui revient la décision. L'adresse de cette page ne va **jamais** en clair
  dans le dépôt : elle affiche aussi le mot de passe de l'espace documents de
  l'orchestre.
- **Une alerte qui fait échouer un cron se rejoue d'abord sur des données
  réelles, et une deuxième fausse alerte remet en cause la règle.** La première
  vérification du lien (#271) déduisait un lien périmé des fiches du mémo
  absentes du planning. Son propre test listait déjà des fiches sans aucun
  service (« Communication 2627 »…). En une semaine, il a fallu en exclure trois fiches
  (#275, #277, #281), dont deux après une fausse alerte. Chaque alerte a valu un
  email inutile à Ivan, une vérification dans Dièse pour Loïc, une PR
  d'exception, et jusqu'à 19 runs en échec d'affilée. Claude a ajouté une exception à chaque fois (#278, puis #282) ;
  c'est Ivan qui a changé de méthode (#283). Avant d'ouvrir une telle alerte,
  regarder ce qu'elle aurait signalé sur l'historique disponible (`gh-pages`,
  `changes.json`), et dire dans la PR combien de fausses alertes on en attend.
  Dès la deuxième fausse alerte d'une même vérification, proposer de revoir la
  vérification elle-même, en plus de l'exception qui débloque le cron.
- **Un échec isolé du cron du planning n'alerte pas.** Dièse répond parfois mal
  pendant une minute (délai de connexion, #163 ; 404, #291), et le passage
  suivant, au plus tard 2 h après, rattrape tout. L'issue et l'email ne partent
  donc que si le dernier passage réussi date de plus de 3 h (`ALERT_AFTER_HOURS`
  dans `scripts/cron.mjs`). Un run rouge seul dans l'onglet Actions n'appelle
  aucune action. Un changement de lien ICS et un échec du mémo alertent, eux, dès
  la première fois.
- **Les crons GitHub ne sont pas tenus à l'heure.** Depuis fin août 2026, le
  cron « toutes les 2 h » de `update-data.yml` ne passe que **4 à 5 fois par
  jour** (écart moyen ~6 h, jusqu'à 8 h 30 ; cf. revue du 05/10/2026), et le
  mémo prévu à 04:47 UTC part vers 10-11 h UTC : GitHub retarde ou saute les
  `schedule` sans rien signaler. Tous ces runs sont verts — un compte « 38/38
  verts » ne dit donc rien de la fraîcheur des données. Pour juger la santé du
  pipeline, compter aussi les passages pour `update-data`
  (`gh run list -w update-data.yml --created ">=AAAA-MM-JJ" --limit 200`) :
  **12 `workflow_dispatch` par jour** (le worker, ci-dessous), plus 4 ou 5
  `schedule`, soit ~16 par jour au total (constaté du 25/10 au 01/11/2026). S'il
  y a moins de 12 `workflow_dispatch`, le worker ne lance plus les mises à jour.
  **Parade (revue #203, point 1)** : le cron du worker Cloudflare, lui
  ponctuel, lance lui-même `update-data.yml` toutes les 2 h et
  `update-memo.yml` à 04:45 UTC par l'API GitHub (`dispatchWorkflows` dans
  `worker/src/index.js`, secret `GH_DISPATCH_TOKEN`). Ces passages-là ont
  l'événement `workflow_dispatch`, pas `schedule` : les compter tous. Les
  `schedule` restent en filet de sécurité. Un jeton expiré ou révoqué se voit
  dans le workflow `Diagnostic notifications` (lancements réussis / en
  échec).
- **Données de référence saisies à la main** (`VACANCES_SCOLAIRES`,
  `RENTREES`, `WEEKENDS_REPOS` d'`app.js`, `venues.json`) : ne jamais taper une
  date ou une adresse de mémoire en citant une source qu'on n'a pas consultée.
  Dans #191, les vacances d'hiver et de printemps de la zone A étaient celles
  de la zone C, sous un commentaire « source : education.gouv.fr » ; c'est la
  capture du frère qui l'a révélé. Si la page officielle n'est pas consultable
  depuis le run, le dire dans la description de la PR (« dates à confirmer ») et
  demander au frère une capture de la source plutôt que de la présumer exacte.
- **Ne jamais éditer `data/` ni `productions.json` à la main** : ils sont
  générés (et de toute façon jamais servis depuis `main`, cf. ci-dessus). Pour
  tester en local : `node scripts/update-data.mjs export.ics` /
  `node scripts/update-memo.mjs [memo.txt]`.
- `scripts/build-ics.mjs` (appelé par `update-data.mjs`) génère
  `data/planning.ics`, le calendrier abonnable. Chaque `VEVENT` porte des
  propriétés `X-BEMOL-LISTE` / `X-BEMOL-CAT` / `X-BEMOL-ACTIVITY` : elles
  servent au **worker Cloudflare** (`worker/`, seule exception à la règle
  « site 100 % statique ») qui filtre le calendrier à la volée pour les
  abonnements personnalisés (`?listes=…&sans=…&annules=0` dans son format
  figé ; le filtrage fin par service au sein d'une liste — `hiddenActivities`,
  #144 — n'existe, comme `hiddenCatListes`, que via un profil KV, trop détaillé
  pour l'URL). Test : `node worker/test.mjs` (aussi en CI).
  L'URL du worker est la constante `PERSONAL_CALENDAR_URL` d'`app.js` (vide =
  fonctionnalité masquée). Déploiement : `deploy-worker.yml`, conditionné à la
  variable Actions `CLOUDFLARE_READY`. **Cette variable est à `true` depuis le
  05/07/2026 : le worker est déployé et en service** sur
  `bemol-calendrier.ivan-schneider.workers.dev`, et tout push sur `main`
  touchant `worker/` le redéploie. Ne pas conclure de la condition `if:` du
  workflow que la fonctionnalité dort encore — c'est un garde-fou de mise en
  route, pas l'état courant. (Vérifiable :
  `gh api repos/isc/bemol-osr/actions/variables/CLOUDFLARE_READY --jq .value`.)
- **Notifications push : « est-ce qu'elles arrivent vraiment ? » se vérifie
  avec le workflow `Diagnostic notifications` (`notif-diagnostic.yml`).** C'est
  une question récurrente (cf. #141, #142) qu'on **ne peut pas** trancher depuis
  l'app ni la CI : `sendPush()` (worker) avale les refus d'Apple/Google dans un
  `catch`, l'abonné voit « Activées » et ne reçoit rien — panne silencieuse.
  Depuis #150-153, chaque cycle d'envoi enregistre son verdict dans le KV
  (`push-stats:last`, dernier cycle ; `push-stats:totals`, cumul), et le
  workflow — **lancement manuel** (Actions → Run workflow), il lit le KV via le
  `CLOUDFLARE_API_TOKEN` des secrets — rapporte : secrets VAPID posés, nombre
  réel d'appareils **abonnés au push** (≠ profils KV, créés dès qu'on touche aux
  Réglages), envois tentés/acceptés/en échec, et curseur du cron. Face à un
  « les notifications ne marchent pas », **le lancer d'abord** plutôt que de
  supposer. Il ne publie que des comptes (journaux Actions publics) : ne jamais
  y ajouter un `kv key get` qui afficherait un profil entier (endpoint + clés de
  l'appareil).
- **Retours du formulaire « Donner un avis » : envoyés par email.** Chaque
  message (`POST /feedback` du worker) est enregistré dans le KV
  (`feedback:<date>-<id>`, gardé un an) **et** envoyé par email via l'API de
  Resend, depuis `bemol@arabesque.app` (domaine d'Arabesque, déjà vérifié chez
  Resend ; variable `FEEDBACK_FROM` de `worker/wrangler.toml`), aux adresses du
  secret `FEEDBACK_TO` (Loïc ; jamais dans le dépôt, public). Clé d'API :
  secret `RESEND_API_KEY` (« Sending access », limitée à `arabesque.app`). Ces
  deux secrets sont des secrets **du dépôt GitHub**, que `deploy-worker.yml`
  recopie sur le worker à chaque déploiement : pour changer de destinataire,
  `gh secret set FEEDBACK_TO`, puis relancer ce workflow. Avant cet envoi,
  personne n'était prévenu : 15 messages ont dormi dans le KV. Le workflow
  `Diagnostic notifications` compte les emails envoyés, en échec et non envoyés
  (configuration absente).
  Pour relire le KV lui-même, ne jamais afficher un message en clair dans un
  workflow : les journaux d'Actions sont publics.
- **Contrainte des calendriers ABONNÉS (le seul mode d'usage de Bémol, menu ⋯ de
  « Mon agenda » › « S'abonner dans mon agenda »).** On ne teste pas le rendu d'un `.ics` en local ni en CI : la seule
  vérité, c'est l'agenda du frère (Apple Calendar, abonnement webcal). Les apps
  d'agenda qui s'abonnent à un flux **n'affichent que les propriétés standard**
  (`DESCRIPTION` en texte brut, `URL`, `GEO`, `LOCATION`) et **filtrent les
  propriétés non standard `X-…`** — donc pas de HTML ni de bouton dans la
  description. Rester conservateur et s'appuyer sur les propriétés standard
  pour tout contenu visible ; ne pas partir sur une extension `X-…` en pensant
  qu'elle sera rendue (leçon de #95, un correctif `X-ALT-DESC` mergé puis
  retiré dès le lendemain par #96, cf. commentaire dans `build-ics.mjs`).
- **Lieux : `venues.json`.** Dièse ne donne que le nom interne d'une salle
  (« UM - Salle Marie LAGGÉ », « HUG »…), que nulle app de plans ne sait
  géocoder. `venues.json` (racine, écrit à la main) lui adjoint son adresse
  postale et ses coordonnées. Deux consommateurs : `build-ics.mjs` (propriétés
  `LOCATION` et `GEO` du calendrier abonnable → carte et itinéraire natifs dans
  l'app d'agenda du musicien) et `app.js` (lien 📍 de la fiche d'un service).
  Toute salle ajoutée doit être vérifiée : `node scripts/check-venues.mjs`
  (macOS ; interroge le géocodeur d'Apple, celui de Calendar.app, et compare au
  point attendu). Il a ses lubies — « La Grange au Lac » n'est pas géocodable,
  « Grange au Lac » oui — et un mauvais épinglage envoie un musicien à la
  mauvaise salle : ne jamais ajouter une salle sans faire passer le script au
  vert.
- Format d'un événement dans `planning.json` :
  `{ uid, start, end, liste, activity, category, location, project, cancelled }`
  avec `start`/`end` en heure locale « `2026-08-13T21:15` » (fuseau de Genève),
  `liste` comme « Liste 04 » / « Liste A », `category` parmi : `concert`,
  `representation` (représentation d'opéra/ballet, distinguée du `concert`
  symphonique depuis #83 — reconnue aux ordinaux de l'activité, cf. « Vocabulaire métier » de `CLAUDE.md`),
  `generale`, `italienne`, `enregistrement`, `repetition`, `concours`, `autre`,
  `resa`.
- `changes.json` : `{ entries: [{ at, added: [evt], removed: [evt], modified:
[{ uid, fields, before, after }] }] }`, entrée la plus récente en premier.
  Les évolutions du **mémo de production** (généré par `update-memo.mjs`) y sont
  journalisées avec un type distinct :
  `{ at, type: "memo", programs: [{ liste, status: "modified" | "added" |
"removed", fields: [{ field, before, after }], worksAdded: [oeuvre],
worksRemoved: [oeuvre], worksModified: [{ oeuvre, fields }] }] }`. Les deux
  scripts partagent le même plafond d'entrées (`MAX_CHANGE_ENTRIES`).
