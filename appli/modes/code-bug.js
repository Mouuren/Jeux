/* modes/code-bug.js : Trouve le bug. Tu touches la ligne fautive, puis l'explication s'affiche.
   Élément : { id, difficulte, langage, question?, code, ligne: n° (ou [n°, n°]), correction?, explication } */
import { retour } from '../moteur/jeu.js';
import { blocCode, etiquetteLangage } from '../moteur/code.js';
import { echapper, html } from '../moteur/outils.js';

const lignesBug = d => [].concat(d.ligne).map(Number);
export default {
  exemple: { id: 'bu-0001', difficulte: 1, langage: 'js', question: 'La fonction doit renvoyer la moyenne des notes.', code: 'function moyenne(notes) {\n  let total = 0;\n  for (let i = 0; i <= notes.length; i++) {\n    total += notes[i];\n  }\n  return total / notes.length;\n}', ligne: 3, correction: 'for (let i = 0; i < notes.length; i++) {', explication: 'Avec <=, la boucle lit notes[notes.length], qui vaut undefined : le total devient NaN.' },
  afficher(zone, { contenu, repondre }) {
    const d = contenu.donnees, bonnes = lignesBug(d);
    zone.innerHTML = html`
      <div class="question">
        <div class="sur-question">${etiquetteLangage(contenu.langage)}</div>
        <h2>${echapper(d.question ?? 'Où est le bug ?')}</h2>
        <p class="consigne">Touche la ligne qui contient le bug.</p>
        <div id="bug-code">${blocCode(d.code, { langage: contenu.langage, cliquable: true })}</div>
        <p class="indice-ligne doux petit" id="bug-choix" aria-live="polite">Aucune ligne choisie</p>
      </div>
      <div class="jeu-pied"><button type="button" class="btn grand" id="bug-valider" disabled>Valider</button></div>`;
    let choisie = null, fait = false;
    const code = zone.querySelector('#bug-code');
    const choisir = li => {
      if (fait || !li) return;
      choisie = +li.dataset.ligne;
      code.querySelectorAll('.ligne').forEach(l => { l.classList.toggle('choisie', l === li); l.setAttribute('aria-selected', l === li); });
      zone.querySelector('#bug-choix').textContent = `Ligne ${choisie} choisie`;
      zone.querySelector('#bug-valider').disabled = false;
    };
    code.onclick = e => choisir(e.target.closest('[data-ligne]'));
    code.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisir(e.target.closest('[data-ligne]')); } };
    zone.querySelector('#bug-valider').onclick = e => {
      if (fait || choisie == null) return;
      fait = true;
      e.currentTarget.parentElement.remove();
      const juste = bonnes.includes(choisie);
      code.querySelectorAll('.ligne').forEach(l => {
        const n = +l.dataset.ligne;
        if (bonnes.includes(n)) l.classList.add('bonne');
        else if (n === choisie) l.classList.add('mauvaise');
      });
      retour(zone.querySelector('.question'), { juste, auto: 0, texte: html`${juste ? 'Bien vu.' : `Le bug était ligne ${bonnes.join(' et ')}.`}
        ${d.correction ? `<div class="correction-ligne">${blocCode(d.correction, { langage: contenu.langage })}</div>` : ''}
        ${d.explication ? `<p>${echapper(d.explication)}</p>` : ''}` }, () => repondre({ juste, reponse: 'ligne ' + choisie }));
    };
  },
  corriger({ contenu, reponse }) {
    const d = contenu?.donnees; if (!d) return '';
    return html`<strong>${echapper(d.question ?? 'Trouve le bug')}</strong>
      <p>Bug ligne ${lignesBug(d).join(' et ')}${reponse.juste ? '' : ` (tu as choisi la ${echapper(reponse.reponse)})`}.</p>
      ${d.correction ? blocCode(d.correction, { langage: contenu.langage }) : ''}
      ${d.explication ? `<p class="explication">${echapper(d.explication)}</p>` : ''}`;
  },
  verifier(e) {
    if (!e.langage) return '« langage » manquant.';
    if (!e.code) return '« code » manquant.';
    const n = e.code.split('\n').length;
    const l = [].concat(e.ligne);
    if (!l.length || l.some(x => !Number.isInteger(x) || x < 1 || x > n)) return `« ligne » doit être un numéro de ligne entre 1 et ${n}.`;
    return null;
  },
};
