# CLAUDE.md — conventions du projet

**Bémol** est une web app de visualisation du **planning de l'Orchestre de la
Suisse Romande (OSR)**, à destination des musiciens de l'orchestre. Elle
remplace un PDF statique (« Bible de saison ») par une interface toujours à
jour, alimentée par l'export ICS du logiciel de planification Dièse.

Ivan (@isc) est le développeur. Son frère Loïc (@schneiderflute-create, « le
frère » dans ces consignes) est musicien de l'orchestre, pas développeur : il
pilote tout par les issues et « @claude ».

## Où est le détail

Ce fichier donne les règles, à respecter à chaque session. Le détail est dans
`docs/consignes/`, **qui ne se charge pas tout seul : ouvrir le fichier avant
d'agir.**

| Avant de…                                                                                                                                                     | Lire                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| toucher à `scripts/`, `worker/`, `venues.json` ou aux données ; répondre sur un lien Dièse, les notifications, le calendrier abonné, la fraîcheur des données | `docs/consignes/donnees.md`   |
| joindre des captures à une PR                                                                                                                                 | `docs/consignes/captures.md`  |
| proposer un changement de workflow, de cron ou de déploiement                                                                                                 | `docs/consignes/workflows.md` |
| changer une règle de ce fichier, ou comprendre d'où elle vient                                                                                                | `docs/consignes/histoire.md`  |

**Écrire une consigne** : ici, la règle et sa raison en une phrase ; le détail
dans le fichier de son sujet ; le récit (issue, date, citation) dans
`histoire.md`. Ce fichier est relu en entier à chaque run : il doit rester
court.

## Architecture

- **Site statique, sans étape de build.** Le cœur tient en trois fichiers :
  `index.html`, `style.css`, `app.js`. S'y ajoutent, pour la PWA, le service
  worker `sw.js`, le `manifest.webmanifest` et le dossier `icons/`. Pas de
  framework, pas de bundler, pas de CDN, pas de dépendance externe. Seule
  exception : le worker Cloudflare (`worker/`), pour les calendriers
  personnalisés, les notifications et les avis.
- **PWA (installable + hors-ligne).** `sw.js` sert la page en _réseau d'abord_
  (une nouvelle version d'`index.html` est prise dès qu'on est en ligne) et met
  en cache les ressources versionnées par `?v=` (une seule version par
  fichier). Il ne met en cache qu'une réponse valide : une 404 passagère d'un
  build Pages bloqué ne doit jamais remplacer la page. À la première visite, la
  page lui envoie ce qu'elle a chargé sans lui (message `cache-urls`) : tout
  fichier chargé au démarrage est donc couvert. Un fichier qui ne l'est pas
  (chargé plus tard, mais nécessaire hors-ligne) va dans la liste `PRECACHE`.
- **Chemins relatifs uniquement.** Jamais de chemin commençant par `/` : le site
  est servi sous un sous-dossier (`/bemol-osr/`, et
  `/bemol-osr/previews/<branche>/` pour les previews de PR).
- **Interface 100 % en français.** Les utilisateurs sont des musiciens
  d'orchestre, pas des développeurs.
- **Mobile-friendly** : l'app est consultée surtout sur téléphone. Grandes
  cibles tactiles, onglets dans une barre en bas d'écran, les effets de survol
  restent dans `@media (hover: hover) { … }`.
- **Hauteur d'écran : jamais `100vh`, `100dvh`, `svh` ni `lvh`** pour la page
  ou un conteneur plein écran : dans l'appli installée sur Android, Chrome y
  compte la barre d'état, et la page défile pour rien. La hauteur vient des
  pourcentages (cf. « Pied de page toujours en bas » dans `style.css`).
