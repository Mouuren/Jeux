/* modes/code-sortie.js : Sortie du programme. Que va afficher ce code ? 4 choix.
   Élément : { id, difficulte, langage, code, choix: [4 sorties], reponse, explication, question? } */
import { afficherQCM, corrigerQCM, verifierQCM, etiquetteLangage } from './qcm.js';

let nettoyer = null;
export default {
  exemple: { id: 'so-0001', difficulte: 1, langage: 'js', code: 'let a = [1, 2, 3];\nconsole.log(a.length * 2);', choix: ['6', '3', '123123', 'undefined'], reponse: 0, explication: 'a.length vaut 3, donc 3 × 2 = 6.' },
  afficher(zone, { element, contenu, repondre }) {
    const d = contenu.donnees;
    nettoyer = afficherQCM(zone, { question: d.question ?? 'Qu\'affiche ce programme ?', code: d.code, langage: contenu.langage, choix: d.choix, reponse: d.reponse, choixCode: true, surTitre: etiquetteLangage(contenu.langage) }, { repondre, cle: element.id });
  },
  quitter() { nettoyer?.(); },
  corriger({ contenu, reponse }) { const d = contenu?.donnees; return d ? corrigerQCM({ ...d, question: d.question ?? 'Qu\'affiche ce programme ?', langage: contenu.langage }, reponse) : ''; },
  verifier(e) {
    if (!e.langage) return '« langage » manquant (js, python, java, sql, c).';
    if (!e.code) return '« code » manquant.';
    return verifierQCM({ question: 'x', ...e }, { nbChoix: [3, 4] });
  },
};
