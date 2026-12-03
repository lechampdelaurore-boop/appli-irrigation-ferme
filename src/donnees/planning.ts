/**
 * Le planning de la semaine gardé dans l'appareil (src/metier/planning.ts ;
 * D-024) : lire le planning d'une semaine, écrire ou effacer le plan d'une
 * zone. Chaque écriture part au serveur comme toute saisie (§ 7) : le
 * téléphone et l'ordinateur ont le même planning.
 */
import { COLLECTION_PLANNING, estPlanValide, idDuPlan, lireIdDuPlan, type PlanDeZone, type PlanningDeLaSemaine } from '../metier/planning.ts';
import type { Facon } from '../metier/reglages.ts';
import type { LecteurDeLignes } from './lignes.ts';
import type { Magasin } from './magasin.ts';

/** Le planning gardé d'une semaine, nommée par son lundi. */
export function planningGarde(magasin: LecteurDeLignes, lundi: string): PlanningDeLaSemaine {
  const planning: Record<Facon, Map<string, PlanDeZone>> = { aspersion: new Map(), 'goutte-a-goutte': new Map() };
  const debut = `${lundi}.`;
  for (const { id, valeur } of magasin.lignes(COLLECTION_PLANNING)) {
    if (!id.startsWith(debut) || !estPlanValide(id, valeur)) continue;
    const cle = lireIdDuPlan(id);
    if (cle) planning[cle.facon].set(cle.zone.id, valeur);
  }
  return planning;
}

/** Écrit le plan d'une zone ; `null` la décoche (sa ligne est effacée). */
export function ecrirePlan(magasin: Magasin, lundi: string, facon: Facon, zone: string, plan: PlanDeZone | null): Promise<void> {
  const id = idDuPlan(lundi, facon, zone);
  return plan === null ? magasin.effacer(COLLECTION_PLANNING, id) : magasin.modifier(COLLECTION_PLANNING, id, plan);
}
