/* modes/code-defi.js : Défi du jour. Un petit problème : tu écris ta solution (ou tu y réfléchis),
   puis tu la compares à la solution proposée et tu dis si tu l'avais (pas d'exécution de code).
   Je l'avais = 1 point, Presque = ½ point, Raté = 0.
   Élément : { id, difficulte, langage, titre, enonce, exemple?, indice?, solution, explication? } */
import { blocCode, etiquetteLangage } from '../moteur/code.js';
import { echapper, html } from '../moteur/outils.js';

export default {
  exemple: { id: 'de-0001', difficulte: 1, langage: 'js', titre: 'Inverser un mot', enonce: 'Écris une fonction inverser(mot) qui renvoie le mot à l\'envers.', exemple: 'inverser("code") → "edoc"', indice: 'Une chaîne peut devenir un tableau avec split("").', solution: 'function inverser(mot) {\n  return mot.split("").reverse().join("");\n}', explication: 'split("") découpe en lettres, reverse() inverse le tableau, join("") recolle.' },
  afficher(zone, { contenu, repondre }) {
    const d = contenu.donnees;
    zone.innerHTML = html`
      <div class="question defi">
        <div class="sur-question">${etiquetteLangage(contenu.langage)}<span class="tag">Difficulté ${contenu.difficulte}/3</span></div>
        <h2>${echapper(d.titre)}</h2>
        <p class="enonce">${echapper(d.enonce)}</p>
        ${d.exemple ? `<div class="exemple-code">${blocCode(d.exemple, { langage: contenu.langage })}</div>` : ''}
        <label class="champ"><span>Ta solution (pour toi, rien n'est exécuté)</span>
          <textarea class="saisie-code" rows="7" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="Écris ici, ou réfléchis de tête…"></textarea></label>
        <div class="rangee-boutons">
          ${d.indice ? '<button type="button" class="btn discret" id="defi-indice">Un indice</button>' : ''}
          <button type="button" class="btn grand" id="defi-voir">Voir la solution</button>
        </div>
        <p class="indice" id="defi-indice-txt" hidden>${echapper(d.indice ?? '')}</p>
        <div id="defi-solution" hidden>
          <h3>Solution proposée</h3>
          ${blocCode(d.solution, { langage: contenu.langage })}
          ${d.explication ? `<p class="explication">${echapper(d.explication)}</p>` : ''}
          <p class="consigne">Tu l'avais ?</p>
          <div class="auto-eval" role="group" aria-label="Ton résultat">
            <button type="button" class="btn secondaire" data-p="0">Raté</button>
            <button type="button" class="btn secondaire" data-p="0.5">Presque</button>
            <button type="button" class="btn" data-p="1">Je l'avais</button>
          </div>
        </div>
      </div>`;
    const $ = s => zone.querySelector(s);
    $('#defi-indice')?.addEventListener('click', e => { $('#defi-indice-txt').hidden = false; e.currentTarget.remove(); });
    $('#defi-voir').onclick = e => { e.currentTarget.parentElement.remove(); $('#defi-solution').hidden = false; $('#defi-solution').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    zone.querySelector('.auto-eval').onclick = e => {
      const b = e.target.closest('[data-p]'); if (!b) return;
      const points = +b.dataset.p;
      repondre({ juste: points === 1, points, reponse: zone.querySelector('textarea').value.slice(0, 500), detail: b.textContent });
    };
  },
  corriger({ contenu, reponse }) {
    const d = contenu?.donnees; if (!d) return '';
    return html`<strong>${echapper(d.titre)}</strong><p>Ton résultat : ${echapper(reponse.detail ?? (reponse.juste ? 'Je l\'avais' : 'Raté'))}</p>
      <details><summary>Revoir la solution</summary>${blocCode(d.solution, { langage: contenu.langage })}</details>`;
  },
  verifier(e) {
    if (!e.langage) return '« langage » manquant.';
    for (const k of ['titre', 'enonce', 'solution']) if (!e[k] || typeof e[k] !== 'string') return `« ${k} » manquant.`;
    return null;
  },
};
