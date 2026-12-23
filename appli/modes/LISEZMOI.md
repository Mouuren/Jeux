# Modes de jeu

Un mode = un fichier ici + une ligne dans `appli/config.js` (`modes`). Les scores, la partie du jour, la reprise, l'entraînement, les stats, la réserve et l'import sont communs : un nouveau mode les a d'office.

## Ajouter un mode

1. Créer `appli/modes/mon-mode.js` qui exporte par défaut un objet :

```js
export default {
  exemple: { id: 'mm-0001', difficulte: 1, theme: '…', /* champs du mode */ },   // sert à la consigne « Copier » de la Réserve
  afficher(zone, { element, contenu, repondre }) { /* dessine la question, puis appelle repondre({ juste, reponse }) */ },
  corriger({ contenu, reponse }) { return '<p>…</p>'; },   // une ligne de la correction finale
  verifier(e) { return null; },                            // null si l'élément importé est valide, sinon le message d'erreur
};
```

Fonctions facultatives : `preparer(api)` (tirage du jour sur mesure, ex. Anglais, ou contenu généré par l'appli, ex. Calcul), `niveau(parametres)`, `score(…)`, `suivi(…)`, `progression(…)`, `apresPartie(partie)`, `bilan(…)` (stats propres dans Progrès), `quitter()`.

2. Ajouter la ligne dans `config.js` → `modes` : `{ id, categorie, nom, icone (Lucide), fichier, source: 'import' | 'genere', parJour ou duree, jour: true }`, et le fichier dans `fichiersHorsLigne`.
3. Monter `version` et ajouter une ligne dans `nouveautes.js`.

## Format d'un lot (JSON)

```json
{
  "format": "jeux-lot", "version": 1,
  "mode": "culture",
  "id": "culture-004",
  "titre": "Culture G, lot 4",
  "elements": [ { "id": "cg-0929", "difficulte": 2, "theme": "Histoire", "…": "…" } ]
}
```

Champs communs d'un élément : `id` (unique, obligatoire), `difficulte` (1 à 3), `theme`, `langage` (js, python, java, sql, c), `niveau` (anglais). Un id déjà présent est ignoré à l'import.

| Mode | Préfixe | Champs propres |
|---|---|---|
| culture | cg- | `question`, `choix` (4), `reponse` (index 0 à 3), `explication` |
| anglais | en-a1- … | `niveau` (A1…C2), `en`, `fr` (alternatives séparées par « / »), `alt_en`, `alt_fr`, `type`, `exemple` |
| code-defi | de- | `langage`, `titre`, `enonce`, `exemple`, `indice`, `solution`, `explication` |
| code-bug | bu- | `langage`, `question`, `code`, `ligne` (n° ou liste), `correction`, `explication` |
| code-sortie | so- | `langage`, `code`, `choix`, `reponse`, `explication` |
| code-sql | sq- | `langage: "sql"`, `consigne`, `base` (CREATE + INSERT), `solution` (SELECT), `explication` |
| code-ordre | or- | `langage`, `consigne`, `lignes` (dans le bon ordre, 3 à 12), `explication` |
| code-complete | co- | `langage`, `consigne`, `code` (le trou s'écrit ___), `choix`, `reponse`, `explication` |
| code-vraifaux | vf- | `theme` ou `langage`, `affirmation`, `reponse` (true/false), `explication` |

La page Réserve → « Copier » donne la consigne prête à coller dans le chat, avec les prochains ids libres.
