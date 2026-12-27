# D'où viennent les règles de `CLAUDE.md`

Les incidents et les échanges derrière les règles, sortis de `CLAUDE.md` le
12/12/2026 pour l'alléger. Rien ici n'est à appliquer : c'est à lire quand une
règle paraît étrange, ou avant de la changer. Ce qui touche aux données, aux
captures et aux workflows est resté dans `donnees.md`, `captures.md` et
`workflows.md`.

Pourquoi `docs/consignes/` et pas `.claude/rules/`, que Claude Code charge tout
seul : dans un workflow, l'outil Edit est refusé sous `.claude/` (fichiers
sensibles, vérifié le 12/12/2026), alors que la revue hebdomadaire corrige
souvent ces consignes.

## Architecture

- **Hauteur d'écran** : le pied de page collé en bas (#243) tenait par
  `min-height: 100dvh` sur le `body`. Dans l'appli installée sur Android,
  Chrome compte la barre d'état dans `100vh`, `100dvh`, `svh` et `lvh`, alors
  que la page ne l'occupe pas : une page taillée ainsi dépasse de 58 à 72 px,
  défile pour rien et passe sous la barre du bas. Vécu sur le Pixel d'Ivan dans
  trois autres de ses applis (octobre à décembre 2026), corrigé ici le
  13/12/2026 sans attendre un signalement. L'émulateur Android ne reproduit pas
  l'écart : seul un vrai téléphone le montre.

## Face à un signalement de bug

- **404 d'une preview** : sur la PR #65, l'URL répondait 404 alors que le code
  était parfaitement correct. Le build « pages-build-deployment » se déclenche à
  chaque écriture sur `gh-pages` (deploy de `main`, previews de PR, crons de
  données) et, lors de rafales, reste figé sur « building » ou échoue. Le
  redéclencher a suffi.
- **Impression PDF** : #114, 17 échanges pour une pagination qui « tournait en
  rond ». Plusieurs tours ont été gâchés sur des théories fausses (« la période 12
  est chargée »…) faute d'avoir ouvert les pièces jointes ; c'est en les ouvrant
  enfin que la vraie cause est apparue.
- **Retester une preview** : entre le push et ce que le frère a sous les yeux, il y
  a le build GitHub Pages (~1 min après le commentaire de Claude), et une app
  restée ouverte en arrière-plan qui garde l'ancienne version. Une trentaine de
  commentaires « rien n'a changé » en sont venus, dont beaucoup dans #114. Depuis,
  l'app affiche sa version en bas de l'onglet Réglages (SHA court, et le nom de la
  preview) et propose « Mettre à jour » au retour au premier plan quand une
  version plus récente est publiée.

## Style de code

- **`null` à l'écran** : retour #168, corrigé par #170. Un `cond ? nœud : null` en
  position fixe, passé à `replaceChildren`, affichait le mot « null ».

## `/simplify` avant d'ouvrir une PR

- La chasse aux bugs du 18/10/2026 a trouvé en une matinée des listes de champs
  recopiées à la main qui avaient divergé (« Remarques cordes » rangées dans
  `remarques`, #245), deux règles différentes pour un même découpage (#246), des
  commentaires qui décrivaient l'ancien comportement.

## Commentaire sur une PR déjà mergée

- PR #84 : Claude committait sur une branche jetable et laissait un lien « Create
  PR » pré-rempli. Le frère, qui voyait que « rien n'a changé », a relancé en
  boucle ; débloqué le lendemain par l'ouverture manuelle de la PR #87.

## Ne jamais rester muet

- **PR #142** : le run de feedback a abouti sans laisser de commentaire ; le frère a
  écrit « Peux-tu répondre ? » puis « Bloqué ? », sans effet (le workflow ne se
  déclenche qu'au `@claude`), avant de rouvrir la demande dans l'issue #146
  « Pr142 qui ne répond plus ».
- **#258** (audiogrammes, 22/10/2026) : le premier run a tourné 65 tours en
  7 min 30, s'est terminé « vert » sans branche, sans PR ni commentaire ; Loïc a
  attendu plus de deux heures avant d'écrire « @claude pas de nouvelles ? ».
- **Outil refusé** : PR #212, Edit/Write refusé en cours de run (« requested
  permissions to write … » ; les journaux n'affichent qu'un
  `permission_denials_count` > 0). Le run s'est arrêté sur « relance-moi en
  autorisant les modifications », sans rien pousser, alors qu'aucun réglage
  n'existe du côté du frère. Depuis le 14/10/2026, les workflows autorisent ces
  outils (`--allowedTools "Bash,Read,Edit,Write,MultiEdit"`).
- **Le filet, `scripts/claude-run-check.mjs` (#261)** : en fin de run, les trois jobs
  qui répondent au musicien vérifient que `claude[bot]` a commenté dans le fil.
  Sinon, le script poste « ⚠️ Claude a terminé sans rien publier ici », prévient
  Ivan (`besoin-ivan`) et fait échouer le run, ce qui archive la transcription.
- **Tâche en arrière-plan** : #264 (01/11/2026), le premier run a lancé `/simplify`,
  donc quatre sous-agents en arrière-plan, puis a fini son tour sur « Branche
  créée ; j'attends la fin des relectures ». Le run s'est arrêté là : travail
  perdu, rien de poussé, aucun commentaire. Avec
  `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, un sous-agent rend son résultat dans le
  même tour, et plusieurs lancés dans le même message tournent quand même en
  parallèle.

## Relier les demandes, une PR par sujet

- Loïc : « je ne me souviens plus dans quel PR nous avions traité ça » (#168), « je
  sais que je t'ai déjà demandé ça dans une autre issue, mais je ne trouve plus
  où » (#141).
- Contre-exemple : #225 (calendrier papier), où se sont ajoutés le calendrier de
  l'agenda personnalisé, un document du détail des Listes et des retouches
  esthétiques, en 28 commentaires.

## Quand il faut Ivan

- Avant l'étiquette, les « je vais voir avec @isc » de Loïc (#159, #175) restaient
  sans suite tant qu'Ivan ne passait pas par hasard sur le dépôt.
- Loïc a mergé 52 des 100 dernières PR (relevé du 05/11/2026). Sur #269, la revue
  hebdomadaire a envoyé un email à Ivan pour une PR de documentation, tout en
  écrivant à Loïc qu'il n'avait « rien à faire ».
