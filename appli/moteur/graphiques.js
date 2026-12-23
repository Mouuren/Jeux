/* moteur/graphiques.js : petites courbes en SVG (sans bibliothèque). */
import { echapper } from './outils.js';

/** Mini-courbe. points : [{ x: 0..n-1, y: 0..100 } | null], n : nombre de jours */
export function minicourbe(valeurs, { largeur = 260, hauteur = 56, max = 100, etiquette = '' } = {}) {
  const n = valeurs.length;
  const pts = valeurs.map((v, i) => v == null ? null : [i * largeur / Math.max(1, n - 1), hauteur - 4 - (v / max) * (hauteur - 8)]);
  const segments = [];
  let cur = [];
  for (const p of pts) { if (p) cur.push(p); else if (cur.length) { segments.push(cur); cur = []; } }
  if (cur.length) segments.push(cur);
  const chemin = segments.map(s => s.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')).join(' ');
  const aire = segments.filter(s => s.length > 1).map(s => `M${s[0][0].toFixed(1)} ${hauteur} ` + s.map(p => 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ') + ` L${s[s.length - 1][0].toFixed(1)} ${hauteur} Z`).join(' ');
  const points = pts.filter(Boolean).length === 1 || segments.some(s => s.length === 1)
    ? segments.filter(s => s.length === 1).map(s => `<circle cx="${s[0][0]}" cy="${s[0][1]}" r="3.5" fill="var(--cc, var(--accent))"/>`).join('') : '';
  return `<svg class="minicourbe" viewBox="0 0 ${largeur} ${hauteur}" preserveAspectRatio="none" role="img" aria-label="${echapper(etiquette)}">
    ${aire ? `<path d="${aire}" fill="var(--cc, var(--accent))" opacity=".13"/>` : ''}
    ${chemin ? `<path d="${chemin}" fill="none" stroke="var(--cc, var(--accent))" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` : ''}
    ${points}</svg>`;
}

/** Courbe avec repères (Progrès). serie : [{ jour, valeur }], du plus ancien au plus récent */
export function courbe(serie, { hauteur = 160, max = 100, jours } = {}) {
  if (!serie.some(p => p.valeur != null)) return '<p class="doux petit">Pas encore de partie sur cette période.</p>';
  const L = 600, H = hauteur, g = 30, b = 22;
  const n = serie.length;
  const x = i => g + i * (L - g - 6) / Math.max(1, n - 1);
  const y = v => 8 + (1 - v / max) * (H - b - 8);
  let d = '', enCours = false;
  serie.forEach((p, i) => { if (p.valeur == null) { enCours = false; return; } d += (enCours ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.valeur).toFixed(1) + ' '; enCours = true; });
  const pts = serie.map((p, i) => p.valeur == null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(p.valeur).toFixed(1)}" r="${n > 60 ? 1.8 : 3}"><title>${echapper(p.jour)} : ${p.valeur}</title></circle>`).join('');
  const reperes = [0, 50, 100].map(v => `<line x1="${g}" x2="${L - 4}" y1="${y(v)}" y2="${y(v)}"/><text x="${g - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const dates = [0, Math.floor((n - 1) / 2), n - 1].map(i => `<text x="${x(i)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${echapper(court(serie[i].jour))}</text>`).join('');
  return `<svg class="courbe" viewBox="0 0 ${L} ${H}" role="img" aria-label="Scores sur ${jours ?? n} jours">
    <g class="reperes">${reperes}</g><g class="dates">${dates}</g>
    <path d="${d}" fill="none" stroke="var(--cc, var(--accent))" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <g fill="var(--cc, var(--accent))">${pts}</g></svg>`;
}
const court = j => { const [, m, d] = j.split('-'); return `${+d}/${+m}`; };

/** Barres horizontales (réussite par thème) : [{ nom, valeur (0..100), detail }] */
export function barres(liste) {
  if (!liste.length) return '<p class="doux petit">Rien à afficher pour l\'instant.</p>';
  return `<ul class="barres">${liste.map(l => `
    <li><span class="b-nom">${echapper(l.nom)}</span>
      <span class="b-barre"><i style="width:${Math.max(2, l.valeur)}%"></i></span>
      <span class="b-val num">${l.valeur} %</span>${l.detail ? `<small>${echapper(l.detail)}</small>` : ''}</li>`).join('')}</ul>`;
}
