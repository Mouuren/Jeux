/* ============================================================
   config.js : configuration de Jeux (mini-jeux quotidiens).
   Il est dans appli/, donc une mise à jour du socle ne le touche jamais.
   Après un changement de nom, de couleur ou de logo : ouvrir outils/preparer.html
   pour refaire le manifest et les icônes.
   ============================================================ */
const CONFIG = {

  // ---------- L'appli ----------
  appli: {
    id: 'jeux',                 // préfixe des tables (jeux_parties…), du stockage et du cache. Ne plus le changer.
    nom: 'Jeux',
    nomCourt: 'Jeux',
    description: 'Des mini-jeux courts chaque jour : culture G, anglais, calcul mental et code.',
    version: '1.0.0',           // à monter à chaque livraison : renouvelle le cache et affiche le Quoi de neuf
  },

  // ---------- Identité : piste Quiz (jaune, Fredoka) avec le logo manette ----------
  identite: {
    dominante: '#ffc21a',
    texteSurDominante: '#2a1d00',
    secondaire: '#ff9d0a',
    teinte: 4,
    policeTitre: { nom: 'Fredoka', fichier: 'appli/polices/fredoka-700.woff2', graisse: 700 },
    policeTexte: null,          // Inter
    arrondi: 'doux',
    theme: 'auto',
    onglets: 'icones',
    fondIcone: '#ffc21a',
  },

  // ---------- Supabase (projet commun à toutes les applis, mêmes valeurs qu'Allure) ----------
  supabase: {
    url: 'https://ioqsilclgezhabnxehkv.supabase.co',
    cle: 'sb_publishable_FhOxLNq9Xd1PnvTRbB3qGA_RXOK39Ip',
    vapid: 'BFz4YtOSvcJEEgqOuLftmGStWAFB7Mu3FZrqro4wlCwYLz4oEpjX5rBvvWUjAqdLF01yOEbkBoaFrdXNB20iFVw',
  },

  // ---------- Pages ----------
  pages: [
    { id: 'jouer', titre: 'Jouer', icone: 'gamepad-2', fichier: 'jouer.js' },
    { id: 'progres', titre: 'Progrès', icone: 'chart-line', fichier: 'progres.js' },
    { id: 'reserve', titre: 'Réserve', icone: 'layout-grid', fichier: 'reserve.js' },
  ],

  // En haut de Réglages : catégories et modes actifs, poids des langages, thèmes, calcul du jour
  blocReglages: 'reglages-jeux.js',

  // ---------- Modules ----------
  modules: {
    horsLigne: true,
    push: false,                // pas de notifications dans Jeux
    quoiDeNeuf: true,
    export: true,
    stats: true,                // ouvertures et temps dans commun_usage (Hub, Wrapped), 1 action par partie finie
  },

  // ---------- Données ----------
  tables: ['parties', 'reponses', 'suivi', 'contenus', 'lots', 'parametres'],
  fichiersHorsLigne: [
    'appli/moteur/moteur.js', 'appli/moteur/stock.js', 'appli/moteur/jeu.js', 'appli/moteur/outils.js',
    'appli/moteur/import.js', 'appli/moteur/code.js', 'appli/moteur/graphiques.js', 'appli/moteur/stats.js',
    'appli/modes/qcm.js', 'appli/modes/culture.js', 'appli/modes/anglais.js', 'appli/modes/calcul.js', 'appli/modes/calcul-simple.js',
    'appli/modes/code-defi.js', 'appli/modes/code-bug.js', 'appli/modes/code-sortie.js', 'appli/modes/code-sql.js',
    'appli/modes/code-ordre.js', 'appli/modes/code-complete.js', 'appli/modes/code-vraifaux.js',
    'appli/lib/sql-wasm.js', 'appli/lib/sql-wasm.wasm', 'appli/polices/fredoka-600.woff2',
    'appli/polices/jetbrains-mono-500.woff2', 'appli/polices/jetbrains-mono-700.woff2',
  ],
  rappels: [],                  // pas de notifications

  // ---------- Catégories et modes ----------
  // Ajouter un mode : un fichier dans appli/modes/ (voir appli/modes/LISEZMOI.md) et une ligne ici.
  //   source   : 'import' (questions importées dans la Réserve) ou 'genere' (créé par l'appli, ex. calcul)
  //   parJour  : nombre de questions d'une partie ; duree : secondes (modes chronométrés)
  //   jour     : true = fait partie du jeu du jour ; false = seulement en entraînement
  //   Pour Code, un seul mode par jour, en rotation entre les modes actifs.
  categories: [
    { id: 'culture', nom: 'Culture G', icone: 'brain', couleur: '#ff8a1f' },
    { id: 'anglais', nom: 'Anglais', icone: 'book-open', couleur: '#3a7bff' },
    { id: 'calcul', nom: 'Calcul', icone: 'timer', couleur: '#8b45f0' },
    { id: 'code', nom: 'Code', icone: 'code', couleur: '#10b98a', rotation: true },
  ],
  modes: [
    { id: 'culture', categorie: 'culture', nom: 'Culture G', icone: 'brain', fichier: 'culture.js', source: 'import', parJour: 10, jour: true },
    { id: 'anglais', categorie: 'anglais', nom: 'Vocabulaire', icone: 'book-open', fichier: 'anglais.js', source: 'import', parJour: 10, jour: true },
    { id: 'calcul', categorie: 'calcul', nom: 'Calcul mental', icone: 'timer', fichier: 'calcul.js', source: 'genere', duree: 60, jour: true },
    { id: 'calcul-simple', categorie: 'calcul', nom: 'Calcul simple', icone: 'zap', fichier: 'calcul-simple.js', source: 'genere', duree: 60, jour: false },
    { id: 'code-defi', categorie: 'code', nom: 'Défi du jour', icone: 'trophy', fichier: 'code-defi.js', source: 'import', parJour: 1, jour: true },
    { id: 'code-bug', categorie: 'code', nom: 'Trouve le bug', icone: 'search', fichier: 'code-bug.js', source: 'import', parJour: 4, jour: true },
    { id: 'code-sortie', categorie: 'code', nom: 'Sortie du programme', icone: 'terminal', fichier: 'code-sortie.js', source: 'import', parJour: 5, jour: true },
    { id: 'code-sql', categorie: 'code', nom: 'SQL express', icone: 'list', fichier: 'code-sql.js', source: 'import', parJour: 3, jour: true },
    { id: 'code-ordre', categorie: 'code', nom: 'Remets dans l\'ordre', icone: 'sliders-horizontal', fichier: 'code-ordre.js', source: 'import', parJour: 3, jour: true },
    { id: 'code-complete', categorie: 'code', nom: 'Complète le code', icone: 'pencil', fichier: 'code-complete.js', source: 'import', parJour: 5, jour: true },
    { id: 'code-vraifaux', categorie: 'code', nom: 'Vrai ou faux tech', icone: 'lightbulb', fichier: 'code-vraifaux.js', source: 'import', parJour: 10, jour: true },
  ],

  // Langages de la catégorie Code (poids modifiables dans Réglages : 0 = jamais, 3 = souvent)
  langages: [
    { id: 'js', nom: 'JavaScript', poids: 2 },
    { id: 'python', nom: 'Python', poids: 2 },
    { id: 'java', nom: 'Java', poids: 2 },
    { id: 'sql', nom: 'SQL', poids: 2 },
    { id: 'c', nom: 'C', poids: 1 },
  ],

  // Lots fournis avec l'appli (appli/lots/), proposés dans la Réserve
  lotsFournis: [
    'culture-001.json', 'culture-002.json', 'culture-003.json',
    'anglais-a1.json', 'anglais-a2.json', 'anglais-b1.json', 'anglais-b2.json', 'anglais-c1.json', 'anglais-c2.json',
    'code-defi-001.json', 'code-bug-001.json', 'code-sortie-001.json', 'code-sql-001.json',
    'code-ordre-001.json', 'code-complete-001.json', 'code-vraifaux-001.json',
  ],
};

self.CONFIG = CONFIG;   // lu aussi par le service worker
