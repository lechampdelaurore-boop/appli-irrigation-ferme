/**
 * Les tableurs à exporter, d'après les données gardées dans l'appareil
 * (src/metier/exports.ts ; cahier des charges, § 4.9 ; D-028).
 */
import { arrosagesFaits, type ArrosageFait } from '../metier/arrosages-faits.ts';
import { lundiDe } from '../metier/calendrier.ts';
import type { Etendue } from '../metier/consommation.ts';
import { jourEnChiffres } from '../metier/dates.ts';
import { tableurDesArrosages, tableurDesPluies, tableurDesReleves, type SorteDExport } from '../metier/exports.ts';
import type { LectureMeteo } from '../metier/meteo.ts';
import { COLLECTION_PLANNING, lireIdDuPlan } from '../metier/planning.ts';
import type { Tableur } from '../metier/tableur.ts';
import { arrosagesGardes, lecteurDesReglages } from './arrosages.ts';
import type { Magasin } from './magasin.ts';
import { pluiesNotees, pluiesPrevues } from './pluies.ts';
import { relevesGardes } from './releves.ts';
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

/** Les arrosages faits d'une période (src/metier/arrosages-faits.ts), d'après les minuteurs, le planning et les cases gardés. */
function arrosagesFaitsGardes(magasin: Magasin, etendue: Etendue, maintenant: number): ArrosageFait[] {
  const lignes = lignesDesSemaines(magasin, lundisDuPlanning(magasin, etendue), maintenant);
  return arrosagesFaits(arrosagesGardes(magasin), lignes, cochesGardees(magasin), etendue, maintenant, lecteurDesReglages(magasin));
}

/** Le tableur d'une sorte de données sur une période ; `lecture` : la dernière lecture de la météo, pour la pluie estimée. */
export function tableurAExporter(magasin: Magasin, sorte: SorteDExport, etendue: Etendue, maintenant: number, lecture: LectureMeteo | null): Tableur {
  switch (sorte) {
    case 'arrosages':
      return tableurDesArrosages(arrosagesFaitsGardes(magasin, etendue, maintenant), etendue);
    case 'releves':
      return tableurDesReleves(relevesGardes(magasin), etendue);
    case 'pluies': {
      const pluies = pluiesNotees(magasin);
      const mesurees = new Map([...pluies].map(([jour, pluie]) => [jour, pluie.mm] as const));
      const notes = new Map([...pluies].flatMap(([jour, pluie]) => (pluie.note ? [[jour, pluie.note] as const] : [])));
      return tableurDesPluies({ lecture, prevues: pluiesPrevues(magasin), mesurees }, notes, etendue, jourEnChiffres(new Date(maintenant)));
    }
  }
}
