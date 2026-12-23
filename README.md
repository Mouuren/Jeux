# Jeux

Des mini-jeux courts chaque jour : Culture G, Anglais, Calcul et Code. Une partie du jour par catégorie, identique sur iPhone et PC, puis entraînement libre.
PWA installable sur iPhone et site sur PC, synchronisés par Supabase, hébergés sur GitHub Pages, 0 €. Créée avec modele-appli (socle 1.1.1). Aucune API payante, pas de notifications.

Adresse : https://mouuren.github.io/Jeux/

## Comment ça marche

- **Partie du jour** : tirée à la première ouverture de la journée et gardée dans Supabase, donc la même sur tous les appareils. Le lendemain est préparé à l'avance pour jouer hors ligne.
- **Catégories** : Culture G (10 questions), Anglais (10 mots, moitié EN → FR, moitié FR → EN), Calcul (60 s, 10 paliers qui montent ou descendent selon la réussite) et Code (un mode par jour en rotation : défi, trouve le bug, sortie du programme, SQL express, remets dans l'ordre, complète le code, vrai ou faux tech). Rien n'est obligatoire : on joue ce qu'on veut.
- **Reprise** : quitter en cours de partie, on reprend à la même question.
- **Correction** à la fin de chaque partie, avec les explications. La carte passe à « Déjà fait aujourd'hui » avec le score.
- **Entraînement** : rejouer à volonté (questions déjà vues, ou Calcul simple), sans compter dans les scores.
- **Progression** : anglais par niveaux A1 à C2 et boîtes de révision (1, 3, 7, 14, 30 jours), difficulté adaptée en Culture G et Code, score sur 100 et courbes dans Progrès.
- **Réserve** : une question n'est pas revue avant la fin de la réserve, les ratées reviennent une fois 2 semaines plus tard. Stock affiché en jours par mode.
- **SQL express** s'exécute dans le navigateur (sql.js), hors ligne compris.

## Pages

- **Jouer** : une carte par catégorie, puis Entraînement.
- **Progrès** : niveau, courbe des scores, réussite par thème ou langage, mots les plus ratés, records de calcul.
- **Réserve** : stock restant, import des lots, lots fournis, historique, consigne à copier pour faire générer un nouveau lot.
- **Réglages** : catégories et modes actifs, calcul du jour, niveau anglais, poids des langages, thèmes de Culture G, thème clair ou sombre, export.

## Mise en ligne (une seule fois)

Le projet Supabase est le même que les autres applis : les clés sont déjà dans `appli/config.js`.

1. **Tables** : Supabase → SQL Editor → coller `appli/schema.sql` → Run. Il crée les tables `jeux_`, le déclencheur de fin de partie et les vues `jeux_bilan` et `jeux_reussite`. On peut le relancer sans risque.
2. **Dépôt** : sur GitHub, modele-appli → Use this template → Create a new repository, nom `Jeux`, public. Remplacer tout son contenu par celui du dossier `Jeux/` de ce zip, commit, push.
3. **GitHub Pages** : Settings → Pages → Deploy from a branch → `main`, dossier `/ (root)`.
4. **iPhone** : ouvrir https://mouuren.github.io/Jeux/ dans Safari → Partager → Sur l'écran d'accueil. Se connecter avec le compte habituel.
5. **Questions** : dans l'appli, Réserve → Lots fournis avec l'appli → **Tout importer** (3 332 éléments, environ 3 mois de jeu : 928 questions de Culture G, 2 001 mots d'anglais, 403 exercices de code).
6. **Hub** : remplacer `appli/config.js` du dépôt mouuren.github.io par celui du dossier `pour-Hub/` (seule la ligne Jeux est ajoutée, dans Loisirs), commit, push.

## Remplir la réserve plus tard

Réserve → « Copier » à côté du mode → coller dans le chat → importer le JSON reçu (coller ou fichier). Le format est décrit dans `appli/modes/LISEZMOI.md`.

## Livrer une nouvelle version

Monter `version` dans `appli/config.js`, ajouter les nouveautés dans `appli/nouveautes.js`, commit, push.

## Mettre à jour le socle

Remplacer `socle/`, `outils/`, `index.html` et `sw.js` par ceux de modele-appli. Ne jamais toucher à `appli/` (config, clés, pages, modes, lots).

## Fichiers propres à Jeux (appli/)

```
config.js              identité, Supabase, pages, catégories, modes, langages, lots fournis
schema.sql             tables jeux_ (lots, contenus, parties, reponses, suivi, parametres), déclencheur, vues
moteur/                partie du jour, stock local (IndexedDB), écran de jeu, import, coloration du code, graphiques, stats
modes/                 un fichier par mode (+ LISEZMOI.md pour en ajouter)
pages/                 jouer, progres, reserve, reglages-jeux
lots/                  lots de départ en JSON
lib/                   sql.js (SQLite en WebAssembly)
style.css, theme.css, logo.svg, icones/, polices/, manifest.json, nouveautes.js, LICENCES.md
```
