/**
 * La connexion par code, vue du serveur (cahier des charges, § 7 quater ;
 * D-036) : le serveur ne répond qu'aux demandes que Cloudflare Access a
 * admises.
 *
 * Access protège toute l'adresse de l'appli : il ne laisse passer que les
 * personnes admises, et joint à chaque demande admise un jeton signé (un
 * « JWT »), dans l'en-tête `Cf-Access-Jwt-Assertion` et dans le cookie
 * `CF_Authorization`. Cloudflare remplit aussi `ctx.access`, mais pas pour
 * un Worker qui sert les fichiers de l'appli, comme celui-ci : « Workers
 * with Static Assets execute behind an internal router Worker. Access still
 * protects the application and its assets. However, the router does not
 * pass ctx.access to the user Worker. » (documentation de Cloudflare,
 * « Cloudflare Access », relue le 3 décembre 2026). Le serveur vérifie donc
 * lui-même le jeton, comme Cloudflare le conseille : signé par une clé
 * publique de l'équipe Access, émis par elle, pour l'application de l'appli
 * (son étiquette « AUD »), et pas périmé.
 *
 * L'équipe et l'étiquette de l'application ne sont pas écrites dans le dépôt
 * public : le porteur les saisit lui-même, en secrets du Worker, sous les
 * noms que leur donne Cloudflare (TEAM_DOMAIN et POLICY_AUD). Sans eux, le
 * serveur refuse tout. Aucun paquet ajouté : tout passe par la cryptographie
 * standard (`crypto.subtle`), la même chez Cloudflare et dans Node.
 */
import { depuisBase64url, type Octets } from '../src/donnees/base64url.ts';
import { MILLISECONDES_PAR_HEURE, MILLISECONDES_PAR_MINUTE, MILLISECONDES_PAR_SECONDE } from '../src/metier/temps.ts';
import type { Telecharger } from './web-push.ts';

/** Les secrets du Worker que le porteur saisit lui-même (réglages du Worker chez Cloudflare). */
export type SecretsDAcces = { TEAM_DOMAIN?: string; POLICY_AUD?: string };

/** L'équipe Access (« https://ma-ferme.cloudflareaccess.com ») et l'étiquette de l'application de l'appli. */
type ApplicationAccess = { equipe: string; aud: string };

const DOMAINE_D_ACCESS = '.cloudflareaccess.com';
/** Le nom d'une équipe Access : lettres, chiffres et traits d'union. */
const NOM_D_EQUIPE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
/** L'étiquette « AUD » d'une application Access : 64 chiffres hexadécimaux. */
const ETIQUETTE_AUD = /^[0-9a-f]{64}$/;

/**
 * Les secrets saisis par le porteur, vérifiés ; `null` s'ils manquent ou
 * sont mal écrits. L'équipe s'accepte de plusieurs façons, pour un
 * copier-coller sans piège : son nom (« ma-ferme »), son domaine
 * (« ma-ferme.cloudflareaccess.com »), ou une adresse de ce domaine, même
 * celle de la page de connexion.
 */
export function lireLApplicationAccess(secrets: SecretsDAcces): ApplicationAccess | null {
  const [domaine = ''] = (secrets.TEAM_DOMAIN ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/);
  const nom = domaine.endsWith(DOMAINE_D_ACCESS) ? domaine.slice(0, -DOMAINE_D_ACCESS.length) : domaine;
  const aud = (secrets.POLICY_AUD ?? '').trim().toLowerCase();
  if (!NOM_D_EQUIPE.test(nom) || !ETIQUETTE_AUD.test(aud)) return null;
  return { equipe: `https://${nom}${DOMAINE_D_ACCESS}`, aud };
}

/** Ce que dit la vérification d'une demande : admise, sans jeton, ou jeton refusé. */
type Verdict = 'admise' | 'sans-jeton' | 'refusee';

const ENTETE = 'Cf-Access-Jwt-Assertion';
const COOKIE = 'CF_Authorization';
/** Un jeton d'Access pèse moins de 2 Ko ; au-delà, ce n'en est pas un. */
const JETON_MAX = 8192;
/** Les clés publiques de l'équipe sont relues toutes les heures. */
const CLES_VALABLES_MS = MILLISECONDES_PAR_HEURE;
/** Une clé inconnue (Access change ses clés de temps en temps) les fait relire, au plus une fois par minute. */
const RELECTURE_MIN_MS = MILLISECONDES_PAR_MINUTE;
/** Au-delà, la lecture des clés est abandonnée : la demande est refusée, l'appareil réessaiera. */
const DELAI_MAX_MS = 10 * MILLISECONDES_PAR_SECONDE;
/** Tolérance sur l'horloge d'Access pour le début de validité d'un jeton. */
const DECALAGE_TOLERE_MS = MILLISECONDES_PAR_MINUTE;
/** Une équipe a deux ou trois clés à la fois ; au-delà, la réponse n'est pas celle d'Access. */
const CLES_MAX = 10;
/** La signature des jetons d'Access : RSA avec SHA-256 (« RS256 »). */
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;

/** Le jeton de la demande : l'en-tête d'Access, sinon le cookie ; `null` s'il n'y en a pas. */
function jetonDe(requete: Request): string | null {
  const entete = requete.headers.get(ENTETE);
  if (entete) return entete;
  for (const morceau of (requete.headers.get('Cookie') ?? '').split(';')) {
    const [nom, ...valeur] = morceau.trim().split('=');
    if (nom === COOKIE && valeur.join('=') !== '') return valeur.join('=');
  }
  return null;
}

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** Un morceau JSON du jeton (son en-tête, ses revendications) ; `null` s'il est mal écrit. */
function lireMorceau(texte: string): Record<string, unknown> | null {
  const octets = depuisBase64url(texte);
  if (!octets) return null;
  try {
    const lu: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(octets));
    return estObjet(lu) ? lu : null;
  } catch {
    return null;
  }
}

