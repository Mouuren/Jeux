/* modes/anglais.js : vocabulaire anglais progressif.
   - 6 niveaux (A1 à C2). Chaque partie : les mots à revoir du jour (au plus 6), puis des mots nouveaux.
   - Moitié anglais → français, moitié français → anglais. Réponse tapée, accents et articles ignorés,
     une faute de frappe tolérée sur les mots de 5 lettres et plus.
   - Répétition espacée en 5 boîtes : réussi, le mot monte et revient plus tard (1, 3, 7, 14, 30 jours) ;
     raté, il retourne en boîte 1 (demain).
   - Le niveau monte quand 80 % des mots du niveau sont en boîte 3 ou plus.
   Élément importé : { id, niveau: 'A1'…'C2', theme, type?, en, fr, alt_en?: [], alt_fr?: [], exemple? } */
import { retour } from '../moteur/jeu.js';
import { parties } from '../moteur/moteur.js';
import { echapper, html, normaliser, distance, ajouterJours, melanger, tirerPondere, pourcent } from '../moteur/outils.js';

export const NIVEAUX = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const INTERVALLES = [1, 3, 7, 14, 30];
const PAR_PARTIE = 10, MAX_REVOIR = 6, SEUIL = .8;
const rangNiveau = n => Math.max(0, NIVEAUX.indexOf(n));

export function acceptees(d, sens) {
  return sens === 'en-fr' ? [d.fr, ...(d.alt_fr ?? [])] : [d.en, ...(d.alt_en ?? [])];
}
/** Compare une réponse tapée : 'juste', 'presque' (faute de frappe) ou 'faux' */
export function comparer(tape, bonnes) {
  const t = normaliser(tape);
  if (!t) return 'faux';
  const liste = bonnes.flatMap(b => String(b).split(/\s*[/;]\s*/)).map(normaliser).filter(Boolean);
  if (liste.includes(t)) return 'juste';
  if (liste.some(b => b.length >= 5 && distance(t, b) <= 1)) return 'presque';
  return 'faux';
}

/** Avancement du niveau : part des mots du niveau en boîte 3 ou plus */
export function avancement(mots, vus, niveau) {
  const duNiveau = mots.filter(m => m.niveau === niveau);
  const acquis = duNiveau.filter(m => (vus.get(m.id)?.boite ?? 0) >= 3).length;
  return { total: duNiveau.length, acquis, pct: pourcent(acquis, duNiveau.length) };
}

