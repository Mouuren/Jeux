/* modes/calcul.js : calcul mental chronométré, 60 secondes, 10 paliers.
   Les calculs sont générés par l'appli (pas d'import) et gardés dans la partie : les mêmes sur le PC et le téléphone.
   Plus de 90 % de réussite : palier suivant ; moins de 60 % : palier précédent.
   Score sur 100 = bonnes réponses par rapport à l'objectif du palier. */
import { echapper, html, entre, auHasard, pluriel } from '../moteur/outils.js';

export const PALIERS = [
  null,
  'Additions et soustractions jusqu\'à 10',
  'Additions et soustractions jusqu\'à 30',
  'Additions et soustractions à 2 chiffres',
  'Tables de multiplication et divisions simples',
  'Multiplications par un nombre à 2 chiffres',
  'Nombres à 3 chiffres',
  'Multiplications à 2 chiffres et pourcentages simples',
  'Pourcentages et carrés',
  'Priorités des opérations',
  'Décimaux, puissances et pourcentages',
];
const OBJECTIF = [0, 30, 26, 22, 22, 18, 16, 12, 12, 10, 10];
const NB = 150;                                   // largement assez pour 60 secondes

const x = '×', d = '÷';
const nombre = n => String(n).replace('.', ',');
const arrondi = n => Math.round(n * 100) / 100;

export function generer(palier, a = Math.random) {
  const e = (min, max) => entre(min, max, a);
  const op = liste => auHasard(liste, a);
  switch (palier) {
    case 1: { const s = op(['+', '-']); if (s === '+') { const p = e(1, 9), q = e(1, 10 - p > 0 ? 10 - p : 1); return { q: `${p} + ${q}`, r: p + q }; } const p = e(2, 10), q = e(1, p); return { q: `${p} - ${q}`, r: p - q }; }
    case 2: { const s = op(['+', '-']); if (s === '+') { const p = e(5, 25), q = e(2, 9); return { q: `${p} + ${q}`, r: p + q }; } const p = e(10, 30), q = e(2, 9); return { q: `${p} - ${q}`, r: p - q }; }
    case 3: { const s = op(['+', '-']); const p = e(12, 89), q = e(11, 89); return s === '+' ? { q: `${p} + ${q}`, r: p + q } : { q: `${Math.max(p, q)} - ${Math.min(p, q)}`, r: Math.abs(p - q) }; }
    case 4: { const p = e(2, 9), q = e(2, 10); return op(['x', 'x', 'd']) === 'x' ? { q: `${p} ${x} ${q}`, r: p * q } : { q: `${p * q} ${d} ${p}`, r: q }; }
    case 5: { const k = op(['x', 'd', 'a']); if (k === 'x') { const p = e(11, 19), q = e(2, 9); return { q: `${p} ${x} ${q}`, r: p * q }; } if (k === 'd') { const p = e(3, 9), q = e(11, 25); return { q: `${p * q} ${d} ${p}`, r: q }; } const p = e(25, 99), q = e(25, 99); return { q: `${p} + ${q}`, r: p + q }; }
    case 6: { const k = op(['+', '-', 'x']); if (k === 'x') { const p = e(12, 49), q = e(3, 9); return { q: `${p} ${x} ${q}`, r: p * q }; } const p = e(120, 899), q = e(105, 499); return k === '+' ? { q: `${p} + ${q}`, r: p + q } : { q: `${Math.max(p, q)} - ${Math.min(p, q)}`, r: Math.abs(p - q) }; }
    case 7: { if (op([0, 1]) === 0) { const p = e(11, 25), q = e(11, 25); return { q: `${p} ${x} ${q}`, r: p * q }; } const pc = op([10, 25, 50]); const base = pc === 25 ? e(2, 40) * 4 : pc === 50 ? e(2, 99) * 2 : e(2, 99) * 10; return { q: `${pc} % de ${base}`, r: base * pc / 100 }; }
    case 8: { if (op([0, 1, 1]) === 0) { const p = e(11, 20); return { q: `${p}²`, r: p * p }; } const pc = op([5, 15, 20, 30, 75]); const base = e(2, 40) * 20; return { q: `${pc} % de ${base}`, r: base * pc / 100 }; }
    case 9: { const k = op([0, 1, 2]); const p = e(2, 30), q = e(2, 9), r = e(2, 9);
      if (k === 0) return { q: `${p} + ${q} ${x} ${r}`, r: p + q * r };
      if (k === 1) { const s = e(2, q * r); return { q: `${q} ${x} ${r} - ${s}`, r: q * r - s }; }
      const m = e(12, 99); return { q: `${m * q} ${d} ${q}`, r: m }; }
    default: { const k = op([0, 1, 2, 3]);
      if (k === 0) { const p = e(2, 12); return { q: `2^${p}`, r: 2 ** p }; }
      if (k === 1) { const p = e(2, 40) / 2, q = e(2, 9); return { q: `${nombre(p)} ${x} ${q}`, r: arrondi(p * q) }; }
      if (k === 2) { const pc = op([12, 15, 35, 45, 60]); const base = e(1, 30) * 20; return { q: `${pc} % de ${base}`, r: arrondi(base * pc / 100) }; }
      const p = e(11, 30); return { q: `${p}²`, r: p * p }; }
  }
}