- **Nommer les écrans comme l'app les affiche** : « **Mon agenda** » (vue
  `grille` dans le code, filtrée par les Réglages, onglet par défaut),
  « **Bible** » (vue `document`, saison complète), « **Modifs** »,
  « **Réglages** » (une page). Le menu **⋯** du bandeau donne « S'abonner dans
  mon agenda », « Notifications », « Imprimer / exporter en PDF » (Bible),
  « Salles Marie Laggé », « Calendrier papier » et « Détail des Listes ». Dans
  les réponses au musicien, ce sont ces libellés qu'il voit à l'écran, pas les
  noms internes ni les anciens (« Agenda personnalisé », « bouton 📅 », « ⚙
  Réglages »).

## Pipeline de données (à ne pas casser)

Les données vivantes n'existent que sur la branche `gh-pages`, où les crons les
publient ; `data/` et `productions.json` sur `main` ne sont que des instantanés.

- **Ne jamais éditer `data/` ni `productions.json` à la main**, ni les merger à
  la main : ils sont générés. Dans un conflit, garder la version de `main`.
- **Une preview ne réexécute pas le pipeline** : un changement de
  `update-data.mjs`, `build-ics.mjs` ou `update-memo.mjs` ne s'y voit pas, mais
  seulement après le merge, au passage suivant du cron. Le dire dans la PR.
- **Jamais en clair dans le dépôt, public** : `ICS_URL`, `SALLES_URL`,
  `DIESE_PAGE_URL` (secrets Actions), les remarques libres de Dièse (prénoms des
  musiciens), un message du formulaire d'avis, un profil du KV. Les journaux
  d'Actions sont publics aussi.
- **Un lien Dièse collé dans un fil ne justifie pas une alerte** : le retirer du
  message une fois le secret posé, ne pas le recopier, rien de plus.
- **Remplacer `ICS_URL` n'est pas un simple réglage** : un autre lien peut couvrir
  un autre périmètre. Ne jamais écrire « il suffit de remplacer le secret » :
  Ivan doit d'abord comparer les deux exports, et décider.
- **Ne jamais taper de mémoire une date ou une adresse** (`VACANCES_SCOLAIRES`,
  `RENTREES`, `WEEKENDS_REPOS`, `venues.json`) en citant une source qu'on n'a pas
  consultée : le dire dans la PR et demander une capture de la source. Une salle
  ajoutée passe par `node scripts/check-venues.mjs`.
- **Le mémo de production se lit soi-même** (installer `pdftotext`, cf.
  `donnees.md`) : ne jamais demander des captures au frère. Avant d'ajouter un
  champ du mémo, passer en revue tous ceux que le parseur ignore encore.
- **Le calendrier abonné n'affiche que les propriétés standard** (`DESCRIPTION` en
  texte brut, `URL`, `GEO`, `LOCATION`), pas les `X-…` ; son rendu ne se vérifie
  que dans l'agenda du frère, après le merge.
- **« Les notifications ne marchent pas »** : lancer d'abord le workflow
  `Diagnostic notifications`, au lieu de supposer.
- **Une nouvelle alerte de cron se rejoue d'abord sur l'historique réel** ; dès la
  deuxième fausse alerte, revoir la vérification elle-même, pas seulement
  ajouter une exception.

## Vocabulaire métier (important pour comprendre les demandes)

- Une **Liste** est un programme/production (Liste 01, Liste 24b, Liste A…) ;
  les numéros recommencent à chaque saison.
- Un **service** est une séance de travail (répétition, concert…).
- La **saison** va du 1er lundi d'août au dimanche précédant le 1er lundi
  d'août suivant, découpée en **périodes** de 4 semaines (c'est le découpage
  utilisé par l'onglet « Mon agenda » et la Bible, calqué sur la « Bible » de saison papier).
- Les ordinaux (« première », « neuvième »…) sont des **représentations**
  d'opéra ou de ballet ; « italienne », « scène et orchestre », « générale »
  sont des types de répétitions lyriques.
- Lieux fréquents : VH = Victoria Hall, UM-ML = Uni Mail salle Marie Laggé,
  GTG = Grand Théâtre de Genève, BFM = Bâtiment des Forces Motrices.

