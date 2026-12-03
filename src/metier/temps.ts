/**
 * Conversions de temps nommées (AGENTS.md : aucun nombre d'unité en dur dans
 * le code métier).
 */
export const MILLISECONDES_PAR_SECONDE = 1000;
export const SECONDES_PAR_MINUTE = 60;
export const MINUTES_PAR_HEURE = 60;
const HEURES_PAR_JOUR = 24;

export const SECONDES_PAR_HEURE = SECONDES_PAR_MINUTE * MINUTES_PAR_HEURE;
export const MILLISECONDES_PAR_MINUTE = MILLISECONDES_PAR_SECONDE * SECONDES_PAR_MINUTE;
export const MILLISECONDES_PAR_HEURE = MILLISECONDES_PAR_MINUTE * MINUTES_PAR_HEURE;
export const MILLISECONDES_PAR_JOUR = MILLISECONDES_PAR_HEURE * HEURES_PAR_JOUR;
export const MINUTES_PAR_JOUR = MINUTES_PAR_HEURE * HEURES_PAR_JOUR;

/** Le fuseau des dates métier (AGENTS.md, règles invariantes). */
export const FUSEAU_DE_LA_FERME = 'Europe/Paris';
