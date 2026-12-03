/**
 * Le rappel du soir (cahier des charges, § 4.2 bis ; maquette version 17 ;
 * D-039) : « Pensez au programmateur ce soir », une notification
 * facultative, éteinte par défaut, à l'heure que François choisit dans les
 * réglages. Le serveur l'envoie, même appli fermée (serveur/veille.ts), les
 * soirs où la liste « Ce soir, au programmateur » a au moins une vanne ;
 * ce fichier dit quand elle part et ce qu'elle dit.
 */
import { ecrireDuree } from './duree.ts';
import { pluriel } from './nombres.ts';
import { MINUTES_PAR_HEURE } from './temps.ts';

/**
 * Le rappel part dans l'heure qui suit l'heure choisie, jamais après
 * minuit : manqué (serveur arrêté, heures de silence), il ne part pas au
 * milieu de la nuit.
 */
const FENETRE_DU_RAPPEL_MIN = MINUTES_PAR_HEURE;

/** Minutes depuis minuit d'une heure de la journée bien écrite (« 18:30 » : 1 110). */
function minutesDepuisMinuit(heure: string): number {
  const [heures = 0, minutes = 0] = heure.split(':').map(Number);
  return heures * MINUTES_PAR_HEURE + minutes;
}

/** Vrai si l'heure de la ferme `heure` (« 18:42 ») tombe dans l'heure qui suit l'heure du rappel `rappel` (« 18:30 »), le même jour. */
export function estLHeureDuRappel(heure: string, rappel: string): boolean {
  const ecart = minutesDepuisMinuit(heure) - minutesDepuisMinuit(rappel);
  return ecart >= 0 && ecart < FENETRE_DU_RAPPEL_MIN;
}

/**
 * Ce que dit le rappel : « Pensez au programmateur ce soir : 3 vannes,
 * 4 h 10 en tout. » ; une seule vanne : « 1 vanne, 2 h 00. » ; une durée
 * inconnue (le mm/h des blocs, ou les mm d'une zone, pas notés) : « 3 vannes. »
 */
export function texteDuRappelDuSoir(vannes: number, totalMinutes: number | null): string {
  const debut = `Pensez au programmateur ce soir : ${pluriel(vannes, 'vanne', 'vannes')}`;
  if (totalMinutes === null) return `${debut}.`;
  return `${debut}, ${ecrireDuree(totalMinutes)}${vannes > 1 ? ' en tout' : ''}.`;
}
