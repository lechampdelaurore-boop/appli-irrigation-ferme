/**
 * Dates et heures écrites comme à l'écran de la maquette (« mardi 7 juillet »,
 * « 18 h 12 »), toujours à l'heure de la ferme (Europe/Paris), quel que soit
 * le fuseau de l'appareil.
 */
import { FUSEAU_DE_LA_FERME } from './temps.ts';

const JOUR = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: FUSEAU_DE_LA_FERME });
const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone: FUSEAU_DE_LA_FERME });
const CHIFFRES_DU_JOUR = new Intl.DateTimeFormat('fr-FR', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: FUSEAU_DE_LA_FERME });
const CHIFFRES_DE_L_HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: FUSEAU_DE_LA_FERME });

/** « mardi 7 juillet » */
export function ecrireJour(date: Date): string {
  return JOUR.format(date);
}

/** « 18 h 12 », « 7 h 05 » */
export function ecrireHeure(date: Date): string {
  const parties = HEURE.formatToParts(date);
  const heure = parties.find((p) => p.type === 'hour')?.value ?? '';
  const minute = parties.find((p) => p.type === 'minute')?.value ?? '';
  return `${Number(heure)} h ${minute}`;
}

/** « 2026-12-02 » : le jour à l'heure de la ferme, dans l'ordre qui se trie (noms de fichiers). */
export function jourEnChiffres(date: Date): string {
  const parties = CHIFFRES_DU_JOUR.formatToParts(date);
  const partie = (type: Intl.DateTimeFormatPartTypes) => parties.find((p) => p.type === type)?.value ?? '';
  return `${partie('year')}-${partie('month')}-${partie('day')}`;
}

/**
 * « 2026-12-02T14:05 » : la date et l'heure à la ferme, à la minute, comme
 * les écrit un champ « date et heure » du navigateur.
 */
export function dateHeureDeLaFerme(date: Date): string {
  const parties = CHIFFRES_DE_L_HEURE.formatToParts(date);
  const partie = (type: Intl.DateTimeFormatPartTypes) => parties.find((p) => p.type === type)?.value ?? '';
  return `${jourEnChiffres(date)}T${partie('hour')}:${partie('minute')}`;
}

/** La première lettre en capitale (« Mardi 7 juillet »). */
export function capitale(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** « à 18 h 12 » le jour même, « le mardi 1 décembre à 18 h 12 » un autre jour. */
export function ecrireQuand(heure: Date, maintenant: Date): string {
  const aLHeure = `à ${ecrireHeure(heure)}`;
  const jour = ecrireJour(heure);
  return jour === ecrireJour(maintenant) ? aLHeure : `le ${jour} ${aLHeure}`;
}
