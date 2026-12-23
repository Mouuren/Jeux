/* moteur/moteur.js : le cœur commun à tous les modes.
   - parties du jour (tirées une fois, identiques sur le PC et le téléphone, préparées aussi pour demain),
   - tirage dans la réserve (pas de répétition avant épuisement, questions ratées qui reviennent une fois,
     difficulté adaptée au taux de réussite des 2 dernières semaines),
   - fin de partie (score, suivi, niveaux), stock restant en jours.
   Un mode n'a rien de tout ça à recoder : voir appli/modes/LISEZMOI.md. */
import { CONFIG, sb, local } from '../../socle/base.js';
import { donnees, parametres, synchroniser, enAttente } from '../../socle/donnees.js';
import { usage } from '../../socle/usage.js';
import * as stock from './stock.js';
import { jourLocal, ajouterJours, numeroJour, hasard, melanger, tirerPondere, uuidDe } from './outils.js';

export const MODES = CONFIG.modes;
export const CATEGORIES = CONFIG.categories;
export const modeDef = id => MODES.find(m => m.id === id);
export const catDef = id => CATEGORIES.find(c => c.id === id);
export const aujourdhui = () => jourLocal();
export { stock };

const tableParties = donnees('parties');
const JOURS_GARDES = 60;                        // parties gardées en copie locale
const RETOUR_RATEE = 14;                        // une question ratée revient 2 semaines plus tard (une fois)

/* ---------------- Modes ---------------- */
const modules = new Map();
export function chargerMode(id) {
  const def = modeDef(id);
  if (!def) return Promise.reject(new Error('Mode inconnu : ' + id));
  if (!modules.has(id)) modules.set(id, import(new URL('../modes/' + def.fichier, import.meta.url).href).then(m => m.default));
  return modules.get(id);
}

/* ---------------- Paramètres ---------------- */
export function parametresParDefaut() {
  return {
    categories: Object.fromEntries(CATEGORIES.map(c => [c.id, true])),
    modes: Object.fromEntries(MODES.map(m => [m.id, true])),
    poids: Object.fromEntries((CONFIG.langages ?? []).map(l => [l.id, l.poids])),
    themesExclus: [],
    calculDuJour: 'progressif',          // ou 'simple'
    niveaux: { anglais: 'A1', calcul: 1 },
  };
}
let params = null;
export async function lireParametres(forcer = false) {
  if (params && !forcer) return params;
  const p = await parametres.lire().catch(() => ({}));
  const d = parametresParDefaut();
  params = { ...d, ...p, categories: { ...d.categories, ...p.categories }, modes: { ...d.modes, ...p.modes },
    poids: { ...d.poids, ...p.poids }, niveaux: { ...d.niveaux, ...p.niveaux } };
  return params;
}
export async function ecrireParametres(changements) {
  params = { ...(await lireParametres()), ...changements };
  await parametres.ecrire(params);
  return params;
}
export const categorieActive = (p, c) => p.categories[c] !== false;
export const modeActif = (p, m) => p.modes[m] !== false && categorieActive(p, modeDef(m)?.categorie);

/* ---------------- Parties récentes (copie locale des 60 derniers jours) ---------------- */
const lireCopie = () => local.lire('cache:parties', []);
const ecrireCopie = l => local.ecrire('cache:parties', l);
let derniereLecture = 0;

export async function parties({ forcer = false } = {}) {
  const depuis = ajouterJours(aujourdhui(), -JOURS_GARDES);
  if (navigator.onLine && (forcer || Date.now() - derniereLecture > 20000)) {
    await synchroniser();
    if (!enAttente()) {                          // rien en attente : Supabase est à jour, on le relit
      const { data, error } = await sb.from('jeux_parties').select('*').gte('jour', depuis).order('jour', { ascending: true });
      if (!error) { ecrireCopie(data); derniereLecture = Date.now(); }
    }
  }
  return lireCopie().filter(p => p.jour >= depuis);
}
function garderEnCopie(partie) {
  const l = lireCopie().filter(p => p.id !== partie.id);
  ecrireCopie([...l, partie]);
}
export const partieEnCopie = id => lireCopie().find(p => p.id === id) ?? null;

