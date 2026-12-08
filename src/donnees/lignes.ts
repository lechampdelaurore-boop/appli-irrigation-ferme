/**
 * Une « ligne » de données : l'unité qui est gardée dans le téléphone,
 * envoyée au serveur et départagée en cas de double modification (cahier des
 * charges, § 7). Ce fichier sert à l'appli et au serveur : les deux lisent,
 * valident et départagent les lignes par les mêmes fonctions.
 *
 * Règle b du § 7 : en cas de double modification, la plus récente gagne,
 * ligne par ligne. « Plus récente » se lit sur l'heure de la modification,
 * puis, à égalité exacte, sur l'identifiant de l'appareil, pour que les deux
 * appareils et le serveur tranchent tous de la même façon.
 */
import { COLLECTION_PURGE, estPurgeValide } from '../metier/alertes.ts';
import { COLLECTION_ARROSAGES, estArrosageValide } from '../metier/arrosages.ts';
import { COLLECTION_COCHES, estCocheValide } from '../metier/cases.ts';
import { COLLECTION_RELEVES, estReleveValide } from '../metier/compteurs.ts';
import { COLLECTION_PLANNING, estPlanValide } from '../metier/planning.ts';
import { COLLECTION_PLUIES, COLLECTION_PREVISIONS, estPluieNoteeValide, estPluiePrevueValide } from '../metier/pluie.ts';
import { COLLECTION_RAPPEL_EXPORT, estRappelExportValide } from '../metier/rappel-export.ts';
import { estReglageValide } from '../metier/reglages.ts';
import { COLLECTION_SEMAINES, estMarqueValide } from '../metier/semaines.ts';
import { MILLISECONDES_PAR_JOUR } from '../metier/temps.ts';

export type Json = null | boolean | number | string | Json[] | { [cle: string]: Json };

/** Les mots de l'écran : « modifié sur l'ordinateur à 18 h 12 ». */
export type NomAppareil = 'téléphone' | 'ordinateur';
const NOMS_APPAREIL: readonly NomAppareil[] = ['téléphone', 'ordinateur'];

export type Ligne = {
  collection: string;
  id: string;
  /** La donnée ; `null` quand la ligne est effacée. */
  valeur: Json;
  /** Ligne effacée : elle reste connue pour que l'effacement gagne aussi ailleurs. */
  efface: boolean;
  /** Heure de la modification, en millisecondes depuis 1970, selon l'horloge de l'appareil. */
  modifieLe: number;
  /** Identifiant tiré au hasard par chaque appareil, une fois pour toutes. */
  appareil: string;
  appareilNom: NomAppareil;
};

/** Une ligne lue par les règles de la ferme : son identifiant, sa donnée, l'appareil qui l'a écrite la dernière fois. */
export type LigneLue = Pick<Ligne, 'id' | 'valeur' | 'appareil'>;

/**
 * Ce qui garde les lignes, vu de qui les lit : le magasin de l'appareil
 * (src/donnees/magasin.ts), ou le registre du serveur (serveur/registre.ts).
 * Les alertes météo (D-035) et la liste du soir au programmateur (D-039) se
 * calculent par les mêmes fonctions sur l'un et l'autre : la notification
 * dit ce que dit l'écran.
 */
export interface LecteurDeLignes {
  /** La valeur d'une ligne ; `undefined` si elle n'existe pas ou est effacée. */
  valeur(collection: string, id: string): unknown;
  /** Les lignes non effacées d'une collection. */
  lignes(collection: string): readonly LigneLue[];
}

/** Les collections connues et la validation de leurs valeurs ; chaque étape y ajoute les siennes. */
const COLLECTIONS: Readonly<Record<string, (id: string, valeur: Json) => boolean>> = {
  reglages: (id, valeur) => estReglageValide(id, valeur),
  // Les relevés des compteurs (étape 4, D-018) : un relevé par ligne.
  [COLLECTION_RELEVES]: (_id, valeur) => estReleveValide(valeur),
  // La pluie notée au pluviomètre et la pluie prévue gardée la veille (étape 5, D-021) : une ligne par jour.
  [COLLECTION_PLUIES]: (id, valeur) => estPluieNoteeValide(id, valeur),
  [COLLECTION_PREVISIONS]: (id, valeur) => estPluiePrevueValide(id, valeur),
  // Les arrosages au minuteur (étape 6, D-022) : un arrosage par ligne.
  [COLLECTION_ARROSAGES]: (_id, valeur) => estArrosageValide(valeur),
  // Le planning de la semaine (étape 7, D-024) : une ligne par zone, par liste et par semaine.
  [COLLECTION_PLANNING]: (id, valeur) => estPlanValide(id, valeur),
  // Les cases « fait » cochées à la main, et les réponses du programmateur (étape 7, D-025, D-026) : une ligne par ligne du planning.
  [COLLECTION_COCHES]: (id, valeur) => estCocheValide(id, valeur),
  // La marque d'une semaine décidée : reprise enregistrée, ou faite à la main (étape 7, D-027) : une ligne par lundi.
  [COLLECTION_SEMAINES]: (id, valeur) => estMarqueValide(id, valeur),
  // Le dernier fichier de toutes les données et le report du rappel d'export (étape 9, D-030).
  [COLLECTION_RAPPEL_EXPORT]: (id, valeur) => estRappelExportValide(id, valeur),
  // « Purgé » : le circuit d'eau purgé, jusqu'à « Circuit remis en eau » (étape 8, D-031) : une seule ligne.
  [COLLECTION_PURGE]: (id, valeur) => estPurgeValide(id, valeur),
};

