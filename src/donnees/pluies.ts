/**
 * Les pluies gardées dans l'appareil (src/metier/pluie.ts ; D-021) : notées
 * au pluviomètre, et prévues la veille. La page Météo, le planning et le
 * tableur des précipitations (D-028) les lisent ici.
 */
import { COLLECTION_PLUIES, COLLECTION_PREVISIONS, estPluieNoteeValide, estPluiePrevueValide, type PluieNotee } from '../metier/pluie.ts';
import type { Magasin } from './magasin.ts';

/** Les pluies notées au pluviomètre, par jour (aussi pour le déficit de la semaine du planning). */
export function pluiesNotees(magasin: Magasin): Map<string, PluieNotee> {
  return new Map(magasin.lignes(COLLECTION_PLUIES).flatMap(({ id, valeur }) => (estPluieNoteeValide(id, valeur) ? [[id, valeur] as const] : [])));
}

/** Les pluies prévues gardées la veille, par jour. */
export function pluiesPrevues(magasin: Magasin): Map<string, number> {
  return new Map(magasin.lignes(COLLECTION_PREVISIONS).flatMap(({ id, valeur }) => (estPluiePrevueValide(id, valeur) ? [[id, valeur.mm] as const] : [])));
}