/* ---------------- Ce qui se joue aujourd'hui ---------------- */
/** Pour chaque catégorie active : le mode du jour (Code : un mode en rotation) */
export async function modesDuJour(jour = aujourdhui()) {
  const p = await lireParametres();
  const resultat = [];
  for (const c of CATEGORIES) {
    if (!categorieActive(p, c.id)) continue;
    let candidats = MODES.filter(m => m.categorie === c.id && m.jour && modeActif(p, m.id));
    if (c.id === 'calcul') {
      const voulu = p.calculDuJour === 'simple' ? 'calcul-simple' : 'calcul';
      if (modeActif(p, voulu)) candidats = [modeDef(voulu)];
    }
    if (!candidats.length) continue;
    let choisi = candidats[0];
    if (c.rotation && candidats.length > 1) {
      // On saute les modes dont la réserve est vide, pour ne jamais tomber sur un jour vide
      const avecStock = [];
      for (const m of candidats) if (m.source === 'genere' || (await infoStock(m.id)).total) avecStock.push(m);
      const liste = avecStock.length ? avecStock : candidats;
      choisi = liste[numeroJour(jour) % liste.length];
    }
    resultat.push({ categorie: c, mode: choisi });
  }
  return resultat;
}

/** La partie du jour d'un mode : celle déjà tirée (sur cet appareil ou un autre), sinon un nouveau tirage */
export async function partieDuJour(modeId, jour = aujourdhui(), { creer = true } = {}) {
  const existante = (await parties()).find(p => p.type === 'jour' && p.mode === modeId && p.jour === jour);
  if (existante || !creer) return existante ?? null;
  return creerPartie(modeId, { jour, type: 'jour' });
}

/** Prépare à l'avance les parties d'aujourd'hui et de demain : on peut jouer sans réseau le lendemain */
export async function preparerAvance() {
  if (!navigator.onLine) return;
  for (const jour of [aujourdhui(), ajouterJours(aujourdhui(), 1)]) {
    for (const { mode } of await modesDuJour(jour)) {
      try { await partieDuJour(mode.id, jour); } catch (e) { console.warn('Préparation impossible', mode.id, jour, e); }
    }
  }
}

let uid = null;
async function utilisateur() {
  if (uid) return uid;
  const { data } = await sb.auth.getSession();
  return (uid = data?.session?.user?.id ?? 'moi');
}

export async function creerPartie(modeId, { jour = aujourdhui(), type = 'jour' } = {}) {
  const def = modeDef(modeId), mod = await chargerMode(modeId);
  const p = await lireParametres();
  const graineTexte = (await utilisateur()) + '|' + jour + '|' + modeId + (type === 'jour' ? '' : '|' + Date.now());
  const api = await apiMode(modeId, { jour, type, alea: hasard(graineTexte) });
  const elements = mod.preparer ? await mod.preparer(api) : await api.tirer();
  if (!elements?.length) return null;
  const maintenant = new Date().toISOString();
  const ligne = {
    id: type === 'jour' ? await uuidDe(graineTexte) : crypto.randomUUID(),
    jour, mode: modeId, categorie: def.categorie, type, etat: 'en_cours', elements, position: 0,
    reponses: [], suivi: [], niveau: mod.niveau ? String(mod.niveau(p)) : null, cree_le: maintenant, maj_le: maintenant,
  };
  if (type === 'jour' && navigator.onLine) {
    // Si l'autre appareil a déjà tiré cette partie, la base garde la sienne et on la récupère
    const { error } = await sb.from('jeux_parties').upsert(ligne, { onConflict: 'id', ignoreDuplicates: true });
    if (!error) {
      const { data } = await sb.from('jeux_parties').select('*').eq('id', ligne.id).maybeSingle();
      const finale = data ?? ligne;
      garderEnCopie(finale);
      return finale;
    }
  }
  const r = await tableParties.ajouter(ligne);
  garderEnCopie(r.ligne);
  return r.ligne;
}

/** Enregistre l'avancement (reprise à la même question sur n'importe quel appareil) */
export async function enregistrerAvancement(partie) {
  const changements = { position: partie.position, reponses: partie.reponses, commence_le: partie.commence_le };
  garderEnCopie({ ...partie, ...changements });
  try { await tableParties.modifier(partie.id, changements); } catch (e) { console.warn('Avancement non enregistré', e); }
}

/* ---------------- Outils donnés aux modes ---------------- */
async function tauxRecents(modeId) {
  // Réussite des 14 derniers jours par thème ou langage (parties du jour)
  const depuis = ajouterJours(aujourdhui(), -14);
  const tous = await stock.contenus();
  const t = {};
  for (const pa of await parties()) {
    if (pa.mode !== modeId || pa.type !== 'jour' || pa.jour < depuis) continue;
    for (const r of pa.reponses ?? []) {
      const c = tous.get(r.id); if (!c) continue;
      const k = c.theme ?? c.langage ?? '';
      t[k] = t[k] ?? { vues: 0, justes: 0 };
      t[k].vues++; if (r.juste) t[k].justes++;
    }
  }
  return t;
}
/** Difficulté visée (1 à 3) selon le taux de réussite */
export const difficulteVisee = taux => !taux || taux.vues < 4 ? 1.5 : taux.justes / taux.vues < .5 ? 1 : taux.justes / taux.vues < .8 ? 2 : 3;

