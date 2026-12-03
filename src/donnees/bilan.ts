/**
 * Le bilan de saison d'une période (src/metier/bilan.ts ; D-029), d'après
 * les données gardées dans l'appareil : la page « Bilan de saison » et son
 * tableur le lisent ici.
 */
import { compteursDuBilan, lignesDuBilan, totalDuBilan, type CompteurDuBilan, type LigneDuBilan, type TotalDuBilan } from '../metier/bilan.ts';
import type { Etendue } from '../metier/consommation.ts';
import { surfaceDe } from '../metier/reglages.ts';
import { lecteurDesReglages } from './arrosages.ts';
import { arrosagesFaitsGardes } from './arrosages-faits.ts';
import type { Magasin } from './magasin.ts';
import { relevesGardes } from './releves.ts';

export type Bilan = { lignes: LigneDuBilan[]; total: TotalDuBilan; compteurs: CompteurDuBilan[] };

/** Le bilan d'une période : les mm et m³ estimés par zone et par façon, et les m³ lus aux deux compteurs. */
export function bilanGarde(magasin: Magasin, etendue: Etendue, maintenant: number): Bilan {
  const lire = lecteurDesReglages(magasin);
  const lignes = lignesDuBilan(arrosagesFaitsGardes(magasin, etendue, maintenant), (zone) => surfaceDe(zone, lire));
  return { lignes, total: totalDuBilan(lignes), compteurs: compteursDuBilan(relevesGardes(magasin), etendue) };
}
