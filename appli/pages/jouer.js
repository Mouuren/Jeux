/* pages/jouer.js : l'accueil. Une carte par catégorie (Jouer, Reprendre ou « Déjà fait aujourd'hui » avec le score),
   puis l'entraînement libre. Sur PC : grille 2×2 avec la courbe des 14 derniers jours, et quelques chiffres. */
import * as M from '../moteur/moteur.js';
import { jouer } from '../moteur/jeu.js';
import { bilan, serie, moyenne } from '../moteur/stats.js';
import { minicourbe } from '../moteur/graphiques.js';
import { echapper, icone, html, dateLongue, majuscule, pluriel, ajouterJours } from '../moteur/outils.js';

let el = null, ctx = null, enCours = false;

export async function afficher(zone, c) {
  el = zone; ctx = c;
  el.classList.add('page-jouer');
  await dessiner();
  // En arrière-plan : nouveautés de la réserve, puis tirage d'aujourd'hui et de demain (pour jouer hors ligne)
  M.synchroniserTout().then(async () => {
    await M.preparerAvance();
    if (el?.isConnected) dessiner();
  }).catch(e => console.warn(e));
}
export function rafraichir() { if (el?.isConnected) dessiner(); }

function detailMode(mode, p, partie) {
  const n = partie?.elements?.length ?? mode.parJour;
  if (mode.id === 'anglais') return `${pluriel(n, 'mot')} · niveau ${p.niveaux.anglais}`;
  if (mode.id === 'calcul') return `60 s · palier ${p.niveaux.calcul}`;
  if (mode.id === 'calcul-simple') return 'Calcul simple · 60 s';
  if (mode.categorie === 'code') return `${mode.nom} · ${pluriel(n, 'exercice')}`;
  return pluriel(n, 'question');
}

