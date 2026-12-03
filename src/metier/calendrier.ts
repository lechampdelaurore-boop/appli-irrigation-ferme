/**
 * Le calendrier des dates que François note lui-même (un relevé de compteur,
 * par exemple) : « 2026-07-06T07:50 », date et heure à la ferme
 * (Europe/Paris), à la minute, comme les écrit un champ « date et heure » du
 * navigateur. Les calculs se font sur cette horloge, où chaque jour compte
 * 24 heures : un relevé de 7 h 50 est à 7 jours pile de celui de 7 h 50 la
 * semaine d'avant, changement d'heure ou pas.
 */
import { MILLISECONDES_PAR_MINUTE, MINUTES_PAR_JOUR } from './temps.ts';

const DATE_HEURE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
/** Un jour de cette horloge : « 2026-07-06 ». */
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
/** Le début d'un jour, à 0 h. */
const MINUIT = 'T00:00';
export const JOURS_PAR_SEMAINE = 7;
/** `getUTCDay` compte depuis le dimanche (0) : le lundi est le jour 1. */
const LUNDI = 1;

/**
 * Les dates de cette horloge sont rangées comme des instants UTC : les écrire
 * « en UTC » rend exactement la date et l'heure notées, sans aucun décalage.
 */
const SANS_DECALAGE = 'UTC';
const JOUR_DU_MOIS = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: SANS_DECALAGE });
const DATE_COMPLETE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: SANS_DECALAGE });
const JOUR_MOIS_ANNEE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: SANS_DECALAGE });
const MOIS_ANNEE = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: SANS_DECALAGE });
const MOIS_COURT = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: SANS_DECALAGE });
const MOIS_INITIALE = new Intl.DateTimeFormat('fr-FR', { month: 'narrow', timeZone: SANS_DECALAGE });
const JOUR_ET_DATE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: SANS_DECALAGE });
const JOUR_COURT = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', timeZone: SANS_DECALAGE });
const JOUR_ET_NUMERO = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', timeZone: SANS_DECALAGE });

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
  return ecrireHeureDuJour(`${heure}:${minute}`);
}

/** Minutes de cette horloge au début du jour « 2026-07-06 », à 0 h ; `null` si le jour n'existe pas. */
export function minutesDuJour(jour: string): number | null {
  return JOUR.test(jour) ? minutesDeLaFerme(`${jour}${MINUIT}`) : null;
}

/** Vrai pour un jour bien écrit qui existe : « 2026-07-06 ». */
export function estJour(x: unknown): x is string {
  return typeof x === 'string' && minutesDuJour(x) !== null;
}

/** Une heure de la journée, « 21:00 », comme l'écrit un champ « heure » du navigateur. */
const HEURE_DU_JOUR = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Vrai pour une heure de la journée bien écrite, de « 00:00 » à « 23:59 ». */
export function estHeureDuJour(x: unknown): x is string {
  return typeof x === 'string' && HEURE_DU_JOUR.test(x);
}

/** « 18 h 30 », « 6 h 05 » : une heure de la journée (« 18:30 ») comme à l'écran. */
export function ecrireHeureDuJour(heure: string): string {
  const [heures = '', minutes = ''] = heure.split(':');
  return `${Number(heures)} h ${minutes}`;
}

/** Le jour « AAAA-MM-JJ » d'une date-heure de cette horloge, ou d'un nombre de minutes. */
export function jourDe(dateHeureOuMinutes: string | number): string {
  if (typeof dateHeureOuMinutes === 'string') return dateHeureOuMinutes.slice(0, 10);
  return new Date(dateHeureOuMinutes * MILLISECONDES_PAR_MINUTE).toISOString().slice(0, 10);
}

/** Minutes de cette horloge au début d'un jour bien écrit ; une erreur sinon (une faute de l'appli, pas une saisie). */
export function minutesAMinuit(jour: string): number {
  const minutes = minutesDuJour(jour);
  if (minutes === null) throw new Error(`Jour ${jour} illisible`);
  return minutes;
}

