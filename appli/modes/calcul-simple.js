/* modes/calcul-simple.js : calcul mental simple chronométré (60 s) : les 4 opérations, sans palier.
   Additions et soustractions jusqu'à 100, tables de 2 à 10 et divisions qui tombent juste. */
import calcul, { afficherCalcul, scoreCalcul, corrigerCalcul } from './calcul.js';
import { entre, auHasard, pluriel } from '../moteur/outils.js';

const OBJECTIF = 25;
export function generer(a = Math.random) {
  const e = (min, max) => entre(min, max, a);
  switch (auHasard(['+', '-', '×', '÷'], a)) {
    case '+': { const p = e(2, 60), q = e(2, 40); return { q: `${p} + ${q}`, r: p + q }; }
    case '-': { const p = e(10, 100), q = e(2, p - 1); return { q: `${p} - ${q}`, r: p - q }; }
    case '×': { const p = e(2, 10), q = e(2, 10); return { q: `${p} × ${q}`, r: p * q }; }
    default: { const p = e(2, 10), q = e(2, 10); return { q: `${p * q} ÷ ${p}`, r: q }; }
  }
}

export default {
  preparer(api) { return Array.from({ length: 150 }, () => generer(api.alea)); },
  afficher: afficherCalcul,
  quitter() { calcul.quitter(); },
  score: scoreCalcul(OBJECTIF),
  corriger: corrigerCalcul,
  bilan(partie) {
    const faux = partie.total - partie.bonnes;
    return `${pluriel(partie.bonnes, 'bon calcul', 'bons calculs')} en 60 s${faux ? ', ' + pluriel(faux, 'erreur') : ''} (objectif ${OBJECTIF})`;
  },
};
