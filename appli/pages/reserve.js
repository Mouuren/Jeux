/* pages/reserve.js : la réserve de questions. Stock restant en jours par mode (alerte sous 2 semaines),
   import d'un lot (coller ou fichier), lots fournis avec l'appli, historique, et la consigne à copier
   pour faire générer un nouveau lot dans le chat. */
import * as M from '../moteur/moteur.js';
import { lire, verifier, importer, lotsImportes } from '../moteur/import.js';
import { echapper, icone, html, pluriel } from '../moteur/outils.js';

let el = null, ctx = null, rapports = [];

export async function afficher(zone, c) {
  el = zone; ctx = c;
  await dessiner();
  M.synchroniserTout().then(change => { if (change && el?.isConnected) dessiner(); });
}
export function rafraichir() { if (el?.isConnected) dessiner(); }
export function quitter() { el = null; }

const joursTexte = i => i.jours === Infinity ? 'Illimité' : i.total === 0 ? 'Vide' : i.jours > 365 ? 'Plus d\'un an' : pluriel(i.jours, 'jour');

async function dessiner() {
  const p = await M.lireParametres();
  const infos = new Map();
  for (const m of M.MODES) infos.set(m.id, await M.infoStock(m.id));
  const alertes = M.MODES.filter(m => M.modeActif(p, m.id) && m.jour && (infos.get(m.id).alerte));
  const lots = await lotsImportes();
  const idsImportes = new Set((lots ?? []).map(l => l.id));

  el.innerHTML = html`
    ${alertes.length ? html`<div class="carte alerte-reserve">${icone('triangle-alert')}<div><strong>Bientôt à court</strong>
      <p>${alertes.map(m => `${echapper(m.nom)} (${joursTexte(infos.get(m.id))})`).join(', ')}. Demande un nouveau lot dans le chat avec la consigne en bas de page.</p></div></div>` : ''}

    <h2 class="titre-section">Stock restant</h2>
    <div class="grille-reserve">
    ${M.CATEGORIES.map(c => html`
      <ul class="liste" style="--cc:${c.couleur}">
        ${M.MODES.filter(m => m.categorie === c.id).map(m => {
          const i = infos.get(m.id), actif = M.modeActif(p, m.id);
          return html`<li class="${actif ? '' : 'inactif'}"><span class="pastille petite">${icone(m.icone)}</span>
            <div><strong>${echapper(m.nom)}</strong><small>${m.source === 'genere' ? 'Généré par l\'appli' : `${i.nonVus} à découvrir sur ${i.total}`}${!actif ? ' · désactivé' : !m.jour ? ' · entraînement' : ''}</small></div>
            <span class="tag ${i.total === 0 && m.source === 'import' ? 'ko' : i.alerte ? 'alerte' : ''}">${joursTexte(i)}</span></li>`;
        })}
      </ul>`)}
    </div>

    <h2 class="titre-section">Importer un lot</h2>
    <div class="carte import">
      <label class="champ"><span>Colle le JSON du lot ici</span><textarea id="im-texte" rows="5" spellcheck="false" placeholder='{ "format": "jeux-lot", "mode": "culture", "id": "culture-004", "elements": [ … ] }'></textarea></label>
      <div class="rangee-boutons">
        <label class="btn secondaire">${icone('upload', 'petite')} Choisir des fichiers<input type="file" id="im-fichier" accept=".json,application/json" multiple hidden></label>
        <button type="button" class="btn" id="im-verifier">Vérifier</button>
      </div>
      <div id="im-rapport" aria-live="polite"></div>
    </div>

    <details class="lots-fournis" ${(ctx.config.lotsFournis ?? []).some(f => !idsImportes.has(f.replace(/\.json$/, ''))) ? 'open' : ''}>
    <summary class="titre-section">Lots fournis avec l'appli</summary>
    <ul class="liste" id="lots-fournis">
      ${(ctx.config.lotsFournis ?? []).map(f => { const id = f.replace(/\.json$/, ''); const fait = idsImportes.has(id); return html`
        <li><div><strong>${echapper(id)}</strong><small>${fait ? 'Importé' : 'Pas encore importé'}</small></div>
          ${fait ? `<span class="tag ok">${icone('check', 'petite')} Importé</span>` : `<button type="button" class="btn discret" data-fourni="${echapper(f)}">Importer</button>`}</li>`; })}
    </ul>
    <div class="rangee-boutons">${(ctx.config.lotsFournis ?? []).some(f => !idsImportes.has(f.replace(/\.json$/, ''))) ? `<button type="button" class="btn" id="lots-tout">${icone('download', 'petite')} Tout importer</button>` : ''}</div>
    </details>
    ${lots === null ? '<p class="doux petit">Hors ligne : l\'état des lots s\'affichera au retour du réseau.</p>' : ''}

    ${lots?.length ? html`<h2 class="titre-section">Historique des imports</h2>
    <ul class="liste">${lots.map(l => html`<li><div><strong>${echapper(l.titre ?? l.id)}</strong><small>${echapper(M.modeDef(l.mode)?.nom ?? l.mode)} · ${pluriel(l.nb, 'élément')} · ${new Date(l.maj_le).toLocaleDateString('fr-FR')}</small></div></li>`)}</ul>` : ''}

    <h2 class="titre-section">Faire générer un lot</h2>
    <p class="doux petit">Copie la consigne d'un mode et colle-la dans le chat : tu reçois un fichier JSON à importer ici.</p>
    <ul class="liste">${M.MODES.filter(m => m.source === 'import').map(m => html`
      <li><span class="pastille petite" style="--cc:${M.catDef(m.categorie).couleur}">${icone(m.icone)}</span><div><strong>${echapper(m.nom)}</strong><small>${echapper(M.catDef(m.categorie).nom)}</small></div>
        <button type="button" class="btn discret" data-consigne="${m.id}">${icone('copy', 'petite')} Copier</button></li>`)}</ul>`;

  const $ = s => el.querySelector(s);
  $('#im-verifier').onclick = () => verifierTexte($('#im-texte').value);
  $('#im-fichier').onchange = async e => {
    const textes = await Promise.all([...e.target.files].map(f => f.text()));
    verifierTexte(textes.length === 1 ? textes[0] : '[' + textes.map(t => t.trim()).join(',') + ']');
    e.target.value = '';
  };
  el.querySelectorAll('[data-fourni]').forEach(b => b.onclick = () => importerFournis([b.dataset.fourni], b));
  $('#lots-tout')?.addEventListener('click', e => importerFournis((ctx.config.lotsFournis ?? []).filter(f => !idsImportes.has(f.replace(/\.json$/, ''))), e.currentTarget));
  el.querySelectorAll('[data-consigne]').forEach(b => b.onclick = () => copierConsigne(b.dataset.consigne));
}

