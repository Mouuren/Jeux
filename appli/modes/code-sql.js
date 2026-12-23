/* modes/code-sql.js : SQL express. Écris la requête qui donne le résultat affiché, sur une mini base.
   La requête s'exécute dans le navigateur (sql.js, SQLite compilé en WebAssembly, gratuit et hors ligne),
   puis son résultat est comparé à celui de la solution (l'ordre des lignes compte seulement si la solution a un ORDER BY).
   Élément : { id, difficulte, theme?, consigne, base: "CREATE TABLE …; INSERT …;", solution: "SELECT …", explication? } */
import { retour } from '../moteur/jeu.js';
import { blocCode } from '../moteur/code.js';
import { echapper, html } from '../moteur/outils.js';

let SQL = null;
export async function chargerSQL() {
  if (SQL) return SQL;
  if (!window.initSqlJs) {
    await new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = new URL('../lib/sql-wasm.js', import.meta.url).href;
      s.onload = ok; s.onerror = () => ko(new Error('sql.js n\'a pas pu être chargé.'));
      document.head.appendChild(s);
    });
  }
  SQL = await window.initSqlJs({ locateFile: f => new URL('../lib/' + f, import.meta.url).href });
  return SQL;
}

/** Exécute et renvoie le dernier résultat : { colonnes, lignes } */
export function executer(db, requete) {
  const r = db.exec(requete);
  const dernier = r[r.length - 1];
  return dernier ? { colonnes: dernier.columns, lignes: dernier.values } : { colonnes: [], lignes: [] };
}
const norm = v => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v).trim();
export function memeResultat(a, b, ordonne) {
  if (a.colonnes.length !== b.colonnes.length || a.lignes.length !== b.lignes.length) return false;
  const la = a.lignes.map(l => l.map(norm).join('\u0001')), lb = b.lignes.map(l => l.map(norm).join('\u0001'));
  if (ordonne) return la.every((x, i) => x === lb[i]);
  return la.slice().sort().join('\u0002') === lb.slice().sort().join('\u0002');
}

function tableHTML({ colonnes, lignes }, { max = 50, titre = '' } = {}) {
  if (!colonnes.length) return '<p class="doux petit">Aucune ligne.</p>';
  return html`<div class="table-sql">${titre ? `<div class="ts-titre">${titre}</div>` : ''}<table>
    <thead><tr>${colonnes.map(c => `<th>${echapper(c)}</th>`)}</tr></thead>
    <tbody>${lignes.slice(0, max).map(l => `<tr>${l.map(v => `<td>${v === null ? '<em>NULL</em>' : echapper(v)}</td>`).join('')}</tr>`)}</tbody></table>
    ${lignes.length > max ? `<small class="doux">… et ${lignes.length - max} autres lignes</small>` : ''}${!lignes.length ? '<small class="doux">Aucune ligne</small>' : ''}</div>`;
}

