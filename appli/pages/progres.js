/* pages/progres.js : progression par catégorie. Niveau actuel, courbe des scores, réussite par thème ou langage ;
   en anglais, les mots par boîte et les plus ratés ; en calcul, le palier et le record. */
import * as M from '../moteur/moteur.js';
import { bilan, reussite, serie, moyenne } from '../moteur/stats.js';
import { courbe, barres } from '../moteur/graphiques.js';
import { avancement } from '../modes/anglais.js';
import { PALIERS } from '../modes/calcul.js';
import { NOMS_LANGAGES } from '../moteur/code.js';
import { echapper, icone, html, pourcent, pluriel, ajouterJours, ecartJours } from '../moteur/outils.js';

let el = null, periode = 30;
const PERIODES = [[30, '30 jours'], [90, '90 jours'], ['annee', 'Cette année']];

export async function afficher(zone) {
  el = zone;
  await dessiner();
}
export function rafraichir() { if (el?.isConnected) dessiner(); }

async function dessiner() {
  const p = await M.lireParametres();
  const [lignes, reussites] = await Promise.all([bilan().catch(() => []), reussite().catch(() => [])]);
  const aujourd = M.aujourdhui();
  const jours = periode === 'annee' ? ecartJours(new Date().getFullYear() + '-01-01', aujourd) + 1 : periode;
  const depuis = ajouterJours(aujourd, -jours + 1);
  const dansPeriode = lignes.filter(l => l.jour >= depuis);
  const vus = await M.stock.suivi();

  const blocs = [];
  for (const c of M.CATEGORIES) {
    if (!M.categorieActive(p, c.id)) continue;
    const lc = dansPeriode.filter(l => l.categorie === c.id);
    const s = serie(lignes, { categorie: c.id, jours });
    const nbParties = lc.reduce((t, l) => t + l.parties, 0);
    const moy = moyenne(lc.map(l => l.score_moyen));
    const r = reussites.filter(x => x.categorie === c.id && x.vues >= 1)
      .map(x => ({ nom: c.id === 'code' && NOMS_LANGAGES[x.theme] ? NOMS_LANGAGES[x.theme] : x.theme, valeur: pourcent(x.justes, x.vues), detail: `${x.justes}/${x.vues}`, vues: x.vues }));
    // Code : on regroupe les modes par langage
    const parTheme = Object.values(r.reduce((a, x) => { const k = x.nom; a[k] = a[k] ? { ...a[k], vues: a[k].vues + x.vues, justes: (a[k].justes ?? 0) + +x.detail.split('/')[0] } : { ...x, justes: +x.detail.split('/')[0] }; return a; }, {}))
      .map(x => ({ nom: x.nom, valeur: pourcent(x.justes, x.vues), detail: `${x.justes} sur ${x.vues}`, vues: x.vues }))
      .sort((a, b) => b.vues - a.vues).slice(0, 8);

    let niveau = '', extra = '';
    if (c.id === 'anglais') {
      const mots = await M.stock.contenusDuMode('anglais');
      const a = avancement(mots, vus, p.niveaux.anglais);
      const boites = [1, 2, 3, 4, 5].map(b => [...vus.values()].filter(v => v.mode === 'anglais' && v.boite === b).length);
      const totalVus = boites.reduce((x, y) => x + y, 0);
      const rates = [...vus.values()].filter(v => v.mode === 'anglais' && v.nb_vu - v.nb_juste > 0)
        .sort((x, y) => (y.nb_vu - y.nb_juste) - (x.nb_vu - x.nb_juste) || x.nb_juste / x.nb_vu - y.nb_juste / y.nb_vu).slice(0, 8);
      const contenus = await M.stock.contenus();
      niveau = `Niveau ${p.niveaux.anglais} · ${a.pct} % des mots acquis`;
      extra = html`
        <div class="pr-bloc"><h3>Mots par boîte <small>(${pluriel(totalVus, 'mot vu', 'mots vus')})</small></h3>
          <div class="boites">${boites.map((n, i) => html`<div class="boite"><span class="b-h" style="height:${Math.round(4 + (Math.max(...boites) ? n / Math.max(...boites) : 0) * 76)}px"></span><b class="num">${n}</b><small>${['Demain', '3 j', '7 j', '14 j', '30 j'][i]}</small></div>`)}</div>
          <small class="doux">Boîte 1 : à revoir demain. Boîte 5 : maîtrisé, revient dans un mois.</small></div>
        <div class="pr-bloc"><h3>Les plus ratés</h3>${rates.length ? html`<ul class="mots-rates">${rates.map(v => { const m = contenus.get(v.contenu_id)?.donnees; return m ? html`<li><span lang="en">${echapper(m.en)}</span><span>${echapper(m.fr)}</span><small class="num">${v.nb_vu - v.nb_juste} raté${v.nb_vu - v.nb_juste > 1 ? 's' : ''}</small></li>` : ''; })}</ul>` : '<p class="doux petit">Aucun mot raté pour l\'instant.</p>'}</div>`;
    } else if (c.id === 'calcul') {
      const lcalc = lignes.filter(l => l.mode === 'calcul');
      const record = Math.max(0, ...lcalc.map(l => l.bonnes ?? 0));
      const recordSimple = Math.max(0, ...lignes.filter(l => l.mode === 'calcul-simple').map(l => l.bonnes ?? 0));
      niveau = `Palier ${p.niveaux.calcul} sur 10 · ${PALIERS[p.niveaux.calcul] ?? ''}`;
      extra = html`<div class="pr-bloc"><div class="stats">
        <div class="stat"><small>Record en 60 s</small><strong>${record || '–'}</strong></div>
        <div class="stat"><small>Record calcul simple</small><strong>${recordSimple || '–'}</strong></div></div></div>`;
    } else if (c.id === 'code') {
      const parMode = M.MODES.filter(m => m.categorie === 'code').map(m => {
        const l = dansPeriode.filter(x => x.mode === m.id);
        return { m, n: l.reduce((t, x) => t + x.parties, 0), moy: moyenne(l.map(x => x.score_moyen)) };
      }).filter(x => x.n);
      extra = parMode.length ? html`<div class="pr-bloc"><h3>Par mode</h3><ul class="par-mode">${parMode.map(x => html`<li>${icone(x.m.icone, 'petite')}<span>${echapper(x.m.nom)}</span><small>${pluriel(x.n, 'partie')}</small><b class="num">${x.moy}</b></li>`)}</ul></div>` : '';
    }

    blocs.push(html`
      <article class="carte bloc-progres" style="--cc:${c.couleur}">
        <header class="pr-tete"><div class="pastille">${icone(c.icone)}</div><div><h2>${echapper(c.nom)}</h2>${niveau ? `<span class="doux">${echapper(niveau)}</span>` : ''}</div>
          <div class="pr-chiffres"><b class="num">${moy ?? '–'}</b><small>${pluriel(nbParties, 'partie')}</small></div></header>
        <div class="pr-bloc">${courbe(s, { jours })}</div>
        ${parTheme.length ? html`<div class="pr-bloc"><h3>Réussite par ${c.id === 'code' ? 'langage' : 'thème'} <small>(depuis le début)</small></h3>${barres(parTheme)}</div>` : ''}
        ${extra}
      </article>`);
  }

  el.innerHTML = html`
    <div class="segments" role="group" aria-label="Période" id="pr-periode">
      ${PERIODES.map(([v, t]) => `<button type="button" data-p="${v}" aria-pressed="${String(v) === String(periode)}">${t}</button>`)}
    </div>
    ${!navigator.onLine ? '<p class="doux petit">Hors ligne : chiffres de ta dernière connexion.</p>' : ''}
    <div class="grille-progres">${blocs.join('') || '<div class="etat-vide"><strong>Aucune catégorie active</strong></div>'}</div>`;
  el.querySelector('#pr-periode').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; periode = b.dataset.p === 'annee' ? 'annee' : +b.dataset.p; dessiner(); };
}
export function quitter() { el = null; }
