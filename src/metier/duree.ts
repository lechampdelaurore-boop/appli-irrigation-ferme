/**
 * Durée d'un arrosage (cahier des charges, § 4.2 point 2) : mm ÷ mm/h, en
 * minutes entières arrondies au plus près, une minute au moins. Sans mm/h
 * connu, la durée est inconnue (« — »), jamais inventée.
 */
import { INCONNU } from './nombres.ts';
import { MINUTES_PAR_HEURE } from './temps.ts';

const DUREE_MINIMALE_MINUTES = 1;

/** Minutes d'arrosage pour apporter `mm` avec un matériel de `mmParHeure` ; inconnue si l'un manque. */
export function dureeEnMinutes(mm: number | null, mmParHeure: number | null): number | null {
  if (mm === null || mmParHeure === null || !(mm > 0) || !(mmParHeure > 0)) return null;
  return Math.max(DUREE_MINIMALE_MINUTES, Math.round((mm / mmParHeure) * MINUTES_PAR_HEURE));
}

/** « 40 min », « 1 h 40 », « 2 h 05 » ; « — » si inconnue. */
export function ecrireDuree(minutes: number | null): string {
  if (minutes === null) return INCONNU;
  if (minutes < MINUTES_PAR_HEURE) return `${minutes} min`;
  const heures = Math.floor(minutes / MINUTES_PAR_HEURE);
  const reste = minutes % MINUTES_PAR_HEURE;
  return `${heures} h ${String(reste).padStart(2, '0')}`;
}
