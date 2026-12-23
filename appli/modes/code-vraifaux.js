/* modes/code-vraifaux.js : Vrai ou faux tech. 10 affirmations rapides.
   Élément : { id, difficulte, langage?, theme?, affirmation, reponse: true|false, explication } */
import { afficherQCM, verifierQCM, etiquetteLangage } from './qcm.js';
import { echapper, html } from '../moteur/outils.js';

let nettoyer = null;
export default {
  exemple: { id: 'vf-0001', difficulte: 1, theme: 'Web', affirmation: 'HTTP 404 signifie que le serveur a planté.', reponse: false, explication: '404 = ressource introuvable. Une erreur du serveur, c\'est 500.' },
  afficher(zone, { element, contenu, repondre }) {
    const d = contenu.donnees;
    nettoyer = afficherQCM(zone, { question: d.affirmation, code: d.code, langage: contenu.langage, choix: ['Vrai', 'Faux'], reponse: d.reponse ? 0 : 1, melanger: false,
      surTitre: contenu.langage ? etiquetteLangage(contenu.langage) : `<span class="tag">${echapper(contenu.theme ?? 'Tech')}</span>` }, { repondre, cle: element.id });
  },
  quitter() { nettoyer?.(); },
  corriger({ contenu, reponse }) {
    const d = contenu?.donnees; if (!d) return '';
    return html`<strong>${echapper(d.affirmation)}</strong><p>C'est <strong>${d.reponse ? 'vrai' : 'faux'}</strong>${reponse.juste ? '' : ' (tu as répondu ' + echapper(reponse.reponse.toLowerCase()) + ')'}.</p>${d.explication ? `<p class="explication">${echapper(d.explication)}</p>` : ''}`;
  },
  verifier(e) {
    if (!e.affirmation) return '« affirmation » manquante.';
    if (typeof e.reponse !== 'boolean') return '« reponse » doit valoir true ou false.';
    return null;
  },
};