async function verifierTexte(texte) {
  const zone = el.querySelector('#im-rapport');
  rapports = [];
  if (!texte.trim()) { zone.innerHTML = '<p class="message">Colle un lot ou choisis un fichier.</p>'; return; }
  try {
    for (const lot of lire(texte)) rapports.push(await verifier(lot));
  } catch (e) { zone.innerHTML = `<p class="message">${echapper(e.message)}</p>`; return; }
  const total = rapports.reduce((s, r) => s + r.valides.length, 0);
  zone.innerHTML = html`
    <ul class="rapport">${rapports.map(r => html`<li>
      <strong>${echapper(r.lot.titre ?? r.lot.id)}</strong> · ${echapper(r.mode.nom)}
      <span>${pluriel(r.valides.length, 'élément nouveau', 'éléments nouveaux')}${r.ignores ? `, ${pluriel(r.ignores, 'déjà présent')} (ignoré${r.ignores > 1 ? 's' : ''})` : ''}</span>
      ${r.erreurs.length ? html`<details open><summary class="ko">${pluriel(r.erreurs.length, 'erreur')} : ces éléments ne seront pas importés</summary><ul>${r.erreurs.slice(0, 30).map(e => `<li>${echapper(e)}</li>`)}</ul>${r.erreurs.length > 30 ? `<small>… et ${r.erreurs.length - 30} autres</small>` : ''}</details>` : ''}
    </li>`)}</ul>
    ${total ? `<button type="button" class="btn grand" id="im-go">${icone('download', 'petite')} Importer ${pluriel(total, 'élément')}</button>` : '<p class="doux">Rien de nouveau à importer.</p>'}`;
  zone.querySelector('#im-go')?.addEventListener('click', async e => {
    e.currentTarget.disabled = true;
    try {
      let n = 0;
      for (const r of rapports) n += await importer(r);
      ctx.toast(pluriel(n, 'élément importé', 'éléments importés'));
      el.querySelector('#im-texte').value = '';
      dessiner();
    } catch (err) { ctx.toast(err.message, { type: 'ko' }); e.currentTarget.disabled = false; }
  });
}

