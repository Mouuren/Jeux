/* moteur/outils.js : petits outils communs aux pages et aux modes (dates, hasard reproductible, textes). */

export const echapper = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const icone = (nom, classe) => window.ds.icone(nom, classe);

/* ---------- Dates (jour local au format AAAA-MM-JJ) ---------- */
export const jourLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const versDate = j => { const [a, m, d] = j.split('-').map(Number); return new Date(a, m - 1, d, 12); };
export const ajouterJours = (j, n) => { const d = versDate(j); d.setDate(d.getDate() + n); return jourLocal(d); };
/** Nombre de jours depuis le 1er janvier 2000 : sert à la rotation des modes Code */
export const numeroJour = j => Math.round((versDate(j) - new Date(2000, 0, 1, 12)) / 86400000);
export const ecartJours = (a, b) => numeroJour(b) - numeroJour(a);
export const dateLongue = j => versDate(j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
export const majuscule = s => s ? s[0].toUpperCase() + s.slice(1) : s;

/* ---------- Hasard reproductible (même tirage sur le PC et le téléphone) ---------- */
export function graine(texte) {
  let h = 1779033703 ^ texte.length;
  for (let i = 0; i < texte.length; i++) { h = Math.imul(h ^ texte.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
export function hasard(texte) {
  let a = graine(texte)() * 4294967296 >>> 0;
  return () => {                                  // mulberry32
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function melanger(liste, alea = Math.random) {
  const l = liste.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
export const entre = (min, max, alea = Math.random) => min + Math.floor(alea() * (max - min + 1));
export const auHasard = (liste, alea = Math.random) => liste[Math.floor(alea() * liste.length)];

/** Tirage pondéré sans remise : poids(élément) → nombre ≥ 0 */
export function tirerPondere(liste, n, poids, alea = Math.random) {
  const reste = liste.map(e => ({ e, p: Math.max(0, poids(e)) })).filter(x => x.p > 0);
  const choisis = [];
  while (choisis.length < n && reste.length) {
    const total = reste.reduce((s, x) => s + x.p, 0);
    let r = alea() * total, i = 0;
    while (i < reste.length - 1 && (r -= reste[i].p) > 0) i++;
    choisis.push(reste[i].e);
    reste.splice(i, 1);
  }
  return choisis;
}

/** Identifiant fixe (format uuid) calculé à partir d'un texte : même partie du jour sur tous les appareils */
export async function uuidDe(texte) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte)));
  h[6] = (h[6] & 0x0f) | 0x40; h[8] = (h[8] & 0x3f) | 0x80;
  const x = [...h.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

/* ---------- Textes ---------- */
/** Pour comparer une réponse tapée : minuscules, sans accents, sans ponctuation ni article */
export function normaliser(s) {
  return String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'").replace(/\(.*?\)/g, ' ')
    .replace(/^(to |the |a |an |le |la |les |l'|un |une |des |du |de la |de l'|se |s')/, '')
    .replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function distance(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m || !n) return m || n;
  let prec = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prec[j] + 1, cur[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prec = cur;
  }
  return prec[n];
}

export const pourcent = (a, b) => b ? Math.round(a * 100 / b) : 0;
export const pluriel = (n, mot, motPluriel = mot + 's') => `${n} ${n > 1 ? motPluriel : mot}`;
export const html = (s, ...v) => s.reduce((a, b, i) => a + b + (i < v.length ? (Array.isArray(v[i]) ? v[i].join('') : v[i] ?? '') : ''), '');
