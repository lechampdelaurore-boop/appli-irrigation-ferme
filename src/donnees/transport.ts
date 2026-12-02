/**
 * Les échanges avec le serveur (serveur/api.ts), et la raison d'un échec dite
 * en mots simples à l'écran.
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

/** Les réponses d'erreur du serveur qui veulent dire « pas encore en service ». */
const SERVEUR_PAS_PRET = new Set(['base-absente', 'acces-absent']);

function codeDErreur(corps: unknown): string | null {
  if (typeof corps !== 'object' || corps === null) return null;
  const code = (corps as { erreur?: unknown }).erreur;
  return typeof code === 'string' ? code : null;
}

export function transportHttp(recuperer: typeof fetch = (...a) => fetch(...a)): Transport {
  async function echanger(chemin: string, init: RequestInit = {}): Promise<unknown> {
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

  return {
    envoyer: (lignes) =>
      echanger('/api/synchro/envoyer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lignes }),
      }),
    recevoir: (depuis) => echanger(`/api/synchro/recevoir?depuis=${depuis}`),
  };
}
