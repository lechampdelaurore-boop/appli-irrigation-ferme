/**
 * Le serveur de l'appli (cahier des charges, § 7 et § 7 quater) : les
 * adresses sous /api/, les seules qui passent par du code. Tout le reste (les
 * pages de l'appli) est servi tel quel par Cloudflare, sans compter.
 *
 * - GET  /api/connexion : la page de connexion de Cloudflare Access ramène
 *   ici après le code reçu par courriel, et d'ici à l'appli (bouton « Se
 *   reconnecter »).
 * - POST /api/synchro/envoyer, corps `{ lignes }` : les saisies d'un
 *   appareil ; rend les lignes refusées parce qu'une version plus récente est
 *   déjà là (avec cette version) et les lignes mal formées.
 * - GET  /api/synchro/recevoir?depuis=N : les lignes arrivées après le
 *   numéro N, par paquets, avec l'identifiant de la base.
 * - Les notifications des alertes (D-035) : GET /api/notifications/cle, la
 *   clé publique de l'appli ; POST /api/notifications/abonnement, corps
 *   `{ abonnement }` tel que le navigateur le donne ;
 *   POST /api/notifications/desabonnement et POST /api/notifications/essai,
 *   corps `{ adresse }`, l'adresse de l'abonnement de l'appareil ;
 *   GET /api/notifications/envoyees, les alertes déjà notifiées, pour la
 *   pastille « notification envoyée » des bandeaux (D-039).
 * - La sauvegarde automatique (D-040) : GET /api/sauvegardes, les copies
 *   gardées ; POST /api/sauvegardes/maintenant, corps `{}`, « Sauvegarder
 *   maintenant » ; GET /api/sauvegardes/copie?numero=N&depuis=K, les
 *   données de la copie N, par paquets, comme une réception.
 * - Dans l'environnement d'essai local seulement (introuvables en ligne),
 *   pour les parcours navigateur : POST /api/essai/veiller, une veille à une
 *   heure choisie, avec un faux Open-Meteo ; GET /api/essai/reveil, l'heure
 *   du prochain réveil de la base ; POST /api/essai/sonner, le réveil qui
 *   sonne tout de suite, sa veille à une heure choisie.
 *
 * La veille des alertes ne passe par aucune adresse : la base de la ferme
 * la lance elle-même, à son réveil (ferme.ts, D-035) ; la copie de la
 * semaine non plus : la base la fait au premier échange qui la trouve due.
 *
 * Gardes, dans l'ordre : adresse et méthode connues ; demande faite par
 * l'appli elle-même, pas par un autre site ; passée par la connexion par code
 * (le jeton de Cloudflare Access, vérifié par le serveur lui-même : acces.ts,
 * D-036) ; base déclarée (en ligne depuis D-032) ; pas plus de
 * DEMANDES_PAR_MINUTE ; demande bien formée et de taille raisonnable. Les
 * réponses d'erreur ne disent rien de technique (§ 7 quater).
 */
import { LIGNES_PAR_ECHANGE, PREMIERE_DATE_POSSIBLE } from '../src/donnees/lignes.ts';
import { MILLISECONDES_PAR_MINUTE } from '../src/metier/temps.ts';
import { lireLApplicationAccess, VerificateurDAcces, type SecretsDAcces } from './acces.ts';
import type { Copie, CopieFaite, LignesDeLaCopie } from './copies.ts';
import type { ResultatEnvoi, ResultatReception } from './registre.ts';
import type { BilanDeVeille, OptionsDeVeille, VeilleDEssai } from './veille.ts';
import { estAdresseDeNotification, lireLAbonnement, type Abonnement, type Telecharger } from './web-push.ts';

/** La ferme vue du Worker : les méthodes de `Ferme` (ferme.ts), appelées à distance. */
export interface FermeDistante {
  envoyer(lignes: unknown[]): Promise<ResultatEnvoi>;
  recevoir(depuis: number, limite: number): Promise<ResultatReception>;
  veiller(maintenant: number, options?: OptionsDeVeille): Promise<BilanDeVeille>;
  cleDesNotifications(): Promise<string>;
  alertesNotifiees(): Promise<string[]>;
  abonner(abonnement: Abonnement): Promise<boolean>;
  desabonner(adresse: string): Promise<void>;
  essayerLesNotifications(adresse: string): Promise<boolean>;
  copies(): Promise<Copie[]>;
  sauvegarder(): Promise<CopieFaite>;
  lignesDeLaCopie(numero: number, depuis: number, limite: number): Promise<LignesDeLaCopie | null>;
  reveilPourEssai(): Promise<number | null>;
  sonnerPourEssai(essai: VeilleDEssai): Promise<void>;
}