/** « 2026-07-06 » plus `n` jours (moins, si `n` est négatif). */
export function ajouterJours(jour: string, n: number): string {
  return jourDe(minutesAMinuit(jour) + n * MINUTES_PAR_JOUR);
}

/** Le lundi de la semaine d'un jour (la semaine va du lundi au dimanche). */
export function lundiDe(jour: string): string {
  const jourDeLaSemaine = new Date(minutesAMinuit(jour) * MILLISECONDES_PAR_MINUTE).getUTCDay();
  return ajouterJours(jour, -((jourDeLaSemaine - LUNDI + JOURS_PAR_SEMAINE) % JOURS_PAR_SEMAINE));
}

/** Le premier jour du mois d'un jour : « 2026-07-01 ». */
export function premierDuMois(jour: string): string {
  return `${jour.slice(0, 8)}01`;
}

/** Le premier du mois, `n` mois plus tard (plus tôt, si `n` est négatif). */
export function ajouterMois(jour: string, n: number): string {
  const date = new Date(minutesAMinuit(premierDuMois(jour)) * MILLISECONDES_PAR_MINUTE);
  date.setUTCMonth(date.getUTCMonth() + n);
  return jourDe(date.getTime() / MILLISECONDES_PAR_MINUTE);
}

/**
 * Le même jour, un mois plus tard : du 3 novembre au 3 décembre ; le
 * dernier jour du mois suivant quand ce jour lui manque (du 31 janvier au
 * 28 février).
 */
export function unMoisPlusTard(jour: string): string {
  const memeJour = `${ajouterMois(jour, 1).slice(0, 8)}${jour.slice(8)}`;
  const dernierDuMoisSuivant = ajouterJours(ajouterMois(jour, 2), -1);
  return memeJour < dernierDuMoisSuivant ? memeJour : dernierDuMoisSuivant;
}

/** L'année d'un jour : 2026 pour « 2026-12-03 ». */
export function anneeDe(jour: string): number {
  return Number(jour.slice(0, 4));
}

/** Le 1er janvier d'une année : « 2026-01-01 ». */
export function premierJourDeLAnnee(annee: number): string {
  return `${String(annee).padStart(4, '0')}-01-01`;
}

/** « 1er décembre 2025 » */
export function ecrireJourMoisAnnee(jour: string): string {
  return ecrireAvec(JOUR_MOIS_ANNEE, `${jour}${MINUIT}`);
}

/** « novembre 2026 » */
export function ecrireMoisAnnee(jour: string): string {
  return ecrireAvec(MOIS_ANNEE, `${jour}${MINUIT}`);
}

/** « nov », « juil », ou l'initiale « N » quand la place manque. */
export function ecrireMoisCourt(jour: string, initiale = false): string {
  return ecrireAvec(initiale ? MOIS_INITIALE : MOIS_COURT, `${jour}${MINUIT}`).replace('.', '');
}

/** « mercredi 2 décembre », « mardi 1er décembre » */
export function ecrireJourEtDate(jour: string): string {
  return ecrireAvec(JOUR_ET_DATE, `${jour}${MINUIT}`);
}

/** « jeudi 3 », « mardi 1er » : un jour de la semaine qui vient, dans une alerte. */
export function ecrireJourEtNumero(jour: string): string {
  return ecrireAvec(JOUR_ET_NUMERO, `${jour}${MINUIT}`);
}

/** « mer 2 », « mar 1er » : un jour en tête de ligne d'un tableau étroit. */
export function ecrireJourCourt(jour: string): string {
  return ecrireAvec(JOUR_COURT, `${jour}${MINUIT}`).replace('.', '');
}

/** « 30/11 » : un jour en chiffres, sous une barre du graphique. */
export function ecrireJourEnChiffres(jour: string): string {
  return `${Number(jour.slice(8, 10))}/${Number(jour.slice(5, 7))}`;
}
