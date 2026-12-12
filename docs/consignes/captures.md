# Captures d'écran dans les PRs

À lire avant de joindre des captures à une PR.

Les relecteurs sont des musiciens : une PR qui change quelque chose à l'écran
doit **montrer le résultat en images dans sa description** (avant/après quand
c'est pertinent), en plus du lien de preview.

**Cadrer toute la fiche, pas seulement le bloc modifié.** Quand un changement
ajoute un bloc à côté d'un bloc existant, se demander d'abord si
l'information n'est pas **déjà affichée juste à côté**, puis capturer la fiche
ou la vue **entière** (au besoin avec une fenêtre de capture plus haute). Les
captures de #164, coupées juste sous le bloc ajouté (« Œuvres travaillées
pendant ce service »), ne montraient pas qu'il répétait le détail complet
d'« Œuvres au programme », juste en dessous : doublon repéré par le frère
(#168), retiré par #170.

1. Générer les captures : `npm install --no-save playwright` puis
   `node scripts/screenshots.mjs <dossier> <prefixe>` (sert le dépôt local et
   capture l'onglet « Mon agenda » en mobile 390px et desktop 1280px). Pour un
   « avant », lancer le script depuis `main` avant d'appliquer les changements
   (ou depuis un worktree de `main`).
2. Les joindre à la description, selon le jeton de `gh` : `--attach` en
   session locale, la branche `pr-assets` dans un workflow Claude.

**En session locale (`gh` connecté au compte d'Ivan) : `--attach`.** Depuis
gh 2.100, `--attach` téléverse chaque fichier chez GitHub, comme une image
glissée dans l'éditeur web (`github.com/user-attachments/assets/…`, visible
sans être connecté), et réécrit vers cette adresse la référence relative qui
le cite dans le corps. Écrire `![texte alt](./shots/apres-mobile-grille.png)`
à l'endroit voulu (tableau avant/après…) et passer le même chemin à
`--attach` :

```bash
gh pr create --title "…" --body-file corps.md \
  --attach ./shots/avant-mobile-grille.png \
  --attach ./shots/apres-mobile-grille.png
```

Même option sur `gh pr edit` et `gh pr comment` ; une image que le corps ne
cite pas est ajoutée à la fin (texte alt après `#` :
`--attach './x.png#Grille, semaine 47'`). Chaque téléversement a sa propre
adresse, définitive : une nouvelle version d'une image se joint à nouveau.

**Dans un workflow Claude (`GITHUB_ACTIONS=true`) : la branche `pr-assets`.**
`gh` y tourne avec le jeton d'installation de l'app GitHub Claude (`ghs_…`),
que `--attach` refuse avant tout envoi : « unsupported authentication type »
(gh n'accepte que des jetons d'utilisateur ; constaté sur #248 le 18/10/2026,
gh 2.102 sur le runner). Ailleurs aussi, ce message renvoie à `pr-assets`.

1. Publier les captures sur **`pr-assets`** (#69), branche orpheline UNIQUE
   et partagée, jamais mergée. **Ne pas créer une branche d'assets par PR**,
   et ne rien y supprimer (les PRs mergées y font toujours référence). Un
   dossier par PR, en un seul appel (fetch, worktree temporaire, copie dans
   `pr/<numéro>/`, commit, push, nettoyage) :

   ```bash
   node scripts/pr-assets-push.mjs <numéro-de-PR> shots/*.png
   ```

   (Ouvrir la PR d'abord pour connaître son numéro, pousser les captures,
   puis compléter la description avec `gh pr edit`.)

2. Les référencer avec les URL brutes **suffixées `?v=1`** que le script
   affiche, une par capture.

3. **Vérifier l'affichage réel** : `node scripts/pr-images-check.mjs <numéro>`
   (#71), après toute édition des images d'une description. Le CDN de raw
   sert parfois des images tronquées ou périmées : le script le détecte et
   incrémente le `?v=` (détails dans son en-tête).

⚠️ Ne jamais **remplacer** une image existante de `pr-assets` sous le même
nom : nouveau nom de fichier à chaque version (le script refuse d'écraser).
