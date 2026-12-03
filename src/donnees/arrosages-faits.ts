/**
 * Les arrosages faits d'une période (src/metier/arrosages-faits.ts ;
 * D-028), d'après les minuteurs, le planning et les cases gardés dans
 * l'appareil : le tableur des arrosages et le bilan de saison (D-029) les
 * lisent ici.
 */
import { arrosagesFaits, type ArrosageFait } from '../metier/arrosages-faits.ts';
import { lundiDe } from '../metier/calendrier.ts';
import type { Etendue } from '../metier/consommation.ts';
import { COLLECTION_PLANNING, lireIdDuPlan } from '../metier/planning.ts';
import { arrosagesGardes, lecteurDesReglages } from './arrosages.ts';
import type { Magasin } from './magasin.ts';
import { cochesGardees, lignesDesSemaines } from './semaines.ts';

/** Les lundis des semaines du planning gardé qui touchent la période : les seules où une ligne a pu être cochée. */
function lundisDuPlanning(magasin: Magasin, { du, au }: Etendue): Set<string> {
  const premier = lundiDe(du);
  const lundis = new Set<string>();
  for (const { id } of magasin.lignes(COLLECTION_PLANNING)) {
    const cle = lireIdDuPlan(id);
    if (cle && cle.lundi >= premier && cle.lundi <= au) lundis.add(cle.lundi);
  }
  return lundis;
}

/** Les arrosages faits d'une période, du plus ancien au plus récent. */
export function arrosagesFaitsGardes(magasin: Magasin, etendue: Etendue, maintenant: number): ArrosageFait[] {
  const lignes = lignesDesSemaines(magasin, lundisDuPlanning(magasin, etendue), maintenant);
  return arrosagesFaits(arrosagesGardes(magasin), lignes, cochesGardees(magasin), etendue, maintenant, lecteurDesReglages(magasin));
}
