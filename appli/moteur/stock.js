/* moteur/stock.js : copie locale de la réserve (jeux_contenus) et du suivi (jeux_suivi) dans IndexedDB.
   La réserve peut compter des milliers d'éléments : trop gros pour localStorage. Avec cette copie,
   toutes les parties se jouent sans réseau. Supabase fait foi : on récupère seulement ce qui a changé
   depuis la dernière fois (colonne maj_le). */
const NOM = 'jeux:stock';
let base = null, memoire = null;               // memoire : repli si IndexedDB est indisponible
const cache = { contenus: null, suivi: null };  // tout est aussi gardé en mémoire une fois lu

function ouvrir() {
  if (base) return base;
  base = new Promise(resoudre => {
    if (!('indexedDB' in self)) { memoire = { contenus: new Map(), suivi: new Map(), meta: new Map() }; return resoudre(null); }
    const r = indexedDB.open(NOM, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore('contenus', { keyPath: 'id' });
      db.createObjectStore('suivi', { keyPath: 'contenu_id' });
      db.createObjectStore('meta');
    };
    r.onsuccess = () => resoudre(r.result);
    r.onerror = () => { memoire = { contenus: new Map(), suivi: new Map(), meta: new Map() }; resoudre(null); };
  });
  return base;
}

const attendre = req => new Promise((ok, ko) => { req.onsuccess = () => ok(req.result); req.onerror = () => ko(req.error); });

async function toutLire(magasin) {
  if (cache[magasin]) return cache[magasin];
  const db = await ouvrir();
  const lignes = db ? await attendre(db.transaction(magasin).objectStore(magasin).getAll()) : [...memoire[magasin].values()];
  cache[magasin] = new Map(lignes.map(l => [magasin === 'suivi' ? l.contenu_id : l.id, l]));
  return cache[magasin];
}

async function ecrireTout(magasin, lignes) {
  if (!lignes.length) return;
  const m = await toutLire(magasin);
  const cle = magasin === 'suivi' ? 'contenu_id' : 'id';
  for (const l of lignes) m.set(l[cle], l);
  const db = await ouvrir();
  if (!db) { for (const l of lignes) memoire[magasin].set(l[cle], l); return; }
  const t = db.transaction(magasin, 'readwrite');
  const s = t.objectStore(magasin);
  for (const l of lignes) s.put(l);
  await new Promise((ok, ko) => { t.oncomplete = ok; t.onerror = () => ko(t.error); });
}

async function meta(cle, valeur) {
  const db = await ouvrir();
  if (!db) { if (valeur !== undefined) memoire.meta.set(cle, valeur); return memoire.meta.get(cle); }
  if (valeur === undefined) return attendre(db.transaction('meta').objectStore('meta').get(cle));
  await attendre(db.transaction('meta', 'readwrite').objectStore('meta').put(valeur, cle));
  return valeur;
}

/** Contenus : Map id → ligne */
export const contenus = () => toutLire('contenus');
/** Suivi : Map contenu_id → ligne */
export const suivi = () => toutLire('suivi');
export async function contenusDuMode(mode) {
  return [...(await contenus()).values()].filter(c => c.mode === mode && c.actif !== false);
}
export const ajouterContenus = lignes => ecrireTout('contenus', lignes);
export const majSuivi = lignes => ecrireTout('suivi', lignes);

/** Récupère ce qui a changé dans Supabase depuis la dernière fois (par paquets de 1000) */
let enCours = null;
export function synchroniserStock(sb) {
  if (enCours) return enCours;
  enCours = (async () => {
    if (!navigator.onLine) return false;
    let change = false;
    for (const [nomTable, magasin] of [['jeux_contenus', 'contenus'], ['jeux_suivi', 'suivi']]) {
      const depuis = (await meta('maj:' + magasin)) ?? '1970-01-01T00:00:00Z';
      let dernier = depuis;
      for (let de = 0; ; de += 1000) {
        const { data, error } = await sb.from(nomTable).select('*').gt('maj_le', depuis).order('maj_le', { ascending: true }).range(de, de + 999);
        if (error) return change;
        if (data.length) { await ecrireTout(magasin, data); change = true; dernier = data[data.length - 1].maj_le; }
        if (data.length < 1000) break;
      }
      if (dernier !== depuis) await meta('maj:' + magasin, dernier);
    }
    return change;
  })().finally(() => { enCours = null; });
  return enCours;
}

/** À la déconnexion */
export async function effacerStock() {
  cache.contenus = cache.suivi = null;
  const db = await ouvrir();
  if (!db) { memoire = { contenus: new Map(), suivi: new Map(), meta: new Map() }; return; }
  const t = db.transaction(['contenus', 'suivi', 'meta'], 'readwrite');
  for (const s of ['contenus', 'suivi', 'meta']) t.objectStore(s).clear();
}
