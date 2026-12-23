/* modes/qcm.js : affichage commun des questions à choix (Culture G, Sortie du programme, Complète le code,
   Vrai ou faux). Les choix sont mélangés (toujours de la même façon pour une question donnée). */
import { retour } from '../moteur/jeu.js';
import { blocCode, etiquetteLangage } from '../moteur/code.js';
import { echapper, html, hasard, melanger } from '../moteur/outils.js';

/** q : { question, consigne?, code?, langage?, choix: [textes], reponse: index, melanger? } */
export function afficherQCM(zone, q, { repondre, cle }) {
  const ordre = q.melanger === false ? q.choix.map((_, i) => i) : melanger(q.choix.map((_, i) => i), hasard('choix|' + cle));
  zone.innerHTML = html`
    <div class="question">
      ${q.surTitre ? `<div class="sur-question">${q.surTitre}</div>` : ''}
      <h2>${echapper(q.question)}</h2>
      ${q.consigne ? `<p class="consigne">${echapper(q.consigne)}</p>` : ''}
      ${q.code ? blocCode(q.code, { langage: q.langage }) : ''}
    </div>
    <div class="choix-liste ${q.choix.length === 2 ? 'deux' : ''} ${q.choixCode ? 'choix-code' : ''}" role="group" aria-label="Réponses">
      ${ordre.map((i, k) => html`<button type="button" class="choix-btn" data-i="${i}"><span class="touche">${k + 1}</span><span class="choix-txt">${echapper(q.choix[i])}</span></button>`)}
    </div>`;
  const boutons = [...zone.querySelectorAll('.choix-btn')];
  let fait = false;
  function choisir(i) {
    if (fait) return;
    fait = true;
    document.removeEventListener('keydown', clavier);
    const juste = i === q.reponse;
    boutons.forEach(b => {
      b.disabled = true;
      const n = +b.dataset.i;
      if (n === q.reponse) b.classList.add('bonne');
      else if (n === i) b.classList.add('mauvaise');
    });
    retour(zone, { juste, texte: juste ? 'Bonne réponse' : html`Réponse : <strong>${echapper(q.choix[q.reponse])}</strong>` },
      () => repondre({ juste, reponse: q.choix[i] ?? '' }));
  }
  boutons.forEach(b => b.onclick = () => choisir(+b.dataset.i));
  const clavier = e => { const n = +e.key; if (n >= 1 && n <= ordre.length && !e.target.closest('input,textarea')) choisir(ordre[n - 1]); };
  document.addEventListener('keydown', clavier);
  return () => document.removeEventListener('keydown', clavier);
}

/** Ligne de correction commune */
export function corrigerQCM({ question, choix, reponse, explication, code, langage }, r) {
  return html`
    <strong>${echapper(question)}</strong>
    ${code ? `<details><summary>Voir le code</summary>${blocCode(code, { langage })}</details>` : ''}
    <p>${r.juste ? '' : html`Ta réponse : <span class="barre">${echapper(r.reponse || '—')}</span> · `}Bonne réponse : <strong>${echapper(choix[reponse])}</strong></p>
    ${explication ? `<p class="explication">${echapper(explication)}</p>` : ''}`;
}

/** Vérification commune d'un élément de QCM à l'import */
export function verifierQCM(e, { nbChoix = [2, 3, 4, 5], champQuestion = 'question' } = {}) {
  if (!e[champQuestion] || typeof e[champQuestion] !== 'string') return `« ${champQuestion} » manquant.`;
  if (!Array.isArray(e.choix) || !nbChoix.includes(e.choix.length)) return `« choix » doit être une liste de ${nbChoix.join(' ou ')} textes.`;
  if (e.choix.some(c => typeof c !== 'string' || !c.trim())) return 'un des choix est vide.';
  if (new Set(e.choix).size !== e.choix.length) return 'deux choix identiques.';
  if (!Number.isInteger(e.reponse) || e.reponse < 0 || e.reponse >= e.choix.length) return '« reponse » doit être le numéro du bon choix (0 pour le premier).';
  return null;
}

export { etiquetteLangage };
