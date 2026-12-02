/**
 * Le calendrier des dates que François note lui-même (un relevé de compteur,
 * par exemple) : « 2026-07-06T07:50 », date et heure à la ferme
 * (Europe/Paris), à la minute, comme les écrit un champ « date et heure » du
 * navigateur. Les calculs se font sur cette horloge, où chaque jour compte
 * 24 heures : un relevé de 7 h 50 est à 7 jours pile de celui de 7 h 50 la
 * semaine d'avant, changement d'heure ou pas.
 */
import { MILLISECONDES_PAR_MINUTE } from './temps.ts';

const DATE_HEURE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/**
 * Les dates de cette horloge sont rangées comme des instants UTC : les écrire
 * « en UTC » rend exactement la date et l'heure notées, sans aucun décalage.
 */
const SANS_DECALAGE = 'UTC';
const JOUR_DU_MOIS = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: SANS_DECALAGE });
const DATE_COMPLETE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: SANS_DECALAGE });

/**
 * Minutes écoulées depuis le 1er janvier 1970 à 0 h, sur l'horloge de la
 * ferme ; `null` si la date-heure est mal écrite ou n'existe pas (31 avril,
 * 24 h…).
 */
export function minutesDeLaFerme(dateHeure: string): number | null {
  const morceaux = DATE_HEURE.exec(dateHeure);
  if (!morceaux) return null;
  const [annee = 0, mois = 0, jour = 0, heure = 0, minute = 0] = morceaux.slice(1).map(Number);
  const instant = new Date(Date.UTC(annee, mois - 1, jour, heure, minute));
  // Relue, une date qui n'existe pas déborde sur la suivante : elle ne se relit pas à l'identique.
  return instant.toISOString().startsWith(dateHeure) ? instant.getTime() / MILLISECONDES_PAR_MINUTE : null;
}

/** Le premier du mois s'écrit « 1er », comme à la main. */
function ecrireAvec(format: Intl.DateTimeFormat, dateHeure: string): string {
  const minutes = minutesDeLaFerme(dateHeure);
  if (minutes === null) throw new Error(`Date ${dateHeure} illisible`);
  return format
    .formatToParts(new Date(minutes * MILLISECONDES_PAR_MINUTE))
    .map((partie) => (partie.type === 'day' && partie.value === '1' ? '1er' : partie.value))
    .join('');
}

/** « 6 juillet », « 1er juillet » */
export function ecrireJourDuMois(dateHeure: string): string {
  return ecrireAvec(JOUR_DU_MOIS, dateHeure);
}

/** « lundi 6 juillet 2026 » */
export function ecrireDateComplete(dateHeure: string): string {
  return ecrireAvec(DATE_COMPLETE, dateHeure);
}

/** « 7 h 50 », « 18 h 05 » */
export function ecrireHeureDe(dateHeure: string): string {
  const [, , , , heure = '', minute = ''] = DATE_HEURE.exec(dateHeure) ?? [];
  return `${Number(heure)} h ${minute}`;
}
