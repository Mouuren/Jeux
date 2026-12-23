/* modes/code-ordre.js : Remets les lignes dans l'ordre. Touche les lignes dans le bon ordre pour construire
   le programme (touche une ligne placée pour la retirer).
   Élément : { id, difficulte, langage, consigne, lignes: [lignes dans le bon ordre], autres?: [[autre ordre accepté]], explication? } */
import { retour } from '../moteur/jeu.js';
import { colorer, etiquetteLangage, blocCode } from '../moteur/code.js';
import { echapper, html, hasard, melanger } from '../moteur/outils.js';

export default {
  exemple: { id: 'or-0001', difficulte: 1, langage: 'python', consigne: 'Afficher les nombres pairs de 0 à 8.', lignes: ['for i in range(10):', '    if i % 2 == 0:', '        print(i)'], explication: 'La boucle parcourt 0 à 9, le if garde les pairs.' },
  afficher(zone, { element, contenu, repondre }) {
    const d = contenu.donnees, L = contenu.langage;
    let ordre = melanger(d.lignes.map((_, i) => i), hasard('ordre|' + element.id));
    if (ordre.every((v, i) => v === i) && ordre.length > 1) ordre = [...ordre.slice(1), ordre[0]];
    const place = [];
    zone.innerHTML = html`
      <div class="question ordre">
        <div class="sur-question">${etiquetteLangage(L)}</div>
        <h2>${echapper(d.consigne)}</h2>
        <p class="consigne">Touche les lignes dans le bon ordre.</p>
        <div class="code programme" id="or-prog" aria-label="Ton programme"></div>
        <div class="or-a-placer" id="or-reste" role="group" aria-label="Lignes à placer"></div>
      </div>
      <div class="jeu-pied"><button type="button" class="btn grand" id="or-valider" disabled>Valider</button></div>`;
    const prog = zone.querySelector('#or-prog'), reste = zone.querySelector('#or-reste');
    let fait = false;
    const ligneHTML = (i, n) => `<button type="button" class="ligne-ordre" data-i="${i}">${n ? `<span class="n">${n}</span>` : ''}<span class="t">${colorer(d.lignes[i].replace(/^\s+/, s => '\u00a0'.repeat(s.length)), L)}</span></button>`;
    const dessiner = () => {
      prog.innerHTML = place.length ? place.map((i, k) => ligneHTML(i, k + 1)).join('') : '<p class="vide-prog">Ton programme apparaît ici.</p>';
      reste.innerHTML = ordre.filter(i => !place.includes(i)).map(i => ligneHTML(i)).join('');
      zone.querySelector('#or-valider').disabled = place.length !== d.lignes.length;
    };
    dessiner();
    reste.onclick = e => { const b = e.target.closest('[data-i]'); if (b && !fait) { place.push(+b.dataset.i); dessiner(); } };
    prog.onclick = e => { const b = e.target.closest('[data-i]'); if (b && !fait) { place.splice(place.indexOf(+b.dataset.i), 1); dessiner(); } };
    zone.querySelector('#or-valider').onclick = e => {
      if (fait) return;
      fait = true;
      e.currentTarget.parentElement.remove();
      const tape = place.map(i => d.lignes[i]);
      const acceptes = [d.lignes, ...(d.autres ?? [])];
      const juste = acceptes.some(a => a.length === tape.length && a.every((l, k) => l.trim() === tape[k].trim()));
      prog.querySelectorAll('.ligne-ordre').forEach((b, k) => { b.disabled = true; b.classList.add(d.lignes[k].trim() === tape[k].trim() ? 'bonne' : 'mauvaise'); });
      retour(zone.querySelector('.question'), { juste, auto: 0, texte: html`${juste ? 'Programme correct.' : 'Le bon ordre :'}
        ${juste ? '' : blocCode(d.lignes.join('\n'), { langage: L })}${d.explication ? `<p>${echapper(d.explication)}</p>` : ''}` },
        () => repondre({ juste, reponse: place.map(i => i + 1).join(',') }));
    };
  },
  corriger({ contenu, reponse }) {
    const d = contenu?.donnees; if (!d) return '';
    return html`<strong>${echapper(d.consigne)}</strong>${reponse.juste ? '' : blocCode(d.lignes.join('\n'), { langage: contenu.langage })}
      ${d.explication ? `<p class="explication">${echapper(d.explication)}</p>` : ''}`;
  },
  verifier(e) {
    if (!e.langage) return '« langage » manquant.';
    if (!e.consigne) return '« consigne » manquante.';
    if (!Array.isArray(e.lignes) || e.lignes.length < 3 || e.lignes.length > 12) return '« lignes » doit contenir de 3 à 12 lignes.';
    return null;
  },
};
