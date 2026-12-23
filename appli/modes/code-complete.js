/* modes/code-complete.js : Complète le code. Un trou « ___ » dans le code, 4 choix.
   Élément : { id, difficulte, langage, consigne, code (avec ___), choix: [4], reponse, explication } */
import { afficherQCM, corrigerQCM, verifierQCM, etiquetteLangage } from './qcm.js';

let nettoyer = null;
export default {
  exemple: { id: 'co-0001', difficulte: 1, langage: 'python', consigne: 'Afficher chaque élément de la liste.', code: 'fruits = ["pomme", "kiwi"]\n___ f in fruits:\n    print(f)', choix: ['for', 'while', 'each', 'loop'], reponse: 0, explication: 'En Python, on parcourt une liste avec « for élément in liste ».' },
  afficher(zone, { element, contenu, repondre }) {
    const d = contenu.donnees;
    nettoyer = afficherQCM(zone, { question: d.consigne ?? 'Que faut-il mettre à la place de ___ ?', consigne: d.consigne ? 'Que faut-il mettre à la place de ___ ?' : '', code: d.code, langage: contenu.langage, choix: d.choix, reponse: d.reponse, choixCode: true, surTitre: etiquetteLangage(contenu.langage) }, { repondre, cle: element.id });
  },
  quitter() { nettoyer?.(); },
  corriger({ contenu, reponse }) { const d = contenu?.donnees; return d ? corrigerQCM({ ...d, question: d.consigne ?? 'Complète le code', code: d.code.replace('___', d.choix[d.reponse]), langage: contenu.langage }, reponse) : ''; },
  verifier(e) {
    if (!e.langage) return '« langage » manquant.';
    if (!e.code || !e.code.includes('___')) return '« code » doit contenir le trou ___.';
    return verifierQCM({ question: 'x', ...e }, { nbChoix: [3, 4] });
  },
};