let db = null;
export default {
  exemple: { id: 'sq-0001', difficulte: 1, theme: 'Films', consigne: 'Les titres des films sortis après 2010.', base: 'CREATE TABLE films (id INTEGER PRIMARY KEY, titre TEXT, annee INTEGER);\nINSERT INTO films VALUES (1, \'Inception\', 2010), (2, \'Interstellar\', 2014), (3, \'Dune\', 2021), (4, \'Matrix\', 1999);', solution: 'SELECT titre FROM films WHERE annee > 2010;', explication: 'WHERE filtre les lignes ; > 2010 exclut 2010.' },
  async afficher(zone, { contenu, repondre }) {
    const d = contenu.donnees;
    zone.innerHTML = '<div class="etat-vide"><div class="squelette" style="width:70%;height:20px"></div><p>Préparation de la mini base…</p></div>';
    let S;
    try { S = await chargerSQL(); } catch (e) { zone.innerHTML = `<div class="etat-vide"><strong>SQL indisponible</strong><p>${echapper(e.message)}</p></div><div class="jeu-pied"><button class="btn grand" id="sq-passer">Passer</button></div>`; zone.querySelector('#sq-passer').onclick = () => repondre({ juste: false, reponse: '(sql.js indisponible)' }); return; }
    db?.close();
    db = new S.Database();
    db.run(d.base);
    const attendu = executer(db, d.solution);
    const ordonne = /order\s+by/i.test(d.solution);
    const tables = executer(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").lignes.map(l => l[0]);
    const apercu = tables.map(t => {
      const n = executer(db, `SELECT COUNT(*) FROM "${t}"`).lignes[0][0];
      return tableHTML(executer(db, `SELECT * FROM "${t}" LIMIT 8`), { max: 8, titre: `${echapper(t)} <small>(${n} lignes)</small>` });
    }).join('');
    zone.innerHTML = html`
      <div class="question sql">
        <div class="sur-question"><span class="tag langage">SQL</span>${contenu.theme ? `<span class="tag">${echapper(contenu.theme)}</span>` : ''}</div>
        <h2>${echapper(d.consigne)}</h2>
        <details class="sql-tables" open><summary>La mini base (${tables.length} table${tables.length > 1 ? 's' : ''})</summary><div class="sql-apercu">${apercu}</div></details>
        <div class="sql-attendu"><h3>Résultat attendu</h3>${tableHTML(attendu, { max: 12 })}</div>
        <label class="champ"><span>Ta requête</span>
          <textarea class="saisie-code" id="sq-req" rows="4" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="SELECT …"></textarea></label>
        <div id="sq-resultat" aria-live="polite"></div>
      </div>
      <div class="jeu-pied">
        <button type="button" class="btn discret" id="sq-passer">Je passe</button>
        <button type="button" class="btn secondaire grand" id="sq-exec">Exécuter</button>
        <button type="button" class="btn grand" id="sq-valider">Valider</button>
      </div>`;
    const $ = s => zone.querySelector(s);
    const champ = $('#sq-req');
    const essayer = () => {
      const req = champ.value.trim();
      if (!req) return null;
      if (!/^\s*(with|select)\b/i.test(req)) { $('#sq-resultat').innerHTML = '<p class="erreur-sql">Seules les requêtes SELECT sont acceptées ici.</p>'; return null; }
      try {
        const r = executer(db, req);
        $('#sq-resultat').innerHTML = `<h3>Ton résultat</h3>${tableHTML(r, { max: 12 })}`;
        return r;
      } catch (e) { $('#sq-resultat').innerHTML = `<p class="erreur-sql">${echapper(e.message)}</p>`; return null; }
    };
    let fait = false;
    const finir = (juste, req) => {
      if (fait) return;
      fait = true;
      zone.querySelector('.jeu-pied').remove();
      champ.disabled = true;
      retour(zone.querySelector('.question'), { juste, auto: 0, texte: html`${juste ? 'Requête correcte.' : 'Une solution :'}
        ${blocCode(d.solution, { langage: 'sql' })}${d.explication ? `<p>${echapper(d.explication)}</p>` : ''}` },
        () => repondre({ juste, reponse: req }));
    };
    $('#sq-exec').onclick = essayer;
    champ.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); essayer(); } };
    $('#sq-valider').onclick = () => {
      const r = essayer();
      if (!r) { if (!champ.value.trim()) champ.focus(); return; }
      finir(memeResultat(r, attendu, ordonne), champ.value.trim());
    };
    $('#sq-passer').onclick = () => finir(false, '');
  },
  quitter() { db?.close(); db = null; },
  corriger({ contenu, reponse }) {
    const d = contenu?.donnees; if (!d) return '';
    return html`<strong>${echapper(d.consigne)}</strong>
      ${reponse.reponse && !reponse.juste ? `<p>Ta requête :</p>${blocCode(reponse.reponse, { langage: 'sql' })}` : ''}
      <p>${reponse.juste ? 'Ta requête donnait le bon résultat. ' : ''}Une solution :</p>${blocCode(d.solution, { langage: 'sql' })}
      ${d.explication ? `<p class="explication">${echapper(d.explication)}</p>` : ''}`;
  },
  verifier(e) {
    for (const k of ['consigne', 'base', 'solution']) if (!e[k] || typeof e[k] !== 'string') return `« ${k} » manquant.`;
    if (!/create\s+table/i.test(e.base)) return '« base » doit créer au moins une table (CREATE TABLE).';
    if (!/^\s*(with|select)\b/i.test(e.solution)) return '« solution » doit être une requête SELECT.';
    return null;
  },
};