async function importerFournis(fichiers, bouton) {
  if (!navigator.onLine) return ctx.toast('L\'import a besoin du réseau.', { type: 'alerte' });
  bouton.disabled = true;
  const avant = bouton.innerHTML;
  let n = 0;
  try {
    for (const [k, f] of fichiers.entries()) {
      bouton.textContent = `Import ${k + 1}/${fichiers.length}…`;
      const rep = await fetch(new URL('../lots/' + f, import.meta.url), { cache: 'no-cache' });
      if (!rep.ok) throw new Error(`${f} introuvable`);
      for (const lot of lire(await rep.text())) n += await importer(await verifier(lot));
    }
    ctx.toast(pluriel(n, 'élément importé', 'éléments importés'));
  } catch (e) { ctx.toast('Import interrompu : ' + e.message, { type: 'ko' }); }
  bouton.innerHTML = avant;
  dessiner();
}

async function copierConsigne(modeId) {
  const def = M.modeDef(modeId), mod = await M.chargerMode(modeId);
  const ex = mod.exemple ?? {};
  // Prochain numéro d'id libre, à partir du préfixe de l'exemple (ex. « cg-0001 » → « cg- »)
  const prefixe = String(ex.id ?? modeId + '-').replace(/\d+$/, '');
  const existants = (await M.stock.contenusDuMode(modeId)).map(c => c.id).filter(id => id.startsWith(prefixe)).map(id => +id.slice(prefixe.length).replace(/\D/g, '') || 0);
  const suivant = (Math.max(0, ...existants) + 1);
  const n = def.id === 'anglais' ? 300 : def.id === 'code-defi' ? 30 : 100;
  const themes = [...new Set((await M.stock.contenusDuMode(modeId)).map(c => c.theme).filter(Boolean))];
  const texte = `Génère un lot pour mon appli Jeux, au format JSON (un seul bloc de code, rien d'autre).
Mode : ${def.nom} (id du mode : « ${modeId} »). ${n} éléments nouveaux, en français${modeId === 'anglais' ? ' pour les traductions' : ''}.
Ids : de « ${prefixe}${String(suivant).padStart(4, '0')} » à « ${prefixe}${String(suivant + n - 1).padStart(4, '0')} ». Id du lot : « ${modeId}-${new Date().toISOString().slice(0, 10)} ».
Difficulté de 1 à 3, bien répartie.${themes.length ? ` Thèmes déjà présents : ${themes.slice(0, 20).join(', ')}.` : ''}${def.categorie === 'code' ? ' Langages : js, python, java, sql, c (champ « langage »).' : ''}
Vérifie chaque réponse, évite les questions ambiguës et les doublons.
Format :
${JSON.stringify({ format: 'jeux-lot', version: 1, mode: modeId, id: `${modeId}-AAAA-MM-JJ`, titre: `${def.nom}, nouveau lot`, elements: [ex] }, null, 2)}`;
  try { await navigator.clipboard.writeText(texte); ctx.toast('Consigne copiée : colle-la dans le chat'); }
  catch {
    const d = document.createElement('dialog');
    d.className = 'fenetre';
    d.innerHTML = `<header><h3>Consigne</h3><button class="btn discret icone-seule" data-fermer aria-label="Fermer">${icone('x')}</button></header><textarea rows="14" readonly style="width:100%;font:13px/1.4 var(--police-code, monospace)">${echapper(texte)}</textarea>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    window.ds.fenetre.ouvrir(d);
  }
}
