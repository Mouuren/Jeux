/* moteur/jeu.js : l'écran de jeu, commun à tous les modes.
   Plein écran sans onglets, barre de progression (ou chrono), bouton Quitter (reprise plus tard),
   puis la correction : score sur 100, chaque réponse avec la bonne réponse et l'explication. */
import { chargerMode, modeDef, catDef, enregistrerAvancement, terminerPartie, apiMode, stock } from './moteur.js';
import { echapper, icone, html, pluriel } from './outils.js';

let ouvert = null;

/** Lance (ou reprend) une partie. options : { suivante: () => { libelle, lancer } | null, fermee: () => {} } */
export async function jouer(partie, options = {}) {
  if (ouvert) ouvert.fermer(false);
  const def = modeDef(partie.mode), cat = catDef(def.categorie);
  const mod = await chargerMode(partie.mode);
  const api = await apiMode(partie.mode, { jour: partie.jour, type: partie.type });
  const chrono = def.duree ?? null;

  const el = document.createElement('div');
  el.className = 'jeu-ecran';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', def.nom);
  el.style.setProperty('--cc', cat.couleur ?? 'var(--accent)');
  el.innerHTML = html`
    <div class="jeu-cadre">
      <header class="jeu-haut">
        <button type="button" class="rond" id="jeu-quitter" aria-label="Quitter (tu pourras reprendre)">${icone('x')}</button>
        <div class="jeu-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div>
        <span class="jeu-compteur num" id="jeu-compteur"></span>
      </header>
      <div class="jeu-mode">${icone(def.icone)}<span>${echapper(cat.nom)}${cat.nom !== def.nom ? ' · ' + echapper(def.nom) : ''}</span>${partie.type === 'entrainement' ? '<span class="tag">Entraînement</span>' : ''}</div>
      <div class="jeu-zone" id="jeu-zone"></div>
    </div>`;
  document.body.appendChild(el);
  document.documentElement.classList.add('en-jeu');
  const zone = el.querySelector('#jeu-zone');
  const barre = el.querySelector('.jeu-prog');
  const compteur = el.querySelector('#jeu-compteur');
  let fini = false, minuteur = null, finChrono = null;

  const tempsJoue = () => (partie.reponses ?? []).reduce((s, r) => s + (r.temps_ms ?? 0), 0);
  function majBarre() {
    if (chrono) {
      const reste = Math.max(0, finChrono - Date.now());
      const pct = 100 - reste / (chrono * 10);
      barre.firstElementChild.style.width = pct + '%';
      barre.setAttribute('aria-valuenow', Math.round(pct));
      compteur.textContent = Math.ceil(reste / 1000) + ' s';
      compteur.classList.toggle('presse', reste < 10000);
    } else {
      const pct = partie.position * 100 / partie.elements.length;
      barre.firstElementChild.style.width = pct + '%';
      barre.setAttribute('aria-valuenow', Math.round(pct));
      compteur.textContent = `${Math.min(partie.position + 1, partie.elements.length)}/${partie.elements.length}`;
    }
  }

  function fermer(rafraichir = true) {
    clearInterval(minuteur);
    mod.quitter?.();
    document.removeEventListener('keydown', touche);
    el.remove();
    document.documentElement.classList.remove('en-jeu');
    ouvert = null;
    if (rafraichir) options.fermee?.();
  }
  ouvert = { fermer };
  const touche = e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) quitter(); };
  document.addEventListener('keydown', touche);

  async function quitter() {
    if (!fini && partie.reponses.length) await enregistrerAvancement(partie);
    fermer();
  }
  el.querySelector('#jeu-quitter').onclick = quitter;

  let debutQuestion = Date.now();
  async function suivant() {
    if (fini) return;
    majBarre();
    if (partie.position >= partie.elements.length || (chrono && Date.now() >= finChrono)) return terminer();
    const element = partie.elements[partie.position];
    const contenu = element.id ? await api.contenu(element.id) : null;
    if (element.id && !contenu) {                       // contenu supprimé de la réserve entre-temps
      partie.elements.splice(partie.position, 1);
      return suivant();
    }
    debutQuestion = Date.now();
    zone.innerHTML = '';
    zone.scrollTop = 0;
    await mod.afficher(zone, { element, contenu, partie, api, rang: partie.position, repondre });
  }

  let verrou = false;
  async function repondre(reponse) {
    if (fini || verrou) return;
    verrou = true;
    const element = partie.elements[partie.position];
    partie.reponses.push({ rang: partie.position + 1, id: element.id ?? null, temps_ms: Date.now() - debutQuestion, ...reponse });
    partie.position++;
    if (!chrono || partie.position % 5 === 0) enregistrerAvancement(partie);
    verrou = false;
    suivant();
  }

  async function terminer() {
    if (fini) return;
    fini = true;
    clearInterval(minuteur);
    mod.quitter?.();
    if (chrono) partie.elements = partie.elements.slice(0, partie.reponses.length);   // ce qui n'a pas été joué
    zone.innerHTML = '<div class="etat-vide"><div class="squelette" style="width:60%;height:24px"></div></div>';
    await terminerPartie(partie);
    afficherCorrection();
  }

  async function afficherCorrection() {
    barre.firstElementChild.style.width = '100%';
    compteur.textContent = '';
    el.querySelector('#jeu-quitter').setAttribute('aria-label', 'Fermer');
    const contenus = await stock.contenus();
    const lignes = [];
    for (const [i, r] of partie.reponses.entries()) {
      const element = partie.elements[i] ?? {};
      const contenu = element.id ? contenus.get(element.id) : null;
      const detail = mod.corriger ? mod.corriger({ element, contenu, reponse: r }) : '';
      lignes.push(html`
        <li class="corr ${r.juste ? 'ok' : r.points ? 'moyen' : 'ko'}">
          <span class="corr-ic">${icone(r.juste ? 'circle-check' : r.points ? 'circle-alert' : 'circle-x')}</span>
          <div class="corr-txt">${detail}</div>
        </li>`);
    }
    const suite = options.suivante?.();
    const bilan = mod.bilan ? mod.bilan(partie) : `${pluriel(partie.bonnes, 'bonne réponse', 'bonnes réponses')} sur ${partie.total}`;
    zone.innerHTML = html`
      <div class="correction">
        <div class="corr-tete">
          <div class="corr-score num">${partie.score}<small>/100</small></div>
          <div><strong>${echapper(mot(partie.score))}</strong><p>${bilan}</p>${partie.type === 'entrainement' ? '<p class="doux petit">Entraînement : ne compte pas dans les scores.</p>' : ''}</div>
        </div>
        ${mod.apresPartie ? await mod.apresPartie(partie) : ''}
        <ul class="corr-liste">${lignes}</ul>
      </div>
      <div class="jeu-pied">
        <button type="button" class="btn secondaire grand" id="corr-fermer">Retour</button>
        ${suite ? html`<button type="button" class="btn grand" id="corr-suite">${icone('arrow-right')} ${echapper(suite.libelle)}</button>` : ''}
      </div>`;
    zone.scrollTop = 0;
    zone.querySelector('#corr-fermer').onclick = () => fermer();
    if (suite) zone.querySelector('#corr-suite').onclick = () => { fermer(false); suite.lancer(); };
  }

  if (!partie.commence_le) partie.commence_le = new Date().toISOString();
  if (chrono) {
    finChrono = Date.now() + Math.max(0, chrono * 1000 - tempsJoue());
    minuteur = setInterval(() => { majBarre(); if (Date.now() >= finChrono) terminer(); }, 200);
  }
  if (partie.etat === 'finie') { fini = true; afficherCorrection(); }
  else suivant();
}