let nettoyer = null;
export default {
  exemple: { id: 'en-a1-0001', niveau: 'A1', theme: 'Maison', type: 'nom', en: 'house', fr: 'maison', alt_en: ['home'], alt_fr: [], exemple: 'Their house is near the station.' },
  niveau: p => p.niveaux.anglais ?? 'A1',

  async preparer(api) {
    const { jour, alea, type } = api;
    const niveau = api.parametres.niveaux.anglais ?? 'A1';
    const mots = await api.contenus();
    if (!mots.length) return [];
    const vus = await api.suivi();
    // Mots déjà tirés dans une autre partie qui n'a pas encore compté (ex. demain préparé aujourd'hui)
    const exclus = new Set();
    for (const p of await parties()) if (p.mode === 'anglais' && p.type === 'jour' && p.jour !== jour && p.etat !== 'finie') for (const e of p.elements) exclus.add(e.id);

    let choisis = [];
    if (type === 'entrainement') {
      const connus = mots.filter(m => vus.has(m.id));
      choisis = tirerPondere(connus.length ? connus : mots.filter(m => rangNiveau(m.niveau) <= rangNiveau(niveau)), PAR_PARTIE, m => 1 + (5 - (vus.get(m.id)?.boite ?? 1)), alea);
      return melanger(choisis, alea).map((m, i) => ({ id: m.id, sens: i % 2 ? 'fr-en' : 'en-fr' }));
    }
    const aRevoir = mots.filter(m => { const s = vus.get(m.id); return s?.revoir_le && s.revoir_le <= jour && !exclus.has(m.id); })
      .sort((a, b) => (vus.get(a.id).boite - vus.get(b.id).boite) || vus.get(a.id).revoir_le.localeCompare(vus.get(b.id).revoir_le));
    choisis.push(...aRevoir.slice(0, MAX_REVOIR));
    // Mots nouveaux : niveau actuel d'abord, puis le suivant si le niveau est épuisé
    for (let r = rangNiveau(niveau); r < NIVEAUX.length && choisis.length < PAR_PARTIE; r++) {
      const nouveaux = mots.filter(m => m.niveau === NIVEAUX[r] && !vus.has(m.id) && !exclus.has(m.id) && !choisis.includes(m));
      choisis.push(...tirerPondere(nouveaux, PAR_PARTIE - choisis.length, () => 1, alea));
    }
    // Encore de la place : plus de révisions, puis les mots vus il y a le plus longtemps
    if (choisis.length < PAR_PARTIE) choisis.push(...aRevoir.slice(MAX_REVOIR, MAX_REVOIR + PAR_PARTIE - choisis.length));
    if (choisis.length < PAR_PARTIE) {
      const anciens = mots.filter(m => vus.has(m.id) && !choisis.includes(m) && !exclus.has(m.id))
        .sort((a, b) => (vus.get(a.id).dernier_vu ?? '').localeCompare(vus.get(b.id).dernier_vu ?? ''));
      choisis.push(...anciens.slice(0, PAR_PARTIE - choisis.length));
    }
    return melanger(choisis, alea).map((m, i) => ({ id: m.id, sens: i % 2 ? 'fr-en' : 'en-fr', nouveau: !vus.has(m.id) }));
  },

  afficher(zone, { element, contenu, repondre }) {
    const d = contenu.donnees, sens = element.sens;
    const mot = sens === 'en-fr' ? d.en : d.fr;
    zone.innerHTML = html`
      <div class="question mot">
        <div class="sur-question"><span class="tag">${sens === 'en-fr' ? 'Anglais → Français' : 'Français → Anglais'}</span>
          <span class="tag">${echapper(contenu.niveau ?? '')}</span>${element.nouveau ? '<span class="tag accent">Nouveau</span>' : ''}</div>
        <div class="mot-carte">
          <span class="mot-texte" lang="${sens === 'en-fr' ? 'en' : 'fr'}">${echapper(mot)}</span>
          ${d.type || contenu.theme ? `<small>${echapper([d.type, contenu.theme].filter(Boolean).join(' · '))}</small>` : ''}
        </div>
        <form class="mot-form" autocomplete="off">
          <label class="champ"><span>${sens === 'en-fr' ? 'En français' : 'En anglais'}</span>
            <input type="text" id="mot-reponse" lang="${sens === 'en-fr' ? 'fr' : 'en'}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" required></label>
          <div class="mot-actions">
            <button type="button" class="btn secondaire grand" id="mot-passer">Je ne sais pas</button>
            <button type="submit" class="btn grand">Valider</button>
          </div>
        </form>
      </div>`;
    const champ = zone.querySelector('#mot-reponse');
    setTimeout(() => champ.focus({ preventScroll: true }), 60);
    let fait = false;
    const finir = tape => {
      if (fait) return;
      fait = true;
      champ.disabled = true;
      zone.querySelectorAll('.mot-form button').forEach(b => { b.disabled = true; });
      const bonnes = acceptees(d, sens);
      const res = tape == null ? 'faux' : comparer(tape, bonnes);
      const juste = res !== 'faux';
      const texte = html`${res === 'presque' ? 'Presque : attention à l\'orthographe. ' : juste ? 'Bonne réponse. ' : ''}<strong>${echapper(mot)}</strong> = <strong>${echapper(bonnes[0])}</strong>
        ${bonnes.length > 1 ? `<small>(aussi : ${echapper(bonnes.slice(1).join(', '))})</small>` : ''}
        ${d.exemple ? `<p class="exemple" lang="en">${echapper(d.exemple)}</p>` : ''}`;
      retour(zone.querySelector('.question'), { juste, texte, auto: res === 'juste' ? 1400 : 0 }, () => repondre({ juste, reponse: tape ?? '', detail: res }));
    };
    zone.querySelector('form').onsubmit = e => { e.preventDefault(); if (champ.value.trim()) finir(champ.value); };
    zone.querySelector('#mot-passer').onclick = () => finir(null);
    nettoyer = null;
  },
  quitter() { nettoyer?.(); },

  corriger({ element, contenu, reponse }) {
    if (!contenu) return '';
    const d = contenu.donnees, sens = element.sens;
    const de = sens === 'en-fr' ? d.en : d.fr, vers = acceptees(d, sens)[0];
    return html`<strong lang="${sens === 'en-fr' ? 'en' : 'fr'}">${echapper(de)}</strong> → <strong>${echapper(vers)}</strong>
      ${reponse.juste ? (reponse.detail === 'presque' ? ` <small>(tu as écrit « ${echapper(reponse.reponse)} »)</small>` : '') : `<p>Ta réponse : <span class="barre">${echapper(reponse.reponse || '—')}</span></p>`}
      ${d.exemple ? `<p class="explication" lang="en">${echapper(d.exemple)}</p>` : ''}`;
  },

  // Suivi propre à l'anglais : les 5 boîtes
  suivi(partie, vus) {
    if (partie.type === 'entrainement') return [];
    return (partie.reponses ?? []).filter(r => r.id).map(r => {
      const s = vus.get(r.id);
      const avant = s?.boite ?? 0;
      const boite = r.juste ? Math.min(5, Math.max(1, avant) + 1) : 1;
      return { id: r.id, contenu_id: r.id, mode: 'anglais', nb_vu: (s?.nb_vu ?? 0) + 1, nb_juste: (s?.nb_juste ?? 0) + (r.juste ? 1 : 0),
        dernier_vu: partie.jour, boite, revoir_le: ajouterJours(partie.jour, INTERVALLES[boite - 1]), retour_fait: false };
    });
  },

  async progression(partie, p, api) {
    const niveau = p.niveaux.anglais ?? 'A1';
    const r = rangNiveau(niveau);
    if (r >= NIVEAUX.length - 1) return null;
    const { total, pct } = avancement(await api.contenus(), await api.suivi(), niveau);
    if (total && pct >= SEUIL * 100) { partie.niveauMonte = NIVEAUX[r + 1]; return { anglais: NIVEAUX[r + 1] }; }
    return null;
  },

  async apresPartie(partie) {
    if (partie.type === 'entrainement') return '';
    const { lireParametres } = await import('../moteur/moteur.js');
    const p = await lireParametres(), { stock } = await import('../moteur/moteur.js');
    const niveau = p.niveaux.anglais;
    const a = avancement(await stock.contenusDuMode('anglais'), await stock.suivi(), niveau);
    return html`<div class="carte avancement">
      ${partie.niveauMonte ? `<strong class="monte">Niveau ${echapper(partie.niveauMonte)} débloqué !</strong>` : ''}
      <div class="av-ligne"><span>Niveau ${echapper(niveau)}</span><span class="num">${a.acquis} / ${a.total} mots acquis</span></div>
      <div class="progression accent" style="--valeur:${a.pct}%"><span></span></div>
      <small class="doux">Le niveau suivant se débloque à 80 % (mots revus et réussis au moins deux fois).</small></div>`;
  },

  verifier(e) {
    if (!NIVEAUX.includes(e.niveau)) return '« niveau » doit valoir A1, A2, B1, B2, C1 ou C2.';
    if (!e.en || typeof e.en !== 'string') return '« en » (le mot anglais) manquant.';
    if (!e.fr || typeof e.fr !== 'string') return '« fr » (la traduction) manquante.';
    for (const k of ['alt_en', 'alt_fr']) if (e[k] != null && (!Array.isArray(e[k]) || e[k].some(x => typeof x !== 'string'))) return `« ${k} » doit être une liste de textes.`;
    return null;
  },
};
