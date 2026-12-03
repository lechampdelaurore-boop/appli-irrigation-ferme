/**
 * Le fichier de sauvegarde (cahier des charges, § 4.9 et § 7 quater ;
 * maquette version 17, réglages, « Fichiers et tableurs ») : « Exporter
 * toutes mes données » écrit dans un fichier toutes les lignes de l'appli ;
 * « Importer un fichier de données » remplace, après confirmation, toutes les
 * données par celles d'un tel fichier, sur le téléphone et sur l'ordinateur.
 * La copie automatique du serveur protège d'un appareil perdu (D-040) ; le
 * fichier protège d'une erreur. Les données d'une copie du serveur se
 * vérifient comme celles d'un fichier (`lireLesDonnees`).
 */
import { jourEnChiffres } from '../metier/dates.ts';
import { cleDeLigne, lireLigne, type Json, type Ligne, type NomAppareil } from './lignes.ts';
import type { EtatSynchro } from './synchro.ts';

/** Ce qui dit qu'un fichier est une sauvegarde de cette appli. */
const FORMAT = 'irrigation-ferme';
/** Version du contenu du fichier : à augmenter si sa forme change. */
const VERSION_DU_FICHIER = 1;
/** Bien au-delà de plusieurs saisons de données : un fichier plus gros n'est pas une sauvegarde de l'appli. */
export const TAILLE_MAX_OCTETS = 10_000_000;

/** Une donnée à remettre en place, telle que le fichier (ou la copie du serveur) la donne. */
export type LigneSauvegardee = { collection: string; id: string; valeur: Json };

export type Sauvegarde = { exporteeLe: number; appareilNom: NomAppareil; lignes: LigneSauvegardee[] };

export type RefusDuFichier = 'illisible' | 'trop-gros' | 'autre-fichier' | 'version' | 'abime';

/** Ce qui est dit quand un fichier est refusé : rien n'a changé. */
export const MESSAGES_DE_REFUS: Readonly<Record<RefusDuFichier, string>> = {
  // Un fichier choisi dans un espace en ligne, sans réseau, par exemple.
  illisible: 'Ce fichier n’a pas pu être lu : réessayez, ou choisissez-en un autre. Rien n’a été changé.',
  'trop-gros': 'Ce fichier est bien trop gros pour être une sauvegarde de l’appli. Rien n’a été changé.',
  'autre-fichier': 'Ce fichier n’est pas une sauvegarde de l’appli. Rien n’a été changé.',
  version: 'Ce fichier vient d’une version plus récente de l’appli : rechargez la page, puis réessayez. Rien n’a été changé.',
  abime: 'Ce fichier de sauvegarde est abîmé : une donnée au moins est illisible. Rien n’a été changé.',
};

/** « irrigation-ferme-2026-12-02.json » */
export function nomDuFichier(exporteeLe: Date): string {
  return `${FORMAT}-${jourEnChiffres(exporteeLe)}.json`;
}

/** Le contenu du fichier : toutes les données en place (pas les effacements), lisibles par un humain. */
export function ecrireSauvegarde(lignes: readonly Ligne[], exporteeLe: number, appareilNom: NomAppareil): string {
  const enPlace = lignes.filter((l) => !l.efface);
  return `${JSON.stringify({ format: FORMAT, version: VERSION_DU_FICHIER, exporteeLe: new Date(exporteeLe).toISOString(), appareil: appareilNom, lignes: enPlace }, null, 2)}\n`;
}

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/**
 * Les données d'une sauvegarde, un fichier ou une copie du serveur (D-040) :
 * toutes vérifiées par les règles de l'appli, les mêmes que pour une saisie ;
 * une seule illisible ou en double, et `null` : rien n'est remis en place.
 */
