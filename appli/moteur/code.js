/* moteur/code.js : affichage du code (police à chasse fixe, numéros de ligne, coloration simple).
   Pas de bibliothèque : une coloration légère suffit pour des extraits de quelques lignes. */
import { echapper } from './outils.js';

const MOTS = {
  js: 'const let var function return if else for while do break continue switch case default new class extends this typeof instanceof in of try catch finally throw async await null undefined true false import export from',
  python: 'def return if elif else for while in not and or is None True False class import from as try except finally raise with lambda pass break continue global yield print len range',
  java: 'public private protected static final void int long double float boolean char String class new return if else for while do break continue switch case default try catch finally throw throws this null true false extends implements interface import package',
  c: 'int long short char float double void unsigned signed const static struct return if else for while do break continue switch case default sizeof NULL include define typedef',
  sql: 'SELECT FROM WHERE AND OR NOT IN IS NULL AS JOIN LEFT RIGHT INNER OUTER ON GROUP BY ORDER HAVING LIMIT OFFSET DISTINCT COUNT SUM AVG MIN MAX INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE PRIMARY KEY REFERENCES DESC ASC BETWEEN LIKE CASE WHEN THEN ELSE END UNION ALL EXISTS INTEGER TEXT REAL',
};
const ENSEMBLES = Object.fromEntries(Object.entries(MOTS).map(([k, v]) => [k, new Set(k === 'sql' ? v.split(' ') : v.split(' '))]));
export const NOMS_LANGAGES = { js: 'JavaScript', python: 'Python', java: 'Java', c: 'C', sql: 'SQL' };

/** Colore une ligne de code (HTML échappé) */
export function colorer(ligne, langage = 'js') {
  const mots = ENSEMBLES[langage] ?? ENSEMBLES.js;
  const commentaire = langage === 'python' ? /^#.*/ : langage === 'sql' ? /^--.*/ : /^(\/\/.*|\/\*.*?\*\/)/;
  let s = '', i = 0;
  while (i < ligne.length) {
    const reste = ligne.slice(i);
    let m;
    if ((m = reste.match(commentaire))) { s += `<span class="c">${echapper(m[0])}</span>`; i += m[0].length; continue; }
    if ((m = reste.match(/^("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`(?:[^`\\]|\\.)*`?)/))) { s += `<span class="s">${echapper(m[0])}</span>`; i += m[0].length; continue; }
    if (ligne[i] === '_' && reste.startsWith('___')) { s += '<span class="trou">___</span>'; i += 3; continue; }
    if ((m = reste.match(/^\d+(\.\d+)?/))) { s += `<span class="nb">${m[0]}</span>`; i += m[0].length; continue; }
    if ((m = reste.match(/^[A-Za-z_$][\w$]*/))) {
      const mot = m[0], apres = ligne.slice(i + mot.length);
      const cle = langage === 'sql' ? mot.toUpperCase() : mot;
      if (mots.has(cle)) s += `<span class="k">${echapper(mot)}</span>`;
      else if (/^\s*\(/.test(apres)) s += `<span class="f">${echapper(mot)}</span>`;
      else s += echapper(mot);
      i += mot.length; continue;
    }
    s += echapper(ligne[i]); i++;
  }
  return s;
}

/** Bloc de code complet. options : { langage, choisies: [n°], cliquable, trou } */
export function blocCode(code, { langage = 'js', choisies = [], cliquable = false, classes = {} } = {}) {
  const lignes = String(code).replace(/\t/g, '  ').split('\n');
  return `<div class="code${cliquable ? ' cliquable' : ''}" role="${cliquable ? 'listbox' : 'group'}" aria-label="Code ${NOMS_LANGAGES[langage] ?? ''}">${lignes.map((l, i) => {
    const n = i + 1;
    const cls = [choisies.includes(n) ? 'choisie' : '', classes[n] ?? ''].join(' ').trim();
    const attrs = cliquable ? ` role="option" tabindex="0" data-ligne="${n}" aria-selected="${choisies.includes(n)}"` : '';
    return `<div class="ligne ${cls}"${attrs}><span class="n">${n}</span><span class="t">${colorer(l, langage) || ' '}</span></div>`;
  }).join('')}</div>`;
}

/** Étiquette du langage */
export const etiquetteLangage = l => l ? `<span class="tag langage">${echapper(NOMS_LANGAGES[l] ?? l)}</span>` : '';