type JetonLu = { kid: string; revendications: Record<string, unknown>; signe: Octets; signature: Octets };

/** Les morceaux d'un jeton signé en RS256 ; `null` s'il est mal formé ou signé autrement. */
function lireLeJeton(jeton: string): JetonLu | null {
  if (jeton.length > JETON_MAX) return null;
  const morceaux = jeton.split('.');
  if (morceaux.length !== 3) return null;
  const [entete = '', corps = '', signee = ''] = morceaux;
  const lu = lireMorceau(entete);
  const revendications = lireMorceau(corps);
  const signature = depuisBase64url(signee);
  if (!lu || !revendications || !signature || lu.alg !== 'RS256' || typeof lu.kid !== 'string' || lu.kid === '') return null;
  return { kid: lu.kid, revendications, signe: new TextEncoder().encode(`${entete}.${corps}`), signature };
}

const estUnNombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Vrai si le jeton a été émis par l'équipe, pour l'application de l'appli, et n'est pas périmé (dates en secondes). */
function revendicationsValables(r: Record<string, unknown>, application: ApplicationAccess, maintenant: number): boolean {
  const audiences: unknown[] = Array.isArray(r.aud) ? r.aud : [r.aud];
  if (r.iss !== application.equipe || !audiences.includes(application.aud)) return false;
  if (!estUnNombre(r.exp) || r.exp * MILLISECONDES_PAR_SECONDE <= maintenant) return false;
  const avant = (x: unknown) => x === undefined || (estUnNombre(x) && x * MILLISECONDES_PAR_SECONDE <= maintenant + DECALAGE_TOLERE_MS);
  return avant(r.nbf) && avant(r.iat);
}

/** Les clés publiques RSA d'une réponse d'Access (`{ keys: [...] }`), par identifiant. */
async function importerLesCles(reponse: unknown): Promise<Map<string, CryptoKey>> {
  const cles = new Map<string, CryptoKey>();
  const liste = estObjet(reponse) && Array.isArray(reponse.keys) ? reponse.keys.slice(0, CLES_MAX) : [];
  for (const cle of liste) {
    if (!estObjet(cle) || cle.kty !== 'RSA' || typeof cle.kid !== 'string' || typeof cle.n !== 'string' || typeof cle.e !== 'string') continue;
    if ((cle.alg !== undefined && cle.alg !== 'RS256') || (cle.use !== undefined && cle.use !== 'sig')) continue;
    try {
      cles.set(cle.kid, await crypto.subtle.importKey('jwk', { kty: 'RSA', n: cle.n, e: cle.e, alg: 'RS256', ext: true }, RS256, false, ['verify']));
    } catch {
      // Une clé illisible est laissée de côté.
    }
  }
  return cles;
}

type ClesDeLEquipe = { equipe: string; lues: number; parId: Map<string, CryptoKey> };

/**
 * Vérifie les jetons d'Access. Les clés publiques de l'équipe sont gardées
 * en mémoire, et relues toutes les heures, ou plus tôt pour une clé
 * inconnue : une seule lecture à la fois, au plus une par minute.
 */
export class VerificateurDAcces {
  readonly #telecharger: Telecharger;
  readonly #horloge: () => number;
  #cles: ClesDeLEquipe | null = null;
  #lecture: Promise<void> | null = null;
  #tentee = Number.NEGATIVE_INFINITY;

  constructor(telecharger: Telecharger, horloge: () => number = () => Date.now()) {
    this.#telecharger = telecharger;
    this.#horloge = horloge;
  }

  async verifier(requete: Request, application: ApplicationAccess): Promise<Verdict> {
    const jeton = jetonDe(requete);
    if (jeton === null) return 'sans-jeton';
    const lu = lireLeJeton(jeton);
    const maintenant = this.#horloge();
    if (!lu || !revendicationsValables(lu.revendications, application, maintenant)) return 'refusee';
    const cle = await this.#cle(application.equipe, lu.kid, maintenant);
    if (!cle) return 'refusee';
    try {
      return (await crypto.subtle.verify(RS256, cle, lu.signature, lu.signe)) ? 'admise' : 'refusee';
    } catch {
      return 'refusee';
    }
  }

  async #cle(equipe: string, kid: string, maintenant: number): Promise<CryptoKey | null> {
    const gardees = () => (this.#cles?.equipe === equipe ? this.#cles : null);
    const fraiches = gardees();
    if (fraiches && maintenant - fraiches.lues < CLES_VALABLES_MS && fraiches.parId.has(kid)) return fraiches.parId.get(kid) ?? null;
    if (this.#lecture === null && maintenant - this.#tentee >= RELECTURE_MIN_MS) {
      this.#tentee = maintenant;
      this.#lecture = this.#lireLesCles(equipe, maintenant).finally(() => {
        this.#lecture = null;
      });
    }
    if (this.#lecture !== null) await this.#lecture;
    // Si la lecture a échoué, les clés d'avant servent encore : Access les garde un temps après en avoir changé.
    return gardees()?.parId.get(kid) ?? null;
  }

  async #lireLesCles(equipe: string, maintenant: number): Promise<void> {
    try {
      const reponse = await this.#telecharger(`${equipe}/cdn-cgi/access/certs`, { signal: AbortSignal.timeout(DELAI_MAX_MS) });
      if (!reponse.ok) return;
      const parId = await importerLesCles(await reponse.json());
      if (parId.size > 0) this.#cles = { equipe, lues: maintenant, parId };
    } catch {
      // Access injoignable : les clés d'avant restent, la lecture se refera.
    }
  }
}