/** Écran commun aux deux modes de calcul (pavé numérique, saisie au clavier sur PC) */
let nettoyer = null;
export function afficherCalcul(zone, { element, repondre }) {
  zone.innerHTML = html`
    <div class="calcul">
      <div class="calc-q num" aria-live="polite">${echapper(element.q)} =</div>
      <div class="calc-r num" id="calc-r" aria-label="Ta réponse"><span></span><i class="curseur"></i></div>
      <div class="calc-flash" id="calc-flash" aria-live="polite"></div>
      <div class="pave" role="group" aria-label="Pavé numérique">
        ${['7', '8', '9', '4', '5', '6', '1', '2', '3', ',', '0', '⌫'].map(t => `<button type="button" class="touche-pave" data-t="${t}" aria-label="${t === '⌫' ? 'Effacer' : t}">${t}</button>`).join('')}
        <button type="button" class="touche-pave ok" data-t="ok">OK</button>
      </div>
    </div>`;
  const aff = zone.querySelector('#calc-r span');
  let saisie = '';
  const attendu = String(element.r).replace('.', ',');
  const valider = () => {
    if (!saisie) return;
    const juste = saisie.replace(/,$/, '') === attendu;
    flash(zone, juste, attendu);
    repondre({ juste, reponse: `${element.q} = ${saisie}` });
  };
  const taper = t => {
    if (t === 'ok') return valider();
    if (t === '⌫') saisie = saisie.slice(0, -1);
    else if (t === ',' ) { if (!saisie.includes(',') && saisie) saisie += ','; }
    else if (saisie.length < 8) saisie += t;
    aff.textContent = saisie;
    if (saisie === attendu) { flash(zone, true); repondre({ juste: true, reponse: `${element.q} = ${saisie}` }); }   // juste : pas besoin d'appuyer sur OK
  };
  zone.querySelector('.pave').onclick = e => { const b = e.target.closest('[data-t]'); if (b) taper(b.dataset.t); };
  nettoyer?.();
  const clavier = e => {
    if (/^\d$/.test(e.key)) taper(e.key);
    else if (e.key === ',' || e.key === '.') taper(',');
    else if (e.key === 'Backspace') taper('⌫');
    else if (e.key === 'Enter') { e.preventDefault(); taper('ok'); }
  };
  document.addEventListener('keydown', clavier);
  nettoyer = () => document.removeEventListener('keydown', clavier);
}
function flash(zone, juste, attendu) {
  // L'élément est remplacé tout de suite par le calcul suivant : on garde le retour sur l'écran de jeu
  const ecran = zone.closest('.jeu-ecran');
  ecran?.querySelector('.calc-retour')?.remove();
  const f = document.createElement('div');
  f.className = 'calc-retour ' + (juste ? 'ok' : 'ko');
  f.textContent = juste ? '✓' : '✗ ' + attendu;
  ecran?.appendChild(f);
  setTimeout(() => f.remove(), 700);
}

export function scoreCalcul(objectif) {
  return partie => {
    const bonnes = partie.reponses.filter(r => r.juste).length;
    return { score: Math.min(100, Math.round(bonnes * 100 / objectif)), bonnes, total: partie.reponses.length };
  };
}
export function corrigerCalcul({ element, reponse }) {
  return reponse.juste ? `<span class="num">${echapper(element.q)} = ${echapper(nombre(element.r))}</span>`
    : `<span class="num">${echapper(element.q)} = <strong>${echapper(nombre(element.r))}</strong></span> <small>(tu as tapé ${echapper(reponse.reponse.split('= ').pop())})</small>`;
}

const palierDe = p => Math.min(10, Math.max(1, +p.niveaux.calcul || 1));

export default {
  niveau: p => palierDe(p),
  preparer(api) {
    const palier = palierDe(api.parametres);
    return Array.from({ length: NB }, () => generer(palier, api.alea));
  },
  afficher: afficherCalcul,
  quitter() { nettoyer?.(); nettoyer = null; },
  score(partie) { return scoreCalcul(OBJECTIF[+partie.niveau || 1])(partie); },
  corriger: corrigerCalcul,
  bilan(partie) {
    const faux = partie.total - partie.bonnes;
    return `${pluriel(partie.bonnes, 'bon calcul', 'bons calculs')} en 60 s${faux ? ', ' + pluriel(faux, 'erreur') : ''} · palier ${partie.niveau} (objectif ${OBJECTIF[+partie.niveau || 1]})`;
  },
  progression(partie, p) {
    const palier = palierDe(p);
    const n = partie.reponses.length;
    if (n < 6) return null;
    const taux = partie.bonnes / n;
    if (taux > .9 && palier < 10) { partie.palierChange = palier + 1; return { calcul: palier + 1 }; }
    if (taux < .6 && palier > 1) { partie.palierChange = palier - 1; return { calcul: palier - 1 }; }
    return null;
  },
  apresPartie(partie) {
    if (!partie.palierChange) return '';
    const monte = partie.palierChange > +partie.niveau;
    return `<div class="carte avancement"><strong class="${monte ? 'monte' : ''}">${monte ? 'Palier suivant débloqué' : 'On revient au palier précédent'} : palier ${partie.palierChange}</strong><small class="doux">${echapper(PALIERS[partie.palierChange])}</small></div>`;
  },
};
