/**
 * Les relevés des compteurs gardés dans l'appareil (src/metier/compteurs.ts ;
 * D-018) : l'onglet Compteurs et le tableur des relevés (D-028) les lisent
 * ici.
 */
import { COLLECTION_RELEVES, estReleveValide, type ReleveRange } from '../metier/compteurs.ts';
import type { Magasin } from './magasin.ts';

/** Les relevés des deux compteurs gardés dans l'appareil. */
export function relevesGardes(magasin: Magasin): ReleveRange[] {
  return magasin.lignes(COLLECTION_RELEVES).flatMap(({ id, valeur }) => (estReleveValide(valeur) ? [{ id, releve: valeur }] : []));
}
