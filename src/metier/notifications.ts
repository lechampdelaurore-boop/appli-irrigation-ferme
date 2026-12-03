/**
 * Les notifications de l'appli (cahier des charges, § 4.2 bis et § 4.7 ;
 * maquette version 17 ; D-035, D-039) : ce qu'une notification contient, et
 * les heures de silence. Le serveur les envoie, même appli fermée
 * (serveur/veille.ts) ; le service worker de l'appareil les montre
 * (src/hors-reseau/sw.ts). Les deux lisent ces règles ici : ce fichier
 * n'importe rien, pour que le service worker reste petit.
 */

/** Le titre de toutes les notifications de l'appli (maquette : « Irrigation »). */
const TITRE = 'Irrigation';

/** La page Météo (src/navigation.ts), où le bandeau de chaque alerte reste visible. */
const PAGE_METEO = '/';
/** La page Semaine (src/navigation.ts), où « Ce soir, au programmateur » dit quoi régler. */
const PAGE_SEMAINE = '/semaine';

/**
 * Ce qu'une notification montre : son titre, son texte, son étiquette (une
 * notification nouvelle remplace celle de même étiquette encore affichée) et
 * la page de l'appli qu'ouvre un toucher.
 */
export type ContenuDeNotification = { titre: string; texte: string; etiquette: string; adresse: string };

/** Une alerte : son texte est celui du bandeau de la Météo, qu'elle ouvre. */
export function contenuDAlerte(texte: string, etiquette: string): ContenuDeNotification {
  return { titre: TITRE, texte, etiquette, adresse: PAGE_METEO };
}

/**
 * Le rappel « Pensez au programmateur ce soir » (§ 4.2 bis, D-039) : son
 * texte vient de src/metier/rappel-du-soir.ts ; il ouvre la Semaine, où est
 * la liste du soir.
 */
export function contenuDuRappelDuSoir(texte: string): ContenuDeNotification {
  return { titre: TITRE, texte, etiquette: 'rappel-du-soir', adresse: PAGE_SEMAINE };
}

/** La notification d'essai, envoyée à un seul appareil depuis les réglages. */
export const NOTIFICATION_D_ESSAI: ContenuDeNotification = {
  titre: TITRE,
  texte: 'Notification d’essai : les alertes météo arriveront ainsi sur cet appareil.',
  etiquette: 'essai',
  adresse: '/reglages',
};

/**
 * Ce que montre le service worker pour un message illisible : le navigateur
 * exige une notification par message reçu.
 */
export const NOTIFICATION_PAR_DEFAUT: ContenuDeNotification = { titre: TITRE, texte: 'Ouvrez l’appli pour voir les alertes météo.', etiquette: 'irrigation', adresse: PAGE_METEO };

const TITRE_MAX = 100;
const TEXTE_MAX = 500;
/** Une étiquette sert aussi de « sujet » au service de notification (RFC 8030, § 5.4) : 32 signes au plus, de cet alphabet. */
export const ETIQUETTE = /^[A-Za-z0-9_-]{1,32}$/;
const ADRESSE_MAX = 200;

const estTexte = (x: unknown, max: number): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= max;

/** Une page de cette appli : un chemin qui commence par une seule barre, jamais l'adresse d'un autre site. */
export function estPageDeLAppli(x: unknown): x is string {
  return typeof x === 'string' && x.length <= ADRESSE_MAX && x.startsWith('/') && !x.startsWith('//') && !x.includes('\\');
}

/** Le contenu d'une notification reçue, vérifié ; `null` s'il est mal formé. */
export function lireUnContenuDeNotification(x: unknown): ContenuDeNotification | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null;
  if (Object.keys(x).sort().join() !== 'adresse,etiquette,texte,titre') return null;
  const { titre, texte, etiquette, adresse } = x as Record<string, unknown>;
  if (!estTexte(titre, TITRE_MAX) || !estTexte(texte, TEXTE_MAX)) return null;
  if (typeof etiquette !== 'string' || !ETIQUETTE.test(etiquette) || !estPageDeLAppli(adresse)) return null;
  return { titre, texte, etiquette, adresse };
}

/** Les heures de silence (§ 4.7) : facultatives ; « de » et « à », heures de la ferme, « 21:00 ». */
export type HeuresDeSilence = { allumees: boolean; de: string; a: string };

/**
 * Vrai si l'heure de la ferme `heure` (« 23:10 ») tombe dans les heures de
 * silence : de « de » compris à « à » non compris, par-dessus minuit si « à »
 * vient avant « de ». « De » égal à « à » : aucune heure de silence.
 */
export function estEnSilence(heure: string, silence: HeuresDeSilence): boolean {
  const { allumees, de, a } = silence;
  if (!allumees || de === a) return false;
  return de < a ? heure >= de && heure < a : heure >= de || heure < a;
}