async function dessiner() {
  if (enCours) return;
  enCours = true;
  try {
    const p = await M.lireParametres();
    const jour = M.aujourdhui();
    const duJour = await M.modesDuJour(jour);
    const lignesBilan = await bilan().catch(() => []);
    const cartes = [];
    let faites = 0;
    for (const { categorie, mode } of duJour) {
      const partie = await M.partieDuJour(mode.id, jour, { creer: false });
      const info = await M.infoStock(mode.id);
      const vide = mode.source === 'import' && !info.total;
      if (partie?.etat === 'finie') faites++;
      cartes.push({ categorie, mode, partie, info, vide });
    }
    const niveauTexte = { culture: () => '', anglais: () => `Niveau ${p.niveaux.anglais}`, calcul: () => `Palier ${p.niveaux.calcul} sur 10`, code: () => '' };

    el.innerHTML = html`
      <p class="sous-titre">${echapper(majuscule(dateLongue(jour)))}${cartes.length ? ` · ${faites} sur ${cartes.length} joué${faites > 1 ? 's' : ''} aujourd'hui` : ''}</p>
      ${!cartes.length ? `<div class="etat-vide">${icone('gamepad-2', 'grande')}<strong>Aucune catégorie active</strong><p>Active des catégories dans Réglages.</p><a class="btn" href="#reglages">Réglages</a></div>` : ''}
      <div class="grille-jour">
        ${cartes.map(({ categorie, mode, partie, info, vide }) => {
          const fini = partie?.etat === 'finie', commence = partie && !fini && partie.position > 0;
          const action = vide ? `<a class="btn secondaire" href="#reserve">${icone('upload', 'petite')} Remplir</a>`
            : fini ? `<div class="score-jour"><b class="num">${partie.score}</b><span>Déjà fait aujourd'hui</span></div>`
            : `<button type="button" class="btn" data-jouer="${mode.id}">${icone('play', 'petite')} ${commence ? 'Reprendre' : 'Jouer'}</button>`;
          const s = serie(lignesBilan, { categorie: categorie.id, jours: 14 });
          return html`
          <article class="carte carte-cat ${fini ? 'faite' : ''}" style="--cc:${categorie.couleur}" ${fini ? `data-revoir="${mode.id}"` : ''}>
            <div class="cc-tete">
              <div class="pastille">${icone(categorie.icone)}</div>
              <div class="cc-txt"><h2>${echapper(categorie.nom)}</h2>
                <span class="cc-detail">${vide ? 'Réserve vide' : commence ? `${echapper(detailMode(mode, p, partie))} · ${partie.position}/${partie.elements.length}` : echapper(detailMode(mode, p, partie))}</span></div>
              ${action}
            </div>
            ${info.alerte && !vide ? `<a class="alerte-stock" href="#reserve">${icone('triangle-alert', 'petite')} ${info.jours ? `Plus que ${pluriel(info.jours, 'jour')} de ${categorie.id === 'code' ? echapper(mode.nom.toLowerCase()) : 'questions'}` : 'Réserve épuisée : les anciennes questions reviennent'}</a>` : ''}
            <div class="cc-courbe solo-pc-bloc">
              <span class="sur-titre">14 derniers jours</span>
              ${minicourbe(s.map(x => x.valeur), { etiquette: 'Scores des 14 derniers jours' })}
              <span class="cc-niveau">${echapper(niveauTexte[categorie.id]?.() || (moyenne(s.map(x => x.valeur)) != null ? `Moyenne ${moyenne(s.map(x => x.valeur))}/100` : 'Pas encore de partie'))}</span>
            </div>
          </article>`;
        })}
      </div>

      <h2 class="titre-section">Entraînement</h2>
      <p class="doux petit entr-aide">Rejoue autant que tu veux : ça ne compte ni dans les scores ni dans les niveaux.</p>
      <div class="rangee-entr">
        ${M.MODES.filter(m => M.modeActif(p, m.id)).map(m => {
          const c = M.catDef(m.categorie);
          return html`<button type="button" class="carte entr" style="--cc:${c.couleur}" data-entr="${m.id}">
            <span class="pastille petite">${icone(m.icone)}</span><strong>${echapper(m.nom)}</strong><small>${echapper(c.nom)}</small></button>`;
        })}
      </div>

      <div class="stats chiffres solo-pc-bloc" id="chiffres"></div>`;

    el.querySelectorAll('[data-jouer]').forEach(b => b.onclick = () => lancer(b.dataset.jouer, b));
    el.querySelectorAll('[data-entr]').forEach(b => b.onclick = () => entrainer(b.dataset.entr, b));
    el.querySelectorAll('[data-revoir]').forEach(a => a.onclick = e => { if (!e.target.closest('a,button')) revoir(a.dataset.revoir); });
    chiffres(lignesBilan, p);
  } finally { enCours = false; }
}

async function chiffres(lignes, p) {
  const zone = el.querySelector('#chiffres');
  if (!zone) return;
  const annee = String(new Date().getFullYear());
  const cetteAnnee = lignes.filter(l => l.jour.startsWith(annee));
  const depuis30 = lignes.filter(l => l.jour > ajouterJours(M.aujourdhui(), -30));
  const record = Math.max(0, ...lignes.filter(l => l.mode === 'calcul' || l.mode === 'calcul-simple').map(l => l.bonnes ?? 0));
  const vus = await M.stock.suivi();
  const acquis = [...vus.values()].filter(s => s.mode === 'anglais' && (s.boite ?? 0) >= 3).length;
  zone.innerHTML = html`
    <div class="stat"><small>Parties en ${annee}</small><strong>${cetteAnnee.reduce((s, l) => s + l.parties, 0)}</strong></div>
    <div class="stat"><small>Score moyen sur 30 jours</small><strong>${moyenne(depuis30.map(l => l.score_moyen)) ?? '–'}</strong></div>
    <div class="stat"><small>Record en calcul (60 s)</small><strong>${record || '–'}</strong></div>
    <div class="stat"><small>Mots d'anglais acquis</small><strong>${acquis}</strong></div>`;
}

/** La catégorie suivante du jour pas encore faite, pour enchaîner */
async function suivante(apres) {
  const jour = M.aujourdhui();
  for (const { categorie, mode } of await M.modesDuJour(jour)) {
    if (mode.id === apres) continue;
    const pa = await M.partieDuJour(mode.id, jour, { creer: false });
    if (pa?.etat === 'finie') continue;
    if (mode.source === 'import' && !(await M.infoStock(mode.id)).total) continue;
    return { libelle: categorie.nom, lancer: () => lancer(mode.id) };
  }
  return null;
}

async function lancer(modeId, bouton) {
  if (bouton) bouton.disabled = true;
  try {
    const partie = await M.partieDuJour(modeId);
    if (!partie) { ctx.toast('La réserve de ce mode est vide : importe un lot dans Réserve.', { type: 'alerte' }); return; }
    const suite = await suivante(modeId);
    jouer(partie, { fermee: () => rafraichir(), suivante: () => suite });
  } catch (e) {
    console.error(e);
    ctx.toast('Impossible de lancer la partie : ' + (e.message ?? e), { type: 'ko' });
  } finally { if (bouton) bouton.disabled = false; }
}

async function entrainer(modeId, bouton) {
  bouton.disabled = true;
  try {
    const partie = await M.creerPartie(modeId, { type: 'entrainement' });
    if (!partie) { ctx.toast('Rien à réviser pour l\'instant dans ce mode.', { type: 'alerte' }); return; }
    jouer(partie, { fermee: () => rafraichir(), suivante: () => ({ libelle: 'Encore une', lancer: () => entrainer(modeId, bouton) }) });
  } catch (e) { ctx.toast('Impossible : ' + (e.message ?? e), { type: 'ko' }); }
  finally { bouton.disabled = false; }
}

/** Revoir la correction d'une partie déjà faite */
async function revoir(modeId) {
  const partie = await M.partieDuJour(modeId, M.aujourdhui(), { creer: false });
  if (partie) jouer(partie, { fermee: () => rafraichir() });
}

export function quitter() { el = null; }
