# Workflows GitHub et déploiement

À lire avant de proposer un changement de `.github/workflows/` ou de `scripts/cron.mjs`.

## Modifier un workflow : fournir un diff, jamais pousser

Le jeton du bot Claude **n'a pas** la permission GitHub `workflows` : tout push
qui touche un fichier sous `.github/workflows/` est rejeté par GitHub
(« refusing to allow a GitHub App to create or update workflow … without
`workflows` permission »). C'est une restriction volontaire de GitHub, pour
qu'un bot compromis ne puisse pas réécrire la CI — elle ne se contourne pas.

Donc, quand une demande implique de **créer ou modifier un workflow** (espacer
les alertes d'un cron, corriger un `allowed_bots`, ajouter une notification
d'échec…), ne pas tenter de pousser puis découvrir l'échec, ni ouvrir une PR qui
ne partira pas. **Fournir directement le diff complet** (ou le fichier entier)
dans le commentaire ou la description, dire clairement à Ivan qu'il doit
l'appliquer et le merger lui-même, et poser l'étiquette `besoin-ivan` (cf.
`CLAUDE.md`) — c'est lui qui a la permission `workflows`
(cf. point 3 de la revue #100 : diff produit par Claude, PR #101 ouverte à la
main par Ivan ; idem #102). Le reste du travail (le raisonnement, les tests hors
CI, la description) reste à la charge de Claude.

**La logique va dans `scripts/`, le YAML ne fait qu'appeler.** Pour que la
plupart des corrections échappent à cette restriction, un workflow ne garde que
ce qui ne peut pas en sortir : déclencheurs, permissions, secrets, groupe de
concurrence, publication (`peaceiris/actions-gh-pages`). Tout le reste vit dans
un script Node versionné, que le bot corrige par une PR ordinaire. C'est le cas
des crons de données : `update-data.yml` et `update-memo.yml` se contentent de
lancer `node scripts/cron.mjs run|alert planning|memo`, qui récupère l'état
servi sur `gh-pages`, régénère, détecte un changement, prépare `out/` et ouvre
l'issue d'alerte. Avant ce découpage, une ligne manquante dans
`update-data.yml` a privé pendant trois mois le calendrier abonné du mémo à
jour, et le correctif, diagnostiqué en une minute sur #210, a attendu Ivan 18 h
(#215). Face à un bug de cron, **corriger d'abord `scripts/cron.mjs`** ; ne
recourir au diff de workflow que si le changement touche vraiment au YAML. En
ajoutant ou modifiant un workflow, suivre le même principe.

**Modèles des workflows Claude : des alias, pas des identifiants figés.** Les
workflows passent `--model opus` (demandes : `claude.yml`,
`claude-issue-to-pr.yml` ; revue hebdomadaire) ou `--model sonnet` (correction
de CI, conflits de merge, tâches plus mécaniques). Les demandes sont passées
de Sonnet à Opus le 17/10/2026 : plusieurs ratés venaient d'un manque de
rigueur (champ du mémo oublié dans #212, dates de vacances fausses dans #191,
PDF non lu dans #211), et Opus, plus efficace, ne consomme pas forcément plus
de quota au final. Ces alias de Claude Code suivent automatiquement les
nouvelles versions, dès que l'action installe un Claude Code qui les connaît
(le modèle réellement utilisé figure dans le journal du run, ligne
`"model": …`). Ne pas les remplacer par un identifiant complet
(`claude-sonnet-5-5`…) sauf régression constatée avec un nouveau modèle : on
perdrait les montées de version automatiques.

## Déploiement

- Push sur `main` → publication sur GitHub Pages
  (<https://isc.github.io/bemol-osr/>).
- Chaque PR → preview isolée déployée automatiquement, avec lien posté en
  commentaire. C'est cette preview qui sert à valider un changement avant merge.
- Mise à jour des données : workflow `update-data.yml`, toutes les 2 h. Le
  worker Cloudflare le lance à l'heure. Le `schedule` de GitHub, irrégulier, sert
  de filet de sécurité (cf. « Les crons GitHub ne sont pas tenus à l'heure », dans `donnees.md`).
- **Tout workflow qui écrit sur `gh-pages` rejoint le groupe de concurrence
  `gh-pages` avec `queue: max`** (donc `cancel-in-progress: false`). Sans la
  file, GitHub ne garde qu'un run en attente par groupe et annule l'autre en
  silence : un déploiement de main en attente disparaissait devant une
  preview, le nettoyage d'une PR mergée ou un cron de données, sans alerte
  possible. La file ne garantit l'ordre qu'au mieux : le déploiement publie
  donc la tête de main du moment, et n'est vert qu'une fois le site en train de
  la servir (`/.deploy-sha`). Même règle pour tout groupe qui sérialise des
  demandes distinctes (les workflows Claude par PR ou par issue).
- **Cache-busting automatique** : dans `index.html`, `app.js` et `style.css`
  sont référencés avec un suffixe `?v=dev`. Ce `dev` est un placeholder que les
  workflows de publication remplacent par le SHA du commit — **ne jamais le
  bumper à la main**, ni ajouter de suffixe de version manuel.