## Préférences utilisateur

Les préférences d'affichage (catégories masquées, filtre par liste,
affichage des annulés, vue courante) sont stockées dans `localStorage`
(`bemol-prefs`, `bemol-view`, `bemol-last-visit`). Toute nouvelle préférence
suit le même modèle : locale à l'appareil, jamais côté serveur.

## Face à un signalement de bug

**Vérifier d'abord que le comportement signalé est réellement indésirable** : le
reproduire avec les données réelles (celles de `gh-pages`), en pensant aux cas de
bord, notamment l'**inter-saison** (aucune saison n'est « en cours » entre la fin
d'une saison et le 1er lundi d'août suivant). S'il est voulu, l'expliquer et
proposer de fermer l'issue, plutôt que d'ouvrir une PR pour un problème qui
n'existe pas.

**Une preview (ou la prod) qui renvoie 404** : suspecter d'abord GitHub Pages,
dont le build _natif_ reste parfois figé lors de rafales de push, alors que le
code est correct. Vérifier
`gh api repos/isc/bemol-osr/pages/builds/latest --jq .status` et, s'il est bloqué
ou en erreur, en redéclencher un
(`gh api -X POST repos/isc/bemol-osr/pages/builds`).

**Un rendu propre à l'appareil du frère (impression PDF, Safari/iPadOS)** ne se
reproduit ni ne se vérifie ici : l'export PDF est fabriqué par le moteur du
navigateur, toujours WebKit sur iPad, même dans la PWA (inutile de lui suggérer
d'en changer), et Chromium pagine autrement. Donc :

1. **ouvrir le PDF ou la capture fournis AVANT de retoucher la CSS** : c'est là
   qu'est la vraie cause ;
2. **annoncer d'emblée la limite** et demander un PDF ou une capture après chaque
   essai, sans promettre un correctif « vérifié » ;
3. **rester conservateur sur `@media print`** : les mécanismes de pagination les
   plus simples, pas de montage que WebKit gère mal.

**Inviter à retester une preview : donner la version à vérifier**, sinon il teste
l'ancienne et conclut que « rien n'a changé ». Terminer systématiquement par :
« la preview est prête d'ici ~1 min ; en bas de l'onglet Réglages, tu dois voir
« Version <les 7 premiers caractères du SHA poussé> ». Sinon, ferme et rouvre
l'app. »

## Style de code

- Prettier est configuré (`.prettierrc` : `tabWidth: 2`, pas de point-virgule).
- JavaScript moderne natif (modules non nécessaires côté navigateur, un seul
  fichier `app.js`), pas de TypeScript.
- Le DOM est construit via le helper `el()` de `app.js` — pas d'`innerHTML`
  avec des données du planning (risque d'injection).
- **Hors d'`el()`, un `null` s'affiche** : `el()` filtre ses enfants `null` /
  `undefined`, mais `replaceChildren(...)` et `append(...)` les convertissent en
  texte. Pour un enfant conditionnel, construire la liste avec
  `...(cond ? [nœud] : [])`.

## Avant d'ouvrir une PR : `/simplify`

Bémol grandit par petites demandes successives, chacune écrite sans recul sur
l'ensemble ; cette relecture évite que les copies divergent.

- **Avant d'ouvrir une PR, et avant de pousser un ajustement conséquent sur une
  PR ouverte, lancer `/simplify`** (outil Skill) sur le diff de la branche. Il
  relit le changement sous quatre angles (réutilisation de l'existant,
  simplification, efficacité, correctif à la bonne profondeur) puis applique les
  corrections. Ne garder que celles qui ne changent pas le comportement voulu.
  Un ajustement minime (une couleur, un libellé) s'en passe.
- **Revalider après** : relancer les tests et rejouer ce qui a servi à valider
  la PR (captures, comparaison avant/après de `productions.json`…), puis
  pousser.
- Si l'outil Skill ou Agent est refusé dans un run, faire soi-même la même
  relecture du diff sous ces quatre angles, sans rien demander au musicien.

## Descriptions de PR : commencer par le pourquoi

Une PR se relit **sans l'issue sous les yeux** (et c'est elle qui reste dans
l'historique). Sa description doit donc être auto-suffisante, dans cet ordre :

1. **Pourquoi** — reprendre la motivation exprimée dans l'issue, avec le
   contexte métier et, s'il éclaire la demande, le vécu raconté par son auteur
   (« consulter le planning en fosse dans le noir »…). Ne pas se contenter de
   « Closes #N » : le lien ferme l'issue, il ne raconte rien.
2. **Quoi** — ce qui change, du point de vue de l'utilisateur d'abord,
   technique ensuite.
3. **Comment vérifier** — preview, captures, cas à tester.

« Closes #N » reste obligatoire (fermeture automatique au merge), mais en
complément du pourquoi, pas à sa place.

## Captures d'écran dans les PRs (obligatoire pour tout changement visible)

Les relecteurs sont des musiciens : une PR qui change quelque chose à l'écran
doit **montrer le résultat en images dans sa description** (avant/après quand
c'est pertinent), en plus du lien de preview.

- **Cadrer toute la fiche ou la vue**, pas seulement le bloc modifié, et se
  demander d'abord si l'information n'est pas déjà affichée juste à côté.
- `npm install --no-save playwright` puis
  `node scripts/screenshots.mjs <dossier> <prefixe>` (mobile 390px et desktop
  1280px) ; le « avant » se fait depuis `main`.
- **En session locale** : `gh pr create … --attach <image>`. **Dans un workflow
  Claude** (`GITHUB_ACTIONS=true`), `--attach` est refusé : ouvrir la PR, puis
  `node scripts/pr-assets-push.mjs <numéro> shots/*.png`, citer les URL qu'il
  affiche (`gh pr edit`), et vérifier par
  `node scripts/pr-images-check.mjs <numéro>`.
- Ne jamais remplacer ni supprimer une image de la branche `pr-assets`.

Mode d'emploi complet : `docs/consignes/captures.md`.

## Commentaires « @claude » sur une PR déjà mergée ou fermée

Sa branche n'existe plus : y repousser un commit ne produit **aucune preview** et
ne met **rien** en production. **Ouvrir une nouvelle pull request vers `main`**
(avec un « Closes #N » vers l'issue d'origine si elle est encore ouverte) comme
pour une nouvelle demande, puis poster le lien de cette PR. Ne jamais laisser un
simple lien « Create PR » pré-rempli : un musicien ne le cliquera pas. Ne
repousser sur la branche existante que lorsque la PR est **encore ouverte**.

## Tout run Claude finit par un commentaire visible : ne jamais rester muet

- **Poster la réponse en commentaire sur l'issue ou la PR avant de terminer le
  tour, quelle que soit la conclusion** : PR ouverte, PR séparée, réglage
  invérifiable avant le merge, comportement voulu, question à poser, donnée
  introuvable, travail inachevé. La réponse finale d'un run n'est publiée nulle
  part : pour un musicien, un run muet est une panne. Une question de
  clarification se pose donc dans un commentaire (`gh issue comment`).
- **Un outil refusé ne se renvoie jamais au musicien**, qui n'a aucun réglage à
  changer. Bash est toujours autorisé : faire la modification par Bash (`node`,
  `perl -pi`, `cat > fichier <<'EOF'`…) et continuer.
- **Pas de tâche en arrière-plan dans un workflow** : finir son tour termine le
  run, et le travail en cours est perdu. Tout workflow qui appelle
  `claude-code-action` garde `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`.
- `scripts/claude-run-check.mjs` rattrape un oubli (il signale le run muet,
  prévient Ivan et le met en échec) ; il ne répond pas à ta place.

## Relier les demandes entre elles, une PR par sujet

Loïc ne garde pas la trace des fils : c'est à Claude de faire les liens.

- **Avant de traiter une demande, chercher les issues et PR passées sur le
  même sujet** (`gh search issues --repo isc/bemol-osr --include-prs "<mots-clés>"`) et les citer dans la réponse et dans la description de
  PR (« suite de #164, déjà abordé dans #110 »). On y retrouve aussi ce qui a
  déjà été essayé, ou écarté, et pourquoi.
- **Un commentaire sur une PR ouverte qui change de sujet ne s'empile pas sur
  elle.** Un ajustement de ce que fait la PR (taille, couleur, ordre, cas
  oublié) reste sur sa branche. Une demande nouvelle (autre écran, autre
  document, autre fonctionnalité) part d'une **nouvelle branche depuis `main`
  et d'une nouvelle PR**, dont on poste le lien en réponse : la PR en cours
  reste petite et mergeable.

## Quand il faut Ivan : étiquette `besoin-ivan`

Ivan a coupé ses notifications GitHub : une mention `@isc` ne le prévient
**pas**. Dès qu'un run ne peut pas aboutir sans lui (modifier un fichier de
`.github/workflows/` ; poser ou renouveler un secret ; un accès ou un réglage
côté Cloudflare, Resend ; une décision qui lui revient), dans cet ordre :

1. poster le commentaire qui dit, en une ou deux phrases en tête, **ce
   qu'Ivan doit faire** (le diff à appliquer, le secret à poser…), et au
   musicien qu'Ivan est prévenu ;
2. puis poser l'étiquette :
   `gh issue edit <N> --add-label besoin-ivan` (ou `gh pr edit`).

`besoin-ivan.yml` lui envoie alors un email qui reprend ce **dernier**
commentaire : d'où l'ordre. Ivan retire l'étiquette une fois le point réglé. Les
alertes d'échec des crons et du déploiement passent par le même email, avec un
seul envoi par panne.

- **Ce que Loïc peut faire ne passe pas par Ivan.** Il a les droits d'écriture et
  merge la moitié des PR : une PR à merger, y compris de documentation, s'adresse
  à lui, en expliquant en une phrase ce qu'elle change et pourquoi la merger.
- **Ivan n'a aucun accès à Dièse** : ce qui se passe là-bas se demande à Loïc.

## Modifier un fichier `.github/workflows/` : fournir un diff, jamais pousser

Le jeton du bot Claude **n'a pas** la permission GitHub `workflows` : GitHub
rejette tout push qui touche `.github/workflows/`, et cela ne se contourne pas.
**Fournir le diff complet** dans le commentaire ou la description, dire à Ivan
de l'appliquer et de le merger lui-même, et poser `besoin-ivan`.

- **La logique va dans `scripts/`, le YAML ne fait qu'appeler**, pour que le bot
  puisse la corriger par une PR ordinaire. Face à un bug de cron, corriger
  d'abord `scripts/cron.mjs`.
- **Modèles : des alias (`opus`, `sonnet`), pas des identifiants figés**, pour
  suivre les nouvelles versions sans rien changer.

Le reste (découpage, choix des modèles) : `docs/consignes/workflows.md`.

## Déploiement (pour info)

- Push sur `main` → publication sur GitHub Pages
  (<https://isc.github.io/bemol-osr/>). Chaque PR → preview isolée, avec son lien
  en commentaire : c'est elle qui sert à valider un changement avant merge.
- Les données se mettent à jour toutes les 2 h, lancées par le worker Cloudflare ;
  le `schedule` de GitHub, irrégulier, n'est qu'un filet de sécurité.
- **Tout workflow qui écrit sur `gh-pages` rejoint le groupe de concurrence
  `gh-pages` avec `queue: max`** : sans la file, GitHub annule en silence un run
  en attente.
- **Cache-busting automatique** : le suffixe `?v=dev` d'`index.html` est remplacé
  par le SHA à la publication. **Ne jamais le bumper à la main.**
