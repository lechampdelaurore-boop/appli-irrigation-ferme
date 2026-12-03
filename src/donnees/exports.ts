/**
 * Les tableurs à exporter, d'après les données gardées dans l'appareil
 * (src/metier/exports.ts ; cahier des charges, § 4.9 ; D-028).
 */
import type { Etendue } from '../metier/consommation.ts';
import { jourEnChiffres } from '../metier/dates.ts';
import { tableurDesArrosages, tableurDesPluies, tableurDesReleves, tableurDuBilan, type SorteDExport } from '../metier/exports.ts';
import type { LectureMeteo } from '../metier/meteo.ts';
import type { Tableur } from '../metier/tableur.ts';
import { arrosagesFaitsGardes } from './arrosages-faits.ts';
import { bilanGarde } from './bilan.ts';
import type { Magasin } from './magasin.ts';
import { pluiesNotees, pluiesPrevues } from './pluies.ts';
import { relevesGardes } from './releves.ts';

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
    case 'bilan': {
      const { lignes, compteurs } = bilanGarde(magasin, etendue, maintenant);
      return tableurDuBilan(lignes, compteurs, etendue);
    }
  }
}
