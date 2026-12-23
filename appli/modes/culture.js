/* modes/culture.js : Culture G, questions à 4 choix par thème, explication à la correction.
   Élément importé : { id, difficulte, theme, question, choix: [4 textes], reponse: 0..3, explication } */
import { afficherQCM, corrigerQCM, verifierQCM } from './qcm.js';
import { echapper } from '../moteur/outils.js';

let nettoyer = null;
export default {
  exemple: { id: 'cg-0001', difficulte: 1, theme: 'Géographie', question: 'Quelle est la capitale de l\'Australie ?', choix: ['Sydney', 'Canberra', 'Melbourne', 'Perth'], reponse: 1, explication: 'Canberra a été choisie en 1908 comme compromis entre Sydney et Melbourne.' },
  afficher(zone, { element, contenu, repondre }) {
    const d = contenu.donnees;
    nettoyer = afficherQCM(zone, { ...d, surTitre: `<span class="tag">${echapper(contenu.theme ?? 'Culture G')}</span>` }, { repondre, cle: element.id });
  },
  quitter() { nettoyer?.(); },
  corriger({ contenu, reponse }) { return contenu ? corrigerQCM(contenu.donnees, reponse) : ''; },
  verifier(e) {
    if (!e.theme) return '« theme » manquant (ex. Histoire, Sciences, Géographie).';
    return verifierQCM(e, { nbChoix: [4] });
  },
};