/** `env.FERME` : l'espace des objets de la classe `Ferme`. */
export interface EspaceDeFermes {
  idFromName(nom: string): unknown;
  get(id: unknown): FermeDistante;
}

/** Les secrets de la connexion par code (acces.ts), saisis par le porteur lui-même, s'ajoutent à la configuration. */
export type Env = SecretsDAcces & {
  /** Déclarée en ligne depuis D-032 ; absente d'une configuration qui ne la déclare pas : le serveur répond alors « base absente ». */
  FERME?: EspaceDeFermes;
  /** « oui » dans l'environnement d'essai local seulement : chaque essai y a sa propre ferme. */
  FERMES_D_ESSAI?: string;
};

/**
 * Le contexte d'une demande. Cloudflare y met `access` quand la connexion par
 * code a admis la personne, mais seulement là où il le peut : dans les essais
 * locaux, pas en ligne pour un Worker qui sert aussi les pages de l'appli
 * (acces.ts). Sans lui, le serveur vérifie le jeton lui-même.
 */
export type Contexte = { readonly access?: unknown };

const ERREURS = {
  introuvable: 404,
  methode: 405,
  origine: 403,
  'acces-absent': 403,
  'acces-refuse': 403,
  'acces-a-regler': 503,
  'base-absente': 503,
  'trop-de-demandes': 429,
  format: 415,
  'trop-gros': 413,
  requete: 400,
  serveur: 500,
} as const;

type CodeErreur = keyof typeof ERREURS;

const ROUTES: Readonly<Record<string, 'GET' | 'POST'>> = {
  '/api/connexion': 'GET',
  '/api/synchro/envoyer': 'POST',
  '/api/synchro/recevoir': 'GET',
  '/api/notifications/cle': 'GET',
  '/api/notifications/abonnement': 'POST',
  '/api/notifications/desabonnement': 'POST',
  '/api/notifications/essai': 'POST',
  '/api/notifications/envoyees': 'GET',
  '/api/sauvegardes': 'GET',
  '/api/sauvegardes/maintenant': 'POST',
  '/api/sauvegardes/copie': 'GET',
  '/api/essai/veiller': 'POST',
  '/api/essai/reveil': 'GET',
  '/api/essai/sonner': 'POST',
};

/** Les adresses de l'environnement d'essai local seulement : introuvables en ligne. */
const ROUTES_D_ESSAI: ReadonlySet<string> = new Set(['/api/essai/veiller', '/api/essai/reveil', '/api/essai/sonner']);

/**
 * Frein contre une boucle ou un abus, par ferme et par instance du Worker. En
 * ligne, il n'y a qu'une ferme ; les essais locaux en ont une par parcours,
 * chacune avec son propre plafond, comme en ligne.
 */
const DEMANDES_PAR_MINUTE = 120;
/** Un envoi de LIGNES_PAR_ECHANGE lignes pèse bien moins. */
const TAILLE_MAX_OCTETS = 1_000_000;
/** L'unique ferme ; les essais locaux en ont une par parcours (FERMES_D_ESSAI). */
const NOM_DE_LA_FERME = 'ferme';
const NOM_D_ESSAI = /^[a-z0-9-]{1,64}$/;

const ENTETES: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function json(corps: unknown, statut = 200, autres: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { ...ENTETES, 'Content-Type': 'application/json; charset=utf-8', ...autres },
  });
}

function erreur(code: CodeErreur, autres: Record<string, string> = {}): Response {
  return json({ erreur: code }, ERREURS[code], autres);
}

/** Vrai si la demande vient d'une page de l'appli, pas d'un autre site. */
function vientDeLAppli(requete: Request, adresse: URL): boolean {
  const site = requete.headers.get('Sec-Fetch-Site');
  if (site !== null && site !== 'same-origin') return false;
  const origine = requete.headers.get('Origin');
  return origine === null || origine === adresse.origin;
}

/** Un entier positif écrit en chiffres ; `parDefaut` s'il manque, `null` s'il est mal écrit. */
function lireEntier(texte: string | null, parDefaut: number): number | null {
  if (texte === null) return parDefaut;
  return /^\d{1,15}$/.test(texte) ? Number(texte) : null;
}

/** Le corps de la demande, sans jamais lire plus de TAILLE_MAX_OCTETS ; `null` s'il est trop gros. */
async function lireTexte(requete: Request): Promise<string | null> {
  if (Number(requete.headers.get('Content-Length') ?? 0) > TAILLE_MAX_OCTETS) return null;
  if (!requete.body) return '';
  const lecteur = requete.body.getReader();
  const morceaux: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.byteLength;
    if (total > TAILLE_MAX_OCTETS) {
      await lecteur.cancel();
      return null;
    }
    morceaux.push(value);
  }
  const octets = new Uint8Array(total);
  let position = 0;
  for (const morceau of morceaux) {
    octets.set(morceau, position);
    position += morceau.byteLength;
  }
  return new TextDecoder().decode(octets);
}

