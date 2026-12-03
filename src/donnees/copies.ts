/**
 * La sauvegarde automatique vue de l'appareil (cahier des charges, § 4.9 ;
 * maquette version 17, réglages ; D-040) : les copies que le serveur garde,
 * « Sauvegarder maintenant », et « Restaurer cette copie », qui remet tout
 * en place comme un fichier importé (D-016). Les réponses du serveur sont
 * vérifiées ici ; les données d'une copie, par les mêmes règles qu'un
 * fichier (sauvegarde.ts), et comptées.
 */
import { COPIES_GARDEES } from '../metier/copies.ts';
import { LIGNES_PAR_ECHANGE, PREMIERE_DATE_POSSIBLE } from './lignes.ts';
import { lireLesDonnees, type LigneSauvegardee } from './sauvegarde.ts';
import type { EtatSynchro } from './synchro.ts';
import { EchecDEchange, type Echec, type TransportDesCopies } from './transport.ts';

export type Copie = { numero: number; faiteLe: number; lignes: number };

/** Garde-fou : au plus autant de paquets pour une copie, soit un million de données. */
const PAQUETS_MAX = 2000;

function estEntier(x: unknown, minimum: number): x is number {
  return typeof x === 'number' && Number.isSafeInteger(x) && x >= minimum;
}

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function lireUneCopie(x: unknown): Copie | null {
  if (!estObjet(x)) return null;
  const { numero, faiteLe, lignes } = x;
  return estEntier(numero, 1) && estEntier(faiteLe, PREMIERE_DATE_POSSIBLE) && estEntier(lignes, 0) ? { numero, faiteLe, lignes } : null;
}

/** Les copies gardées par le serveur, de la plus récente à la plus ancienne. */
export async function lireLesCopies(transport: TransportDesCopies): Promise<Copie[]> {
  const reponse = await transport.copies();
  const brutes = estObjet(reponse) ? reponse.copies : undefined;
  if (!Array.isArray(brutes) || brutes.length > COPIES_GARDEES) throw new EchecDEchange('erreur');
  const copies: Copie[] = [];
  for (const brute of brutes) {
    const copie = lireUneCopie(brute);
    if (!copie) throw new EchecDEchange('erreur');
    copies.push(copie);
  }
  return copies.sort((a, b) => b.numero - a.numero);
}

/** La liste après « Sauvegarder maintenant » : la nouvelle copie en tête, les 8 dernières, comme le serveur. */
export function avecLaNouvelle(copies: readonly Copie[], copie: Copie): Copie[] {
  return [copie, ...copies.filter((c) => c.numero !== copie.numero)].slice(0, COPIES_GARDEES);
}

function lirePaquet(x: unknown): { lignes: unknown[]; curseur: number; suite: boolean } | null {
  if (!estObjet(x)) return null;
  const { lignes, curseur, suite } = x;
  if (!Array.isArray(lignes) || lignes.length > LIGNES_PAR_ECHANGE || !estEntier(curseur, 0) || typeof suite !== 'boolean') return null;
  return { lignes, curseur, suite };
}

/**
 * Toutes les données d'une copie, paquet par paquet, vérifiées comme celles
 * d'un fichier, et comptées : `null` s'il en manque une, ou si une seule est
 * illisible. Rien n'est encore remplacé.
 */
async function lireLaCopie(transport: TransportDesCopies, copie: Copie): Promise<LigneSauvegardee[] | null> {
  const brutes: unknown[] = [];
  let depuis = 0;
  for (let paquets = 0; paquets < PAQUETS_MAX; paquets += 1) {
    const paquet = lirePaquet(await transport.lignesDeLaCopie(copie.numero, depuis));
    if (!paquet || (paquet.suite && paquet.curseur <= depuis)) return null;
    brutes.push(...paquet.lignes);
    if (!paquet.suite) {
      const lignes = lireLesDonnees(brutes);
      return lignes?.length === copie.lignes ? lignes : null;
    }
    depuis = paquet.curseur;
  }
  return null;
}

/** Ce qui est dit quand le serveur n'a pas pu répondre. */
export const ECHECS_DES_COPIES: Readonly<Record<Echec, string>> = {
  'hors-reseau': 'Hors réseau : les copies sont sur le serveur. Réessayez une fois le réseau revenu.',
  connexion: 'Connexion expirée : reconnectez-vous, puis réessayez.',
  'serveur-absent': 'Le serveur n’est pas encore en service : la sauvegarde automatique commencera avec lui.',
  erreur: 'Le serveur n’a pas répondu comme prévu : réessayez dans quelques minutes.',
};

export function raisonDeLEchec(erreur: unknown): Echec {
  return erreur instanceof EchecDEchange ? erreur.raison : 'erreur';
}

