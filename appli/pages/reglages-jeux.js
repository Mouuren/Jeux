/* pages/reglages-jeux.js : bloc de Jeux en haut de Réglages.
   Catégories et modes actifs, calcul du jour, poids des langages, thèmes de Culture G, niveaux. */
import * as M from '../moteur/moteur.js';
import { NIVEAUX } from '../modes/anglais.js';
import { PALIERS } from '../modes/calcul.js';
import { echapper, icone, html } from '../moteur/outils.js';

const POIDS = [[0, 'Jamais'], [1, 'Peu'], [2, 'Normal'], [3, 'Souvent']];

export async function reglages(el, ctx) {
  const dessiner = async () => {
    const p = await M.lireParametres();
    const themes = [...new Set((await M.stock.contenusDuMode('culture')).map(c => c.theme).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    el.innerHTML = html`
      <div>
        <h2 class="titre-bloc">Ce que je joue</h2>
        <ul class="liste">${M.CATEGORIES.map(c => html`
          <li><label class="choix" style="flex:1"><span class="pastille petite" style="--cc:${c.couleur}">${icone(c.icone)}</span><span style="flex:1">${echapper(c.nom)}</span>
            <input type="checkbox" class="interrupteur" data-cat="${c.id}" ${M.categorieActive(p, c.id) ? 'checked' : ''}></label></li>`)}
        </ul>
        <p class="legende">Rien n'est obligatoire : une catégorie désactivée disparaît de l'accueil, son historique est gardé.</p>
      </div>
      <div>
        <h2 class="titre-bloc">Modes</h2>
        <ul class="liste">${M.MODES.filter(m => M.categorieActive(p, m.categorie)).map(m => html`
          <li><label class="choix" style="flex:1"><span style="flex:1">${echapper(m.nom)}<small class="doux"> · ${echapper(M.catDef(m.categorie).nom)}${m.jour ? '' : ', entraînement'}</small></span>
            <input type="checkbox" class="interrupteur" data-mode="${m.id}" ${p.modes[m.id] !== false ? 'checked' : ''}></label></li>`)}
        </ul>
        <p class="legende">Code : un mode par jour, en rotation entre les modes actifs.</p>
      </div>
      <div>
        <h2 class="titre-bloc">Calcul du jour</h2>
        <div class="carte">
          <div class="segments" role="group" aria-label="Calcul du jour" id="rg-calcul">
            <button type="button" data-v="progressif" aria-pressed="${p.calculDuJour !== 'simple'}">Progressif (10 paliers)</button>
            <button type="button" data-v="simple" aria-pressed="${p.calculDuJour === 'simple'}">Calcul simple</button>
          </div>
          <label class="champ" style="margin-top:12px"><span>Palier actuel</span>
            <select id="rg-palier">${PALIERS.slice(1).map((t, i) => `<option value="${i + 1}" ${+p.niveaux.calcul === i + 1 ? 'selected' : ''}>${i + 1}. ${echapper(t)}</option>`).join('')}</select></label>
        </div>
      </div>
      <div>
        <h2 class="titre-bloc">Anglais</h2>
        <div class="carte">
          <label class="champ"><span>Niveau actuel (il monte tout seul à 80 % de mots acquis)</span>
            <select id="rg-niveau">${NIVEAUX.map(n => `<option ${p.niveaux.anglais === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
      </div>
      <div>
        <h2 class="titre-bloc">Langages de la catégorie Code</h2>
        <ul class="liste">${(ctx.config.langages ?? []).map(l => html`
          <li class="passe-a-la-ligne"><div><strong>${echapper(l.nom)}</strong></div>
            <div class="segments" role="group" aria-label="${echapper(l.nom)}" data-langage="${l.id}">
              ${POIDS.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${(p.poids[l.id] ?? l.poids) === v}">${t}</button>`)}
            </div></li>`)}
        </ul>
      </div>
      ${themes.length ? html`<div>
        <h2 class="titre-bloc">Thèmes de Culture G</h2>
        <div class="carte"><div class="tags" id="rg-themes">${themes.map(t => `<button type="button" class="tag" data-theme="${echapper(t)}" aria-pressed="${!p.themesExclus.includes(t)}">${echapper(t)}</button>`).join('')}</div>
        <p class="legende">Touche un thème pour ne plus le recevoir.</p></div>
      </div>` : ''}`;

    const enregistrer = async changements => {
      await M.ecrireParametres(changements);
      ctx.toast('Enregistré');
      dessiner();
    };
    el.querySelectorAll('[data-cat]').forEach(i => i.onchange = async () => enregistrer({ categories: { ...(await M.lireParametres()).categories, [i.dataset.cat]: i.checked } }));
    el.querySelectorAll('[data-mode]').forEach(i => i.onchange = async () => enregistrer({ modes: { ...(await M.lireParametres()).modes, [i.dataset.mode]: i.checked } }));
    el.querySelector('#rg-calcul').onclick = e => { const b = e.target.closest('[data-v]'); if (b) enregistrer({ calculDuJour: b.dataset.v }); };
    el.querySelector('#rg-palier').onchange = async e => enregistrer({ niveaux: { ...(await M.lireParametres()).niveaux, calcul: +e.target.value } });
    el.querySelector('#rg-niveau').onchange = async e => enregistrer({ niveaux: { ...(await M.lireParametres()).niveaux, anglais: e.target.value } });
    el.querySelectorAll('[data-langage]').forEach(g => g.onclick = async e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      enregistrer({ poids: { ...(await M.lireParametres()).poids, [g.dataset.langage]: +b.dataset.v } });
    });
    el.querySelector('#rg-themes')?.addEventListener('click', async e => {
      const b = e.target.closest('[data-theme]'); if (!b) return;
      const ex = new Set((await M.lireParametres()).themesExclus);
      ex.has(b.dataset.theme) ? ex.delete(b.dataset.theme) : ex.add(b.dataset.theme);
      enregistrer({ themesExclus: [...ex] });
    });
  };
  await dessiner();
}
