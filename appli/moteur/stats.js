/* moteur/stats.js : chiffres pour Jouer et Progrès (vues jeux_bilan et jeux_reussite, avec copie locale). */
import { sb, local } from '../../socle/base.js';
import { parties, aujourdhui } from './moteur.js';
import { ajouterJours } from './outils.js';

/** Une ligne par jour et par mode depuis le 1er janvier de l'an dernier (parties du jour finies) */
export async function bilan({ forcer = false } = {}) {
  const depuis = (new Date().getFullYear() - 1) + '-01-01';
  const copie = local.lire('cache:bilan', null);
  if (navigator.onLine && (forcer || !copie || Date.now() - (copie.le ?? 0) > 30000)) {
    const lignes = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await sb.from('jeux_bilan').select('*').gte('jour', depuis).order('jour', { ascending: true }).range(de, de + 999);
      if (error) { lignes.length = 0; break; }
      lignes.push(...data);
      if (data.length < 1000) { local.ecrire('cache:bilan', { le: Date.now(), lignes }); break; }
    }
  }
  // On complète avec les parties récentes de la copie locale (celles jouées hors ligne pas encore envoyées)
  const base = local.lire('cache:bilan', { lignes: [] }).lignes;
  const cles = new Set(base.map(l => l.jour + '|' + l.mode));
  const ajouts = (await parties()).filter(p => p.type === 'jour' && p.etat === 'finie' && !cles.has(p.jour + '|' + p.mode))
    .map(p => ({ jour: p.jour, mode: p.mode, categorie: p.categorie, parties: 1, score_moyen: p.score, meilleur_score: p.score, bonnes: p.bonnes, questions: p.total, secondes: p.duree_s }));
  return [...base, ...ajouts];
}

/** Réussite par mode et par thème, depuis toujours */
export async function reussite() {
  if (navigator.onLine) {
    const { data, error } = await sb.from('jeux_reussite').select('*');
    if (!error) { local.ecrire('cache:reussite', data); return data; }
  }
  return local.lire('cache:reussite', []);
}

/** Score de chaque jour sur les n derniers jours (moyenne des modes de la catégorie), null si rien */
export function serie(lignes, { categorie, mode, jours = 14, fin = aujourdhui() } = {}) {
  const parJour = new Map();
  for (const l of lignes) {
    if (categorie && l.categorie !== categorie) continue;
    if (mode && l.mode !== mode) continue;
    const a = parJour.get(l.jour) ?? [];
    a.push(l.score_moyen);
    parJour.set(l.jour, a);
  }
  return Array.from({ length: jours }, (_, i) => {
    const j = ajouterJours(fin, i - jours + 1);
    const v = parJour.get(j);
    return { jour: j, valeur: v ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null };
  });
}
export const moyenne = valeurs => { const v = valeurs.filter(x => x != null); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null; };