type ErreurDeCorps = 'format' | 'trop-gros' | 'requete';

/** Le corps JSON de la demande, un objet ; sinon l'erreur à rendre. */
async function lireCorps(requete: Request): Promise<{ corps: Record<string, unknown> } | ErreurDeCorps> {
  if (!/^application\/json\s*(;|$)/i.test(requete.headers.get('Content-Type') ?? '')) return 'format';
  const texte = await lireTexte(requete);
  if (texte === null) return 'trop-gros';
  let corps: unknown;
  try {
    corps = JSON.parse(texte);
  } catch {
    return 'requete';
  }
  return typeof corps === 'object' && corps !== null && !Array.isArray(corps) ? { corps: corps as Record<string, unknown> } : 'requete';
}

async function lireLignesEnvoyees(requete: Request): Promise<unknown[] | ErreurDeCorps> {
  const lu = await lireCorps(requete);
  if (typeof lu === 'string') return lu;
  const { lignes } = lu.corps;
  if (!Array.isArray(lignes) || lignes.length > LIGNES_PAR_ECHANGE) return 'requete';
  return lignes;
}

/** Un faux Open-Meteo des essais locaux : sur cette machine seulement. */
const FAUX_SERVICE = /^http:\/\/127\.0\.0\.1:\d{1,5}\/[A-Za-z0-9/_-]*$/;

/** Une veille des essais locaux : l'heure qu'elle croit être, et un faux Open-Meteo facultatif ; `null` si mal formée. */
function lireUneVeilleDEssai(corps: Record<string, unknown>): VeilleDEssai | null {
  const { maintenant, openMeteo } = corps;
  if (typeof maintenant !== 'number' || !Number.isSafeInteger(maintenant) || maintenant < PREMIERE_DATE_POSSIBLE) return null;
  if (openMeteo !== undefined && (typeof openMeteo !== 'string' || !FAUX_SERVICE.test(openMeteo))) return null;
  return { veilleA: maintenant, options: openMeteo === undefined ? {} : { openMeteo } };
}

/** Les notifications : clé, abonnement, désabonnement, essai, alertes notifiées ; et la veille à la demande des essais locaux. */
async function repondreNotifications(chemin: string, requete: Request, ferme: FermeDistante, essai: boolean): Promise<Response> {
  if (chemin === '/api/notifications/cle') return json({ cle: await ferme.cleDesNotifications() });
  if (chemin === '/api/notifications/envoyees') return json({ envoyees: await ferme.alertesNotifiees() });
  if (chemin === '/api/essai/reveil') return json({ reveil: await ferme.reveilPourEssai() });
  const lu = await lireCorps(requete);
  if (typeof lu === 'string') return erreur(lu);
  const { corps } = lu;
  if (chemin === '/api/notifications/abonnement') {
    const abonnement = lireLAbonnement(corps.abonnement, essai);
    return abonnement && (await ferme.abonner(abonnement)) ? json({ abonne: true }) : erreur('requete');
  }
  if (chemin === '/api/essai/veiller' || chemin === '/api/essai/sonner') {
    const veille = lireUneVeilleDEssai(corps);
    if (!veille) return erreur('requete');
    if (chemin === '/api/essai/veiller') return json(await ferme.veiller(veille.veilleA, veille.options));
    await ferme.sonnerPourEssai(veille);
    return json({ sonne: true });
  }
  const { adresse } = corps;
  if (!estAdresseDeNotification(adresse, essai)) return erreur('requete');
  if (chemin === '/api/notifications/desabonnement') {
    await ferme.desabonner(adresse);
    return json({ desabonne: true });
  }
  return json({ envoyee: await ferme.essayerLesNotifications(adresse) });
}

/** La sauvegarde automatique (D-040) : les copies gardées, « Sauvegarder maintenant », les données d'une copie. */
async function repondreSauvegardes(adresse: URL, requete: Request, ferme: FermeDistante): Promise<Response> {
  if (adresse.pathname === '/api/sauvegardes') return json({ copies: await ferme.copies() });
  if (adresse.pathname === '/api/sauvegardes/maintenant') {
    const lu = await lireCorps(requete);
    return typeof lu === 'string' ? erreur(lu) : json(await ferme.sauvegarder());
  }
  const numero = lireEntier(adresse.searchParams.get('numero'), 0);
  const depuis = lireEntier(adresse.searchParams.get('depuis'), 0);
  if (numero === null || numero < 1 || depuis === null) return erreur('requete');
  const paquet = await ferme.lignesDeLaCopie(numero, depuis, LIGNES_PAR_ECHANGE);
  return paquet ? json(paquet) : erreur('introuvable');
}