const mot = s => s >= 90 ? 'Excellent !' : s >= 70 ? 'Très bien' : s >= 50 ? 'Pas mal' : s >= 30 ? 'Ça viendra' : 'Jour sans, ça arrive';

/* ---------- Petits outils d'affichage pour les modes ---------- */

/** Retour immédiat après une réponse : juste (suite automatique) ou faux (bouton Suivant) */
export function retour(zone, { juste, texte = '', points, auto = 900 }, suite) {
  const div = document.createElement('div');
  div.className = 'retour ' + (juste ? 'ok' : points ? 'moyen' : 'ko');
  div.setAttribute('role', 'status');
  div.innerHTML = html`<div class="retour-txt">${icone(juste ? 'circle-check' : points ? 'circle-alert' : 'circle-x')}<div>${texte}</div></div>
    <button type="button" class="btn grand">${juste ? 'Suivant' : 'Compris'}</button>`;
  zone.appendChild(div);
  let parti = false;
  const aller = () => { if (parti) return; parti = true; document.removeEventListener('keydown', k); suite(); };
  const k = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aller(); } };
  div.querySelector('button').onclick = aller;
  setTimeout(() => document.addEventListener('keydown', k), 150);
  if (juste && auto) setTimeout(aller, auto);
  div.querySelector('button').focus({ preventScroll: true });
  div.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
