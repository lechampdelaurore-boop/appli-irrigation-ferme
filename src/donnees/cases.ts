/**
 * Les cases « fait » gardées dans l'appareil (src/metier/cases.ts ; D-025) :
 * lire les lignes d'une semaine et où elles en sont, cocher à la main,
 * cocher la ligne prévue un autre jour, décocher. Chaque geste part au
 * serveur comme toute saisie (§ 7) : le téléphone et l'ordinateur ont les
 * mêmes cases.
 */
import { COLLECTION_ARROSAGES, etatDe, type ArrosageRange } from '../metier/arrosages.ts';
import { arrosagesParLigne, cocheDeLaLigne, COLLECTION_COCHES, estCocheValide, etatsDeLaSemaine, type Coche, type Ligne, type LigneEtEtat } from '../metier/cases.ts';
import { arrosagesGardes } from './arrosages.ts';
import type { Magasin } from './magasin.ts';
import { planningGarde } from './planning.ts';

/** Les cases cochées à la main, par identifiant de ligne. */
function cochesGardees(magasin: Magasin): Map<string, Coche> {
  const coches = new Map<string, Coche>();
  for (const { id, valeur } of magasin.lignes(COLLECTION_COCHES)) if (estCocheValide(id, valeur)) coches.set(id, valeur);
  return coches;
}

/** Les lignes d'une semaine (nommée par son lundi) et où elles en sont, d'après le planning, les minuteurs et les cases gardés. */
export function lignesDeLaSemaine(magasin: Magasin, lundi: string, maintenant: number): LigneEtEtat[] {
  return etatsDeLaSemaine(planningGarde(magasin, lundi), lundi, arrosagesParLigne(arrosagesGardes(magasin)), cochesGardees(magasin), maintenant);
}

/** Les arrosages au minuteur d'une ligne. */
export function arrosagesDeLaLigne(magasin: Magasin, ligne: Ligne): ArrosageRange[] {
  return arrosagesParLigne(arrosagesGardes(magasin)).get(ligne.id) ?? [];
}

/** Cocher une ligne : arrosée telle que prévue ; une ligne en partie garde les mm du minuteur et se complète jusqu'au prévu (§ 4.4). */
export function cocher(magasin: Magasin, l: LigneEtEtat): Promise<void> {
  return magasin.modifier(COLLECTION_COCHES, l.ligne.id, cocheDeLaLigne(l.ligne, l.etat));
}

/** Cocher la ligne prévue un autre jour : la zone a été arrosée hors planning le jour `le`, dans la même semaine (§ 4.4). */
export function cocherUnAutreJour(magasin: Magasin, ligne: Ligne, le: string): Promise<void> {
  const coche: Coche = { etat: 'fait-un-autre-jour', le };
  return magasin.modifier(COLLECTION_COCHES, ligne.id, coche);
}

/**
 * Décocher une ligne : sa case est effacée, et les mm notés par ses
 * minuteurs avec, une fois la question posée (§ 4.4, « Décocher une ligne
 * remplie par un minuteur demande confirmation »). Un minuteur qui tourne
 * n'est jamais effacé.
 */
export async function decocher(magasin: Magasin, ligne: Ligne, maintenant: number): Promise<void> {
  const finis = arrosagesDeLaLigne(magasin, ligne).filter((r) => etatDe(r.arrosage, maintenant) !== 'en-cours');
  const effacements = finis.map((r) => magasin.effacer(COLLECTION_ARROSAGES, r.id));
  if (magasin.valeur(COLLECTION_COCHES, ligne.id) !== undefined) effacements.push(magasin.effacer(COLLECTION_COCHES, ligne.id));
  await Promise.all(effacements);
}
