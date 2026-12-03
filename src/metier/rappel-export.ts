/**
 * Le rappel d'export (cahier des charges, § 4.9 : « Exporter mes données »,
 * avec un rappel une fois par mois ; D-016, D-028, D-030) : un mois après
 * le dernier fichier de toutes les données, la page Météo propose d'en
 * exporter un nouveau ; « Plus tard » le repousse d'une semaine. Rien
 * d'autre : pas de notification (§ 4.7), pas de rappel pour les tableurs,
 * qui ne se réimportent pas.
 *
 * Le dernier export et le report sont des données de la ferme (collection
 * `rappel-export`), communes au téléphone et à l'ordinateur : un fichier
 * exporté sur l'un éteint le rappel sur l'autre. Ce fichier est la seule
 * source de ces règles : l'appli, le serveur et le fichier de sauvegarde
 * valident ces lignes par les mêmes fonctions.
 */
import { ajouterJours, anneeDe, ecrireJourEtDate, ecrireJourMoisAnnee, estJour, JOURS_PAR_SEMAINE, unMoisPlusTard } from './calendrier.ts';
import { ecrireHeure, ecrireQuandProche, jourEnChiffres } from './dates.ts';

/** Deux lignes au plus : le dernier export, et le report du rappel. */
export const COLLECTION_RAPPEL_EXPORT = 'rappel-export';
/** Le dernier fichier de toutes les données : `{ le }`, l'heure de l'export, en millisecondes depuis 1970. */
export const ID_DERNIER_EXPORT = 'dernier-export';
/** « Plus tard » : `{ revientLe }`, le jour où le rappel revient. */
export const ID_PLUS_TARD = 'plus-tard';

/** « Plus tard » repousse le rappel d'une semaine. */
const JOURS_DE_REPORT = JOURS_PAR_SEMAINE;

export type DernierExport = { le: number };
export type PlusTard = { revientLe: string };

function estObjetAvecSeulement(valeur: unknown, cle: string): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur) && Object.keys(valeur).join() === cle;
}

/** Vrai pour une ligne du rappel bien formée. */
export function estRappelExportValide(id: string, valeur: unknown): boolean {
  if (id === ID_DERNIER_EXPORT) return estObjetAvecSeulement(valeur, 'le') && Number.isSafeInteger(valeur.le) && Number(valeur.le) > 0;
  if (id === ID_PLUS_TARD) return estObjetAvecSeulement(valeur, 'revientLe') && estJour(valeur.revientLe);
  return false;
}

/**
 * Le jour où le rappel s'affiche (« AAAA-MM-JJ ») : un mois après le jour du
 * dernier fichier, le même jour du mois suivant ; sans fichier exporté, un
 * mois après la plus ancienne donnée notée ; plus tard si « Plus tard » l'a
 * repoussé. `null` : aucune donnée notée, rien à protéger.
 */
export function jourDuRappel(jourDuDernierExport: string | null, jourDeLaPlusAncienneDonnee: string | null, revientLe: string | null): string | null {
  const depart = jourDuDernierExport ?? jourDeLaPlusAncienneDonnee;
  if (depart === null) return null;
  const unMoisApres = unMoisPlusTard(depart);
  return revientLe !== null && revientLe > unMoisApres ? revientLe : unMoisApres;
}

/** « Plus tard », touché aujourd'hui : le rappel revient dans une semaine. */
export function reporterLeRappel(aujourdHui: string): PlusTard {
  return { revientLe: ajouterJours(aujourdHui, JOURS_DE_REPORT) };
}

/**
 * « Dernier fichier : le lundi 2 novembre à 18 h 12. », avec l'année pour
 * un fichier d'une année passée (« le 3 décembre 2025 à 18 h 12 »), sauf
 * d'hier ; ou qu'aucun n'a encore été exporté.
 */
export function ecrireLeDernierFichier(le: number | null, maintenant: Date): string {
  if (le === null) return 'Aucun fichier de vos données n’a encore été exporté.';
  const heure = new Date(le);
  const jour = jourEnChiffres(heure);
  const aujourdHui = jourEnChiffres(maintenant);
  const dUneAnneePassee = anneeDe(jour) < anneeDe(aujourdHui) && jour < ajouterJours(aujourdHui, -1);
  return `Dernier fichier : ${dUneAnneePassee ? `le ${ecrireJourMoisAnnee(jour)} à ${ecrireHeure(heure)}` : ecrireQuandProche(heure, maintenant)}.`;
}

/** « Le rappel reviendra le mardi 8 décembre. » */
export function ecrireLeReport(plusTard: PlusTard): string {
  return `Le rappel reviendra le ${ecrireJourEtDate(plusTard.revientLe)}.`;
}