function nomDeLaFerme(requete: Request, env: Env): string {
  const essai = requete.headers.get('X-Essai-Ferme');
  if (env.FERMES_D_ESSAI === 'oui' && essai !== null && NOM_D_ESSAI.test(essai)) return `essai-${essai}`;
  return NOM_DE_LA_FERME;
}

/** `telecharger` : la lecture des clés publiques d'Access (acces.ts) ; un faux dans les essais. */
type Options = { horloge?: () => number; demandesParMinute?: number; telecharger?: Telecharger };

export function creerServeur(options: Options = {}): { repondre(requete: Request, env: Env, ctx: Contexte): Promise<Response> } {
  const horloge = options.horloge ?? (() => Date.now());
  const plafond = options.demandesParMinute ?? DEMANDES_PAR_MINUTE;
  const verificateur = new VerificateurDAcces(options.telecharger ?? ((adresse, init) => fetch(adresse, init)), horloge);
  /** La minute en cours de chaque ferme : quand elle a commencé, combien de demandes. */
  const fenetres = new Map<string, { debut: number; nombre: number }>();

  function admettre(nom: string): boolean {
    const maintenant = horloge();
    // Les minutes finies sont oubliées : la mémoire reste petite, même avec beaucoup de fermes d'essai.
    for (const [autre, fenetre] of fenetres) if (maintenant - fenetre.debut >= MILLISECONDES_PAR_MINUTE) fenetres.delete(autre);
    const fenetre = fenetres.get(nom) ?? { debut: maintenant, nombre: 0 };
    fenetre.nombre += 1;
    fenetres.set(nom, fenetre);
    return fenetre.nombre <= plafond;
  }

  /**
   * La connexion par code (D-036) : `null` si la demande est admise. La parole
   * de Cloudflare suffit là où il la donne (`ctx.access`) ; sinon, le jeton est
   * vérifié avec les secrets du porteur : sans eux, l'accès est « à régler ».
   */
  async function refusDAcces(requete: Request, env: Env, ctx: Contexte): Promise<CodeErreur | null> {
    if (ctx.access) return null;
    const application = lireLApplicationAccess(env);
    if (!application) return 'acces-a-regler';
    const verdict = await verificateur.verifier(requete, application);
    if (verdict === 'admise') return null;
    return verdict === 'sans-jeton' ? 'acces-absent' : 'acces-refuse';
  }

  async function repondre(requete: Request, env: Env, ctx: Contexte): Promise<Response> {
    const adresse = new URL(requete.url);
    const essai = env.FERMES_D_ESSAI === 'oui';
    const methode = ROUTES_D_ESSAI.has(adresse.pathname) && !essai ? undefined : ROUTES[adresse.pathname];
    if (!methode) return erreur('introuvable');
    if (requete.method !== methode) return erreur('methode', { Allow: methode });
    // Ramène à l'appli ; adresse fixe, rien n'est lu de la demande.
    if (adresse.pathname === '/api/connexion') return new Response(null, { status: 302, headers: { ...ENTETES, Location: '/' } });
    if (!vientDeLAppli(requete, adresse)) return erreur('origine');
    const refus = await refusDAcces(requete, env, ctx);
    if (refus) return erreur(refus);
    if (!env.FERME) return erreur('base-absente');
    const nom = nomDeLaFerme(requete, env);
    if (!admettre(nom)) return erreur('trop-de-demandes');
    const ferme = env.FERME.get(env.FERME.idFromName(nom));
    try {
      if (adresse.pathname === '/api/synchro/recevoir') {
        const depuis = lireEntier(adresse.searchParams.get('depuis'), 0);
        const limite = lireEntier(adresse.searchParams.get('limite'), LIGNES_PAR_ECHANGE);
        if (depuis === null || limite === null || limite < 1 || limite > LIGNES_PAR_ECHANGE) return erreur('requete');
        return json(await ferme.recevoir(depuis, limite));
      }
      if (adresse.pathname.startsWith('/api/sauvegardes')) return await repondreSauvegardes(adresse, requete, ferme);
      if (adresse.pathname !== '/api/synchro/envoyer') return await repondreNotifications(adresse.pathname, requete, ferme, essai);
      const lignes = await lireLignesEnvoyees(requete);
      if (!Array.isArray(lignes)) return erreur(lignes);
      return json(await ferme.envoyer(lignes));
    } catch {
      return erreur('serveur');
    }
  }

  return { repondre };
}