export const COLLECTIONS_CONNUES: readonly string[] = Object.keys(COLLECTIONS);

/**
 * Les collections que l'appli écrit seule, sans saisie de François (D-021) :
 * elles se gardent et se synchronisent comme les autres, mais ne comptent pas
 * parmi « vos saisies en attente », et leur remplacement par l'autre appareil
 * n'est pas annoncé. Le rappel d'export en est (D-030) : l'heure du dernier
 * export et le report « Plus tard » ne sont pas des saisies, l'appli les
 * note en passant.
 */
export const COLLECTIONS_AUTOMATIQUES: ReadonlySet<string> = new Set([COLLECTION_PREVISIONS, COLLECTION_RAPPEL_EXPORT]);

/**
 * Version des règles de validation : à augmenter quand une validation
 * s'élargit (une valeur jusque-là refusée devient permise). Avec la liste des
 * collections, elle dit à un appareil mis à jour de relire tout le serveur,
 * pour prendre les lignes que son ancienne version avait laissées de côté.
 * Version 2 : le réglage « commune de la météo » (étape 5).
 * Version 3 : le réglage « alarme de fin d'arrosage » (étape 6, D-023).
 * Version 4 : le réglage « proposer les mm d'après la météo » (étape 7, D-024).
 * Version 5 : le jour du planning noté sur un arrosage (étape 7, D-025).
 * Version 6 : « Pas fait » et « de jour » dans les cases, et le repère de
 * durée de la nuit (étape 7, D-026).
 * Version 7 : la marque des semaines et le réglage « Reprendre la semaine
 * passée automatiquement » (étape 7, D-027).
 * Version 8 : les réglages des alertes météo, dont des degrés sous 0 (le
 * microclimat, le seuil de la purge), et la purge du circuit (étape 8,
 * D-031).
 * Version 9 : les heures de silence des notifications, dont des heures de
 * la journée (étape 8, D-035).
 * Version 10 : le rappel du soir « Pensez au programmateur ce soir » et son
 * heure (étape 8, D-039).
 * Version 11 : le réglage de l'alerte d'orage (D-042).
 */
const VERSION_DES_REGLES = 11;
export const SIGNATURE_DES_REGLES = `${VERSION_DES_REGLES}:${COLLECTIONS_CONNUES.join(',')}`;

/** Au plus autant de lignes par envoi et par réception : des échanges courts. */
export const LIGNES_PAR_ECHANGE = 500;

/** Clé unique d'une ligne, pour les tables en mémoire. */
export function cleDeLigne(collection: string, id: string): string {
  return `${collection}\u0000${id}`;
}

/** Vrai si `a` gagne sur `b` : modifiée plus tard, ou à la même milliseconde par l'appareil au plus grand identifiant. */
export function estPlusRecente(a: Pick<Ligne, 'modifieLe' | 'appareil'>, b: Pick<Ligne, 'modifieLe' | 'appareil'>): boolean {
  if (a.modifieLe !== b.modifieLe) return a.modifieLe > b.modifieLe;
  return a.appareil > b.appareil;
}

const IDENTIFIANT = /^[A-Za-z0-9._-]{1,100}$/;
const IDENTIFIANT_APPAREIL = /^[A-Za-z0-9-]{8,64}$/;
/** L'appli est née le 1er décembre 2026 : aucune modification n'est antérieure au 1er novembre 2026. */
export const PREMIERE_DATE_POSSIBLE = Date.UTC(2026, 10, 1);
/** Tolérance sur une horloge d'appareil en avance sur celle du serveur : un jour. */
export const AVANCE_D_HORLOGE_TOLEREE_MS = MILLISECONDES_PAR_JOUR;

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/**
 * Lit et vérifie une ligne venue d'ailleurs (un appareil, le serveur, un
 * fichier importé) ; `null` si elle est mal formée ou si sa valeur est
 * refusée par sa collection.
 */
export function lireLigne(x: unknown, maintenant: number): Ligne | null {
  if (!estObjet(x)) return null;
  const { collection, id, valeur, efface, modifieLe, appareil, appareilNom } = x;
  if (typeof collection !== 'string' || !Object.hasOwn(COLLECTIONS, collection)) return null;
  if (typeof id !== 'string' || !IDENTIFIANT.test(id)) return null;
  if (typeof efface !== 'boolean') return null;
  if (typeof modifieLe !== 'number' || !Number.isSafeInteger(modifieLe)) return null;
  if (modifieLe < PREMIERE_DATE_POSSIBLE || modifieLe > maintenant + AVANCE_D_HORLOGE_TOLEREE_MS) return null;
  if (typeof appareil !== 'string' || !IDENTIFIANT_APPAREIL.test(appareil)) return null;
  if (typeof appareilNom !== 'string' || !(NOMS_APPAREIL as readonly string[]).includes(appareilNom)) return null;
  if (efface) {
    if (valeur !== null) return null;
  } else if (!COLLECTIONS[collection]?.(id, valeur as Json)) {
    return null;
  }
  return { collection, id, valeur: valeur as Json, efface, modifieLe, appareil, appareilNom: appareilNom as NomAppareil };
}