async function idsDejaTires(jour) {
  // Contenus des parties récentes : jamais deux fois en peu de temps, même si le suivi n'est pas encore à jour
  const recents = new Set(), cetteSemaine = new Set();
  const semaine = ajouterJours(jour, -7);
  for (const p of await parties()) for (const e of p.elements ?? []) {
    if (!e.id) continue;
    recents.add(e.id);
    if (p.jour >= semaine) cetteSemaine.add(e.id);
  }
  return { recents, cetteSemaine };
}

export async function apiMode(modeId, { jour = aujourdhui(), type = 'jour', alea = Math.random } = {}) {
  const def = modeDef(modeId);
  const p = await lireParametres();
  const api = {
    def, jour, type, alea, parametres: p,
    contenus: () => stock.contenusDuMode(modeId),
    suivi: () => stock.suivi(),
    contenu: async id => (await stock.contenus()).get(id) ?? null,
    poidsLangage: l => p.poids[l] ?? 1,
    /** Tirage standard pour un mode importé. Renvoie [{ id, retour? }] */
    async tirer({ n = def.parJour ?? 10, filtre } = {}) {
      let liste = await stock.contenusDuMode(modeId);
      if (def.categorie === 'culture') liste = liste.filter(c => !p.themesExclus.includes(c.theme));
      if (def.categorie === 'code') liste = liste.filter(c => !c.langage || (p.poids[c.langage] ?? 1) > 0);
      if (filtre) liste = liste.filter(filtre);
      if (!liste.length) return [];
      const vus = await stock.suivi();
      const { recents, cetteSemaine } = await idsDejaTires(jour);
      const poidsL = c => c.langage ? Math.max(0, p.poids[c.langage] ?? 1) : 1;

      if (type === 'entrainement') {
        // Entraînement : d'abord ce qui a déjà été vu (révision), pour ne pas entamer la réserve du jour
        const dejaVus = liste.filter(c => vus.has(c.id) && !cetteSemaine.has(c.id));
        const base = dejaVus.length >= n ? dejaVus : [...dejaVus, ...liste.filter(c => !vus.has(c.id) && !recents.has(c.id))];
        return tirerPondere(base.length ? base : liste, n, poidsL, alea).map(c => ({ id: c.id }));
      }

      const choisis = [];
      // 1. Les questions ratées dont la date de retour est arrivée (au plus 2 par partie)
      const aRevoir = liste.filter(c => { const s = vus.get(c.id); return s && s.revoir_le && s.revoir_le <= jour && !s.retour_fait && !cetteSemaine.has(c.id); })
        .sort((a, b) => vus.get(a.id).revoir_le.localeCompare(vus.get(b.id).revoir_le));
      for (const c of aRevoir.slice(0, Math.min(2, Math.floor(n / 4)))) choisis.push({ id: c.id, retour: true });

      // 2. Des questions jamais vues, à la difficulté visée pour chaque thème ou langage
      const taux = await tauxRecents(modeId);
      const jamais = liste.filter(c => !vus.has(c.id) && !recents.has(c.id) && !choisis.some(x => x.id === c.id));
      const poids = c => {
        const vise = difficulteVisee(taux[c.theme ?? c.langage ?? '']);
        const ecart = Math.abs((c.difficulte ?? 2) - vise);
        return poidsL(c) * (ecart < .6 ? 4 : ecart < 1.1 ? 1.5 : .4);
      };
      for (const c of tirerPondere(jamais, n - choisis.length, poids, alea)) choisis.push({ id: c.id });

      // 3. Réserve épuisée : on reprend les plus anciennes (jamais celles de la semaine)
      if (choisis.length < n) {
        const anciennes = liste.filter(c => !choisis.some(x => x.id === c.id) && !cetteSemaine.has(c.id))
          .sort((a, b) => (vus.get(a.id)?.dernier_vu ?? '').localeCompare(vus.get(b.id)?.dernier_vu ?? ''));
        for (const c of anciennes.slice(0, n - choisis.length)) choisis.push({ id: c.id });
      }
      return melanger(choisis, alea);
    },
  };
  return api;
}

