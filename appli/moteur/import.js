/* moteur/import.js : import des lots de questions (fichiers JSON générés dans le chat).
   Format commun à tous les modes (détail par mode dans appli/modes/LISEZMOI.md) :
   {
     "format": "jeux-lot", "version": 1,
     "mode": "culture",                     // id du mode (config.js)
     "id": "culture-004",                   // id du lot, unique
     "titre": "Culture G, lot 4",
     "elements": [ { "id": "cg-0301", "difficulte": 2, "theme": "Histoire", …champs du mode… } ]
   }
   Champs communs d'un élément : id (obligatoire, unique), difficulte (1 à 3), theme, langage, niveau.
   Le reste va dans « donnees ». Un élément dont l'id existe déjà est ignoré (pas de doublon). */
import { sb } from '../../socle/base.js';
import { MODES, modeDef, chargerMode, stock } from './moteur.js';

const COMMUNS = ['id', 'difficulte', 'theme', 'langage', 'niveau'];
const LANGAGES = ['js', 'python', 'java', 'sql', 'c'];

/** Lit le texte collé ou le fichier : un lot, ou une liste de lots */
export function lire(texte) {
  let json;
  try { json = JSON.parse(String(texte).trim().replace(/^```(json)?|```$/g, '')); }
  catch (e) { throw new Error('Ce n\'est pas du JSON valide : ' + e.message); }
  const lots = Array.isArray(json) ? json : [json];
  if (!lots.length) throw new Error('Aucun lot dans ce fichier.');
  return lots;
}

/** Vérifie un lot sans rien enregistrer. Renvoie { lot, mode, valides, ignores, erreurs } */
export async function verifier(lot) {
  if (!lot || typeof lot !== 'object') throw new Error('Le lot doit être un objet JSON.');
  if (lot.format && lot.format !== 'jeux-lot') throw new Error('Format inconnu : ' + lot.format);
  const def = modeDef(lot.mode);
  if (!def) throw new Error(`Mode inconnu : « ${lot.mode ?? '?'} ». Modes possibles : ${MODES.filter(m => m.source === 'import').map(m => m.id).join(', ')}.`);
  if (def.source !== 'import') throw new Error(`Le mode « ${def.nom} » est généré par l'appli : rien à importer.`);
  if (!lot.id || !/^[\w.-]{1,80}$/.test(lot.id)) throw new Error('Le lot doit avoir un id (lettres, chiffres, - et _ seulement).');
  if (!Array.isArray(lot.elements) || !lot.elements.length) throw new Error('Le lot ne contient aucun élément (« elements »).');
  const mod = await chargerMode(def.id);
  const existants = await stock.contenus();
  const vus = new Set(), valides = [], erreurs = [];
  let ignores = 0;
  lot.elements.forEach((e, i) => {
    const ou = `Élément ${i + 1}${e?.id ? ' (' + e.id + ')' : ''}`;
    if (!e || typeof e !== 'object') return erreurs.push(`${ou} : ce n'est pas un objet.`);
    if (!e.id || !/^[\w.-]{1,80}$/.test(String(e.id))) return erreurs.push(`${ou} : id manquant ou invalide.`);
    if (vus.has(e.id)) return erreurs.push(`${ou} : id en double dans le lot.`);
    vus.add(e.id);
    if (e.difficulte != null && ![1, 2, 3].includes(Number(e.difficulte))) return erreurs.push(`${ou} : difficulte doit valoir 1, 2 ou 3.`);
    if (def.categorie === 'code' && e.langage && !LANGAGES.includes(e.langage)) return erreurs.push(`${ou} : langage inconnu (${LANGAGES.join(', ')}).`);
    const msg = mod.verifier?.(e);
    if (msg) return erreurs.push(`${ou} : ${msg}`);
    if (existants.has(String(e.id))) { ignores++; return; }
    const donnees = Object.fromEntries(Object.entries(e).filter(([k]) => !COMMUNS.includes(k)));
    valides.push({
      id: String(e.id), lot_id: lot.id, mode: def.id, categorie: def.categorie,
      difficulte: Number(e.difficulte ?? 2), theme: e.theme ?? null, langage: e.langage ?? null, niveau: e.niveau ?? null,
      donnees, actif: true,
    });
  });
  return { lot, mode: def, valides, ignores, erreurs };
}

/** Enregistre les éléments valides dans Supabase puis dans la copie locale */
export async function importer(rapport) {
  if (!navigator.onLine) throw new Error('L\'import a besoin du réseau.');
  const { lot, mode, valides } = rapport;
  const maintenant = new Date().toISOString();
  const lignes = valides.map(v => ({ ...v, cree_le: maintenant, maj_le: maintenant }));
  for (let i = 0; i < lignes.length; i += 500) {
    const { error } = await sb.from('jeux_contenus').upsert(lignes.slice(i, i + 500), { onConflict: 'user_id,id', ignoreDuplicates: true });
    if (error) throw new Error('Supabase a refusé l\'import : ' + error.message);
  }
  const { data: dejaLa } = await sb.from('jeux_lots').select('nb').eq('id', lot.id).maybeSingle();
  const { error } = await sb.from('jeux_lots').upsert({
    id: lot.id, mode: mode.id, titre: lot.titre ?? lot.id, version: Number(lot.version ?? 1),
    nb: (dejaLa?.nb ?? 0) + lignes.length, maj_le: maintenant,
  }, { onConflict: 'user_id,id' });
  if (error) console.warn('Lot non noté', error);
  await stock.ajouterContenus(lignes);
  return lignes.length;
}

/** Les lots déjà importés */
export async function lotsImportes() {
  if (!navigator.onLine) return null;
  const { data, error } = await sb.from('jeux_lots').select('*').order('maj_le', { ascending: false });
  return error ? null : data;
}
