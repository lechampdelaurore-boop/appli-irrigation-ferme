/**
 * Les échanges avec le serveur (serveur/api.ts) : la synchronisation des
 * lignes, les notifications des alertes (D-035) et la sauvegarde
 * automatique (D-040), et la raison d'un échec dite en mots simples à
 * l'écran.
 *
 * Quand la connexion par code a expiré, Cloudflare Access répond par un
 * renvoi vers sa page de connexion : la demande ne le suit pas
 * (`redirect: 'manual'`), et l'appli propose « Se reconnecter ».
 */
import type { Ligne } from './lignes.ts';
import { MILLISECONDES_PAR_SECONDE } from '../metier/temps.ts';

/** Pourquoi un échange n'a pas abouti. */
export type Echec = 'hors-reseau' | 'connexion' | 'serveur-absent' | 'erreur';

export class EchecDEchange extends Error {
  readonly raison: Echec;

  constructor(raison: Echec) {
    super(`Échange avec le serveur impossible : ${raison}`);
    this.raison = raison;
  }
}

/** Les réponses du serveur, encore à vérifier. */
export interface Transport {
  envoyer(lignes: readonly Ligne[]): Promise<unknown>;
  recevoir(depuis: number): Promise<unknown>;
}

/** Au-delà, un échange est abandonné, comme sans réseau : il sera refait plus tard. */
const DELAI_MAX_MS = 30 * MILLISECONDES_PAR_SECONDE;

/**
 * Les réponses d'erreur du serveur qui veulent dire « pas encore en service » :
 * sa base, ou sa connexion par code (D-036), n'est pas encore réglée, ou mal.
 * Se reconnecter n'y changerait rien ; les saisies attendent dans l'appareil.
 */
const SERVEUR_PAS_PRET = new Set(['base-absente', 'acces-absent', 'acces-a-regler', 'acces-refuse']);

function codeDErreur(corps: unknown): string | null {
  if (typeof corps !== 'object' || corps === null) return null;
  const code = (corps as { erreur?: unknown }).erreur;
  return typeof code === 'string' ? code : null;
}

/** Un échange avec le serveur : sa réponse, ou un `EchecDEchange` qui dit pourquoi elle manque. */
async function echanger(recuperer: typeof fetch, chemin: string, init: RequestInit = {}): Promise<unknown> {
  let reponse: Response;
  try {
    reponse = await recuperer(chemin, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(DELAI_MAX_MS),
    });
  } catch {
    throw new EchecDEchange('hors-reseau');
  }
  if (reponse.type === 'opaqueredirect') throw new EchecDEchange('connexion');
  let corps: unknown;
  try {
    corps = await reponse.json();
  } catch {
    corps = null;
  }
  const code = codeDErreur(corps);
  if (reponse.ok && corps !== null && code === null) return corps;
  if (code !== null && SERVEUR_PAS_PRET.has(code)) throw new EchecDEchange('serveur-absent');
  // Une page de refus de Cloudflare Access, pas une réponse de notre serveur.
  if (code === null && (reponse.status === 401 || reponse.status === 403)) throw new EchecDEchange('connexion');
  throw new EchecDEchange('erreur');
}

function poster(recuperer: typeof fetch, chemin: string, corps: unknown): Promise<unknown> {
  return echanger(recuperer, chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
}

export function transportHttp(recuperer: typeof fetch = (...a) => fetch(...a)): Transport {
  return {
    envoyer: (lignes) => poster(recuperer, '/api/synchro/envoyer', { lignes }),
    recevoir: (depuis) => echanger(recuperer, `/api/synchro/recevoir?depuis=${depuis}`),
  };
}

/** Les échanges des notifications de cet appareil (D-035) ; les réponses du serveur, encore à vérifier. */
export interface TransportDesNotifications {
  /** La clé publique de l'appli, à donner au navigateur pour s'abonner. */
  cle(): Promise<unknown>;
  /** L'abonnement de cet appareil, tel que le navigateur le donne (`PushSubscription.toJSON()`). */
  abonner(abonnement: unknown): Promise<unknown>;
  desabonner(adresse: string): Promise<unknown>;
  essayer(adresse: string): Promise<unknown>;
  /** Les alertes que le serveur a déjà notifiées, à cet appareil ou à l'autre (D-039). */
  envoyees(): Promise<unknown>;
}

export function transportDesNotifications(recuperer: typeof fetch = (...a) => fetch(...a)): TransportDesNotifications {
  return {
    cle: () => echanger(recuperer, '/api/notifications/cle'),
    abonner: (abonnement) => poster(recuperer, '/api/notifications/abonnement', { abonnement }),
    desabonner: (adresse) => poster(recuperer, '/api/notifications/desabonnement', { adresse }),
    essayer: (adresse) => poster(recuperer, '/api/notifications/essai', { adresse }),
    envoyees: () => echanger(recuperer, '/api/notifications/envoyees'),
  };
}

/** Les copies de la sauvegarde automatique (D-040) ; les réponses du serveur, encore à vérifier. */
export interface TransportDesCopies {
  /** Les copies gardées par le serveur. */
  copies(): Promise<unknown>;
  /** « Sauvegarder maintenant ». */
  sauvegarder(): Promise<unknown>;
  /** Un paquet des données de la copie `numero`, après la ligne `depuis`. */
  lignesDeLaCopie(numero: number, depuis: number): Promise<unknown>;
}

export function transportDesCopies(recuperer: typeof fetch = (...a) => fetch(...a)): TransportDesCopies {
  return {
    copies: () => echanger(recuperer, '/api/sauvegardes'),
    sauvegarder: () => poster(recuperer, '/api/sauvegardes/maintenant', {}),
    lignesDeLaCopie: (numero, depuis) => echanger(recuperer, `/api/sauvegardes/copie?numero=${numero}&depuis=${depuis}`),
  };
}