export function lireLesDonnees(brutes: readonly unknown[]): LigneSauvegardee[] | null {
  const vues = new Set<string>();
  const lignes: LigneSauvegardee[] = [];
  for (const brute of brutes) {
    // L'heure et l'appareil d'origine ne comptent plus : la remise en place en fait des saisies de cet appareil.
    const ligne = lireLigne(brute, Number.POSITIVE_INFINITY);
    if (!ligne) return null;
    const cle = cleDeLigne(ligne.collection, ligne.id);
    if (vues.has(cle)) return null;
    vues.add(cle);
    if (!ligne.efface) lignes.push({ collection: ligne.collection, id: ligne.id, valeur: ligne.valeur });
  }
  return lignes;
}

/**
 * Relit un fichier : toutes ses lignes sont vérifiées par les règles de
 * l'appli (les mêmes que pour une saisie) ; une seule ligne illisible, et
 * tout le fichier est refusé.
 */
export function lireSauvegarde(texte: string): { ok: true; sauvegarde: Sauvegarde } | { ok: false; refus: RefusDuFichier } {
  if (texte.length > TAILLE_MAX_OCTETS) return { ok: false, refus: 'trop-gros' };
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return { ok: false, refus: 'autre-fichier' };
  }
  if (!estObjet(brut) || brut.format !== FORMAT) return { ok: false, refus: 'autre-fichier' };
  if (typeof brut.version !== 'number' || !Number.isSafeInteger(brut.version) || brut.version < 1) return { ok: false, refus: 'abime' };
  if (brut.version > VERSION_DU_FICHIER) return { ok: false, refus: 'version' };
  const exporteeLe = typeof brut.exporteeLe === 'string' ? Date.parse(brut.exporteeLe) : Number.NaN;
  if (!Number.isFinite(exporteeLe) || (brut.appareil !== 'téléphone' && brut.appareil !== 'ordinateur') || !Array.isArray(brut.lignes)) {
    return { ok: false, refus: 'abime' };
  }
  const lignes = lireLesDonnees(brut.lignes);
  return lignes ? { ok: true, sauvegarde: { exporteeLe, appareilNom: brut.appareil, lignes } } : { ok: false, refus: 'abime' };
}

/** Ce que l'import fait après l'échange avec le serveur qui le précède, et ce qu'il dit. */
type Issue = { remplacer: boolean; message: string };

const REESSAYER: Issue = {
  remplacer: false,
  message: 'Le serveur n’a pas répondu : réessayez dans quelques minutes, pour que l’import remplace aussi ce que l’autre appareil a noté. Rien n’a été changé.',
};

const ISSUES: Readonly<Record<EtatSynchro, Issue>> = {
  'a-jour': { remplacer: true, message: 'C’est fait : les données de l’appli sont celles du fichier. Elles partent au serveur, et l’autre appareil suivra.' },
  'serveur-absent': {
    remplacer: true,
    message: 'C’est fait : les données de cet appareil sont celles du fichier. Le serveur n’est pas encore en service : l’autre appareil garde les siennes.',
  },
  'hors-reseau': { remplacer: false, message: 'Hors réseau : l’import attend le retour du réseau, pour remplacer aussi ce que l’autre appareil a noté. Rien n’a été changé.' },
  connexion: { remplacer: false, message: 'Connexion expirée : reconnectez-vous, puis importez de nouveau le fichier. Rien n’a été changé.' },
  erreur: REESSAYER,
  // Impossibles une fois l'échange fini ; par prudence, l'import attend.
  jamais: REESSAYER,
  'en-cours': REESSAYER,
};

/**
 * L'import remplace aussi ce que l'autre appareil a noté : il ne se fait que
 * si cet appareil vient de tout recevoir du serveur. Seule exception : le
 * serveur n'est pas encore en service, et chaque appareil garde alors ses
 * propres données ; l'import ne remplace que celles de cet appareil.
 */
export function issueDeLImport(etatApresLEchange: EtatSynchro): Issue {
  return ISSUES[etatApresLEchange];
}
