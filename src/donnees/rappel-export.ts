/**
 * Le rappel d'export d'après les données gardées dans l'appareil
 * (src/metier/rappel-export.ts ; D-030) : la page Météo le montre, la carte
 * « Fichiers et tableurs » dit le dernier fichier.
 */
import { jourEnChiffres } from '../metier/dates.ts';
import {
  COLLECTION_RAPPEL_EXPORT,
  estRappelExportValide,
  ID_DERNIER_EXPORT,
  ID_PLUS_TARD,
  jourDuRappel,
  reporterLeRappel,
  type DernierExport,
  type PlusTard,
} from '../metier/rappel-export.ts';
import { COLLECTIONS_AUTOMATIQUES } from './lignes.ts';
import type { Magasin } from './magasin.ts';

/** L'heure du dernier fichier de toutes les données ; `null` si aucun n'a été exporté. */
export function dernierExport(magasin: Magasin): number | null {
  const valeur = magasin.valeur(COLLECTION_RAPPEL_EXPORT, ID_DERNIER_EXPORT);
  return estRappelExportValide(ID_DERNIER_EXPORT, valeur) ? (valeur as DernierExport).le : null;
}

function revientLe(magasin: Magasin): string | null {
  const valeur = magasin.valeur(COLLECTION_RAPPEL_EXPORT, ID_PLUS_TARD);
  return estRappelExportValide(ID_PLUS_TARD, valeur) ? (valeur as PlusTard).revientLe : null;
}

/** L'heure de la plus ancienne donnée notée (pas celles que l'appli écrit seule) ; `null` s'il n'y en a pas. */
function plusAncienneDonnee(magasin: Magasin): number | null {
  let plusAncienne: number | null = null;
  for (const ligne of magasin.toutesLesLignes()) {
    if (ligne.efface || COLLECTIONS_AUTOMATIQUES.has(ligne.collection)) continue;
    if (plusAncienne === null || ligne.modifieLe < plusAncienne) plusAncienne = ligne.modifieLe;
  }
  return plusAncienne;
}

const jourDe = (heure: number | null) => (heure === null ? null : jourEnChiffres(new Date(heure)));

/** Vrai si le rappel s'affiche aujourd'hui. */
export function rappelDExportDu(magasin: Magasin, maintenant: Date): boolean {
  const jour = jourDuRappel(jourDe(dernierExport(magasin)), jourDe(plusAncienneDonnee(magasin)), revientLe(magasin));
  return jour !== null && jour <= jourEnChiffres(maintenant);
}

/**
 * Note l'export d'un fichier de toutes les données, à cette heure : le
 * rappel s'éteint pour un mois, sur les deux appareils. La note est en
 * place aussitôt : le fichier préparé juste après la contient.
 */
export function noterLExport(magasin: Magasin, maintenant: Date): void {
  const valeur: DernierExport = { le: maintenant.getTime() };
  void magasin.modifier(COLLECTION_RAPPEL_EXPORT, ID_DERNIER_EXPORT, valeur);
}

/** « Plus tard » : le rappel revient dans une semaine ; rend ce report. */
export function noterLeReport(magasin: Magasin, maintenant: Date): PlusTard {
  const valeur = reporterLeRappel(jourEnChiffres(maintenant));
  void magasin.modifier(COLLECTION_RAPPEL_EXPORT, ID_PLUS_TARD, valeur);
  return valeur;
}