/** « Sauvegarder maintenant » : la copie faite, ou la dernière si rien n'a changé depuis (`nouvelle` faux) ; sinon ce qui est dit. */
export type CopieDemandee = { ok: true; copie: Copie; nouvelle: boolean } | { ok: false; message: string };

/**
 * « Sauvegarder maintenant » : d'abord un échange avec le serveur, pour que
 * la copie contienne les saisies de cet appareil encore en attente, puis la
 * copie, que le serveur fait.
 */
export async function sauvegarderMaintenant(transport: TransportDesCopies, synchroniser: () => Promise<EtatSynchro>): Promise<CopieDemandee> {
  const etat = await synchroniser();
  if (etat !== 'a-jour') return { ok: false, message: ECHECS_DES_COPIES[etat === 'jamais' || etat === 'en-cours' ? 'erreur' : etat] };
  try {
    const reponse = await transport.sauvegarder();
    if (!estObjet(reponse) || typeof reponse.nouvelle !== 'boolean') return { ok: false, message: ECHECS_DES_COPIES.erreur };
    // Le serveur n'a aucune donnée, donc cet appareil non plus, puisque l'échange vient d'aboutir.
    if (reponse.copie === null && !reponse.nouvelle) return { ok: false, message: 'Rien à copier pour l’instant : l’appli n’a encore aucune donnée.' };
    const copie = lireUneCopie(reponse.copie);
    if (!copie) return { ok: false, message: ECHECS_DES_COPIES.erreur };
    return { ok: true, copie, nouvelle: reponse.nouvelle };
  } catch (erreur) {
    return { ok: false, message: ECHECS_DES_COPIES[raisonDeLEchec(erreur)] };
  }
}

/** Ce que la remise en place fait après l'échange avec le serveur qui la précède, et ce qu'elle dit. */
type Issue = { remplacer: boolean; message: string };

const REESSAYER: Issue = { remplacer: false, message: 'Le serveur n’a pas répondu : réessayez dans quelques minutes. Rien n’a été changé.' };

/**
 * Comme pour un fichier importé (sauvegarde.ts), la remise en place
 * remplace aussi ce que l'autre appareil a noté : elle ne se fait que si cet
 * appareil vient de tout recevoir du serveur, d'où vient la copie.
 */
const ISSUES: Readonly<Record<EtatSynchro, Issue>> = {
  'a-jour': { remplacer: true, message: 'C’est fait : les données de l’appli sont celles de cette copie. Elles partent au serveur, et l’autre appareil suivra.' },
  'hors-reseau': { remplacer: false, message: 'Hors réseau : la copie attend le retour du réseau, pour remplacer aussi ce que l’autre appareil a noté. Rien n’a été changé.' },
  connexion: { remplacer: false, message: 'Connexion expirée : reconnectez-vous, puis restaurez de nouveau la copie. Rien n’a été changé.' },
  'serveur-absent': REESSAYER,
  erreur: REESSAYER,
  // Impossibles une fois l'échange fini ; par prudence, la copie attend.
  jamais: REESSAYER,
  'en-cours': REESSAYER,
};

/** Ce dont la remise en place a besoin : l'échange avec le serveur qui la précède, et le remplacement de toutes les données. */
export type RemiseEnPlace = {
  synchroniser(): Promise<EtatSynchro>;
  remplacerTout(lignes: readonly LigneSauvegardee[]): Promise<unknown>;
};

/**
 * « Restaurer cette copie » : lire toute la copie, puis recevoir ce que
 * l'autre appareil a noté (tout sera remplacé), puis tout remplacer, sur cet
 * appareil, au serveur et sur l'autre appareil, comme un fichier importé
 * (D-016). Rend ce qui est dit à l'écran ; rien ne change tant que la copie
 * n'est pas lue en entier et l'échange abouti.
 */
export async function restaurerLaCopie(transport: TransportDesCopies, copie: Copie, remise: RemiseEnPlace): Promise<string> {
  let lignes: LigneSauvegardee[] | null;
  try {
    lignes = await lireLaCopie(transport, copie);
  } catch (erreur) {
    return `${ECHECS_DES_COPIES[raisonDeLEchec(erreur)]} Rien n’a été changé.`;
  }
  if (!lignes) return 'Cette copie n’a pas pu être lue en entier : réessayez dans quelques minutes. Rien n’a été changé.';
  const issue = ISSUES[await remise.synchroniser()];
  if (!issue.remplacer) return issue.message;
  try {
    await remise.remplacerTout(lignes);
    return issue.message;
  } catch {
    return 'La restauration n’a pas abouti : rechargez la page, puis réessayez.';
  }
}