/* ---------------- Fin de partie ---------------- */
export function scoreParDefaut(partie) {
  const total = partie.elements.length;
  const points = (partie.reponses ?? []).reduce((s, r) => s + (r.points ?? (r.juste ? 1 : 0)), 0);
  return { score: total ? Math.round(points * 100 / total) : 0, bonnes: (partie.reponses ?? []).filter(r => r.juste).length, total };
}

/** Suivi standard (Culture G, Code) : déjà vue, ratée → revient une fois 2 semaines plus tard */
export function suiviParDefaut(partie, vus) {
  const lignes = [];
  for (const r of partie.reponses ?? []) {
    if (!r.id) continue;
    const el = partie.elements.find(e => e.id === r.id) ?? {};
    const s = vus.get(r.id) ?? { nb_vu: 0, nb_juste: 0, retour_fait: false };
    if (partie.type === 'entrainement' && vus.has(r.id)) continue;      // l'entraînement ne compte pas
    const l = { id: r.id, contenu_id: r.id, mode: partie.mode, nb_vu: s.nb_vu + 1, nb_juste: s.nb_juste + (r.juste ? 1 : 0),
      dernier_vu: partie.jour, revoir_le: null, boite: s.boite ?? null, retour_fait: s.retour_fait };
    if (el.retour) l.retour_fait = true;
    else if (!r.juste && !s.retour_fait && partie.type === 'jour') l.revoir_le = ajouterJours(partie.jour, RETOUR_RATEE);
    lignes.push(l);
  }
  return lignes;
}

export async function terminerPartie(partie) {
  const mod = await chargerMode(partie.mode), def = modeDef(partie.mode);
  const vus = await stock.suivi();
  const { score, bonnes, total } = (mod.score ?? scoreParDefaut)(partie);
  const suiviLignes = def.source === 'genere' ? [] : (mod.suivi ?? suiviParDefaut)(partie, vus);
  const debut = partie.commence_le ? new Date(partie.commence_le) : new Date();
  const changements = {
    etat: 'finie', position: partie.position, elements: partie.elements, reponses: partie.reponses, suivi: suiviLignes.map(({ contenu_id, ...l }) => l),
    score, bonnes, total, duree_s: Math.max(1, Math.round((Date.now() - debut) / 1000)), fini_le: new Date().toISOString(),
  };
  Object.assign(partie, changements);
  garderEnCopie(partie);
  await tableParties.modifier(partie.id, changements).catch(e => console.warn('Fin de partie non enregistrée', e));
  // Le suivi est aussi appliqué tout de suite ici (la base fait pareil de son côté)
  await stock.majSuivi(suiviLignes.map(l => ({ ...l, contenu_id: l.id, maj_le: new Date().toISOString() })));
  // Niveaux et paliers (anglais, calcul) : seulement pour les parties du jour
  if (partie.type === 'jour' && mod.progression) {
    const p = await lireParametres();
    const niveaux = await mod.progression(partie, p, await apiMode(partie.mode, { jour: partie.jour }));
    if (niveaux) await ecrireParametres({ niveaux: { ...p.niveaux, ...niveaux } });
  }
  usage.action();
  return partie;
}

/* ---------------- Stock restant ---------------- */
/** Combien de parties du jour la réserve permet encore, en jours */
export async function infoStock(modeId) {
  const def = modeDef(modeId);
  if (def.source === 'genere') return { total: Infinity, nonVus: Infinity, jours: Infinity, alerte: false };
  const liste = await stock.contenusDuMode(modeId);
  const vus = await stock.suivi();
  const { recents } = await idsDejaTires(aujourdhui());
  const nonVus = liste.filter(c => !vus.has(c.id) && !recents.has(c.id)).length;
  let parJour = def.parJour ?? 10;
  if (def.id === 'anglais') parJour = 4;                       // environ 4 mots nouveaux par partie, le reste en révision
  const cat = catDef(def.categorie);
  if (cat?.rotation) {
    const p = await lireParametres();
    const n = MODES.filter(m => m.categorie === cat.id && m.jour && modeActif(p, m.id)).length || 1;
    parJour = parJour / n;                                     // un mode Code ne revient que tous les n jours
  }
  const jours = Math.floor(nonVus / parJour);
  return { total: liste.length, nonVus, jours, alerte: def.jour && jours < 14 };
}

export async function synchroniserTout() {
  await synchroniser();
  return stock.synchroniserStock(sb);
}
