/**
 * Les notifications des alertes sur cet appareil (cahier des charges, § 4.7 ;
 * D-035) : l'autorisation du navigateur, l'abonnement de l'appareil auprès du
 * serveur et la notification d'essai. Le serveur envoie les notifications,
 * même appli fermée (serveur/veille.ts) ; le service worker les montre
 * (src/hors-reseau/sw.ts). Le téléphone et l'ordinateur s'abonnent chacun de
 * leur côté, par un bouton : le navigateur ne laisse pas une appli s'abonner
 * sans un geste de la personne. Et les alertes que le serveur a déjà
 * notifiées, à un appareil ou à l'autre : la pastille « notification
 * envoyée » des bandeaux (D-039).
 *
 * Ce fichier n'importe pas src/metier/notifications.ts, réservé au service
 * worker et au serveur (voir sw.ts).
 */
import { versBase64url } from './base64url.ts';
import { EchecDEchange, type Echec, type TransportDesNotifications } from './transport.ts';
import { MILLISECONDES_PAR_SECONDE } from '../metier/temps.ts';

/**
 * Où en sont les notifications sur cet appareil : pas encore vérifiées,
 * impossibles dans ce navigateur, bloquées par la personne dans le
 * navigateur, éteintes (pas d'abonnement), allumées.
 */
export type EtatDesNotifications = 'inconnu' | 'impossible' | 'bloquees' | 'eteintes' | 'allumees';

export type Autorisation = 'default' | 'granted' | 'denied';

/** Un abonnement du navigateur (`PushSubscription`), ce que l'appli en utilise. */
export interface AbonnementDuNavigateur {
  readonly endpoint: string;
  readonly options: { readonly applicationServerKey: ArrayBuffer | null };
  toJSON(): unknown;
  unsubscribe(): Promise<boolean>;
}

/** Le gestionnaire des abonnements du service worker de l'appli (`PushManager`). */
export interface GestionnaireDAbonnements {
  getSubscription(): Promise<AbonnementDuNavigateur | null>;
  subscribe(options: { userVisibleOnly: true; applicationServerKey: string }): Promise<AbonnementDuNavigateur>;
}

/** Ce que l'appli utilise du navigateur pour les notifications. */
export interface Navigateur {
  /** L'autorisation de notifier ; `null` si ce navigateur ne sait pas recevoir de notifications. */
  autorisation(): Autorisation | null;
  demanderLAutorisation(): Promise<Autorisation>;
  /** Le gestionnaire des abonnements ; `attendre` : attendre que le service worker de l'appli soit en place. */
  abonnements(attendre: boolean): Promise<GestionnaireDAbonnements | null>;
}

/** Au-delà, un service worker qui ne s'installe pas est tenu pour absent. */
const ATTENTE_DU_SERVICE_WORKER_MS = 10 * MILLISECONDES_PAR_SECONDE;

/** Le navigateur de cette fenêtre. */
export function navigateurDe(fenetre: Window): Navigateur {
  // Absents d'un navigateur qui ne sait pas notifier, ou d'une page servie sans HTTPS.
  const conteneur = 'serviceWorker' in fenetre.navigator ? fenetre.navigator.serviceWorker : undefined;
  const notification = (fenetre as { Notification?: typeof Notification }).Notification;
  const possible = conteneur !== undefined && notification !== undefined && 'PushManager' in fenetre;
  return {
    autorisation: () => (possible && notification ? notification.permission : null),
    demanderLAutorisation: async () => (notification ? notification.requestPermission() : 'denied'),
    async abonnements(attendre) {
      if (!possible || !conteneur) return null;
      const delai = new Promise<undefined>((ok) => setTimeout(ok, ATTENTE_DU_SERVICE_WORKER_MS, undefined));
      const inscription = attendre ? await Promise.race([conteneur.ready, delai]) : await conteneur.getRegistration();
      return inscription?.pushManager ?? null;
    },
  };
}

/** La clé de l'appli avec laquelle un abonnement a été pris. */
function cleDe(abonnement: AbonnementDuNavigateur): string | null {
  const cle = abonnement.options.applicationServerKey;
  return cle ? versBase64url(new Uint8Array(cle)) : null;
}

/** La clé rendue par le serveur : 65 octets en base64url. */
function lireLaCle(reponse: unknown): string {
  const cle = typeof reponse === 'object' && reponse !== null ? (reponse as { cle?: unknown }).cle : undefined;
  if (typeof cle !== 'string' || !/^B[A-Za-z0-9_-]{86}$/.test(cle)) throw new EchecDEchange('erreur');
  return cle;
}

const estEnvoyee = (reponse: unknown) => typeof reponse === 'object' && reponse !== null && (reponse as { envoyee?: unknown }).envoyee === true;

/** La clé d'envoi d'une alerte, telle que le serveur la garde (src/metier/alertes.ts) : « gel-2026-12-01 ». */
const CLE_D_ALERTE = /^[a-z]{1,20}-\d{4}-\d{2}-\d{2}$/;
/** Le serveur en garde quelques-unes (3 sortes sur 4 jours) ; au-delà, la réponse n'est pas la sienne. */
const ENVOYEES_MAX = 100;

/** Les alertes notifiées rendues par le serveur ; un `EchecDEchange` si la réponse est mal formée. */
function lireLesEnvoyees(reponse: unknown): ReadonlySet<string> {
  const envoyees = typeof reponse === 'object' && reponse !== null ? (reponse as { envoyees?: unknown }).envoyees : undefined;
  if (!Array.isArray(envoyees) || envoyees.length > ENVOYEES_MAX || !envoyees.every((cle) => typeof cle === 'string' && CLE_D_ALERTE.test(cle))) {
    throw new EchecDEchange('erreur');
  }
  return new Set(envoyees as string[]);
}

const ECHECS: Readonly<Record<Echec, string>> = {
  'hors-reseau': 'Hors réseau : réessayez une fois le réseau revenu.',
  connexion: 'Connexion expirée : reconnectez-vous, puis réessayez.',
  'serveur-absent': 'Le serveur n’est pas encore en service : réessayez plus tard.',
  erreur: 'Le serveur n’a pas répondu comme prévu : réessayez dans quelques minutes.',
};

const MESSAGES = {
  allumees: 'C’est fait : les alertes arriveront sur cet appareil, même appli fermée. « Envoyer une notification d’essai » permet de le vérifier.',
  refusees: 'Le navigateur n’a pas reçu votre accord : les notifications restent éteintes sur cet appareil.',
  impossibles: 'Ce navigateur ne peut pas recevoir les notifications de l’appli. Les bandeaux de la Météo restent visibles à l’ouverture.',
  navigateur: 'Le navigateur a refusé l’abonnement. Réessayez ; si cela recommence, vérifiez que les notifications sont permises pour l’appli dans les réglages du téléphone.',
  eteintes: 'Cet appareil ne recevra plus les notifications. Les bandeaux restent visibles dans l’appli.',
  essai: 'Notification d’essai envoyée : elle arrive dans quelques secondes.',
  essaiRate: 'La notification d’essai n’est pas partie. Réessayez dans quelques minutes ; si cela recommence, touchez « Ne plus les recevoir ici », puis de nouveau « Recevoir les notifications ».',
  plusAbonne: 'Cet appareil n’est plus abonné : touchez « Recevoir les notifications » pour le refaire.',
} as const;

export class Notifications {
  readonly #navigateur: Navigateur;
  readonly #transport: TransportDesNotifications;
  readonly #abonnes = new Set<() => void>();
  #version = 0;
  #etat: EtatDesNotifications;
  #occupe = false;
  #message: string | null = null;
  #rappele = false;
  #envoyees: ReadonlySet<string> = new Set();
  #relecture: Promise<void> | null = null;
  /** Le rappel de l'abonnement au serveur, parti à l'ouverture, tant qu'il n'a pas fini. */
  #rappel: Promise<void> | null = null;

  constructor(navigateur: Navigateur, transport: TransportDesNotifications) {
    this.#navigateur = navigateur;
    this.#transport = transport;
    const autorisation = navigateur.autorisation();
    this.#etat = autorisation === null ? 'impossible' : autorisation === 'denied' ? 'bloquees' : 'inconnu';
  }

  get etat(): EtatDesNotifications {
    return this.#etat;
  }

  /** Vrai pendant un geste (allumer, essayer, éteindre) : ses boutons attendent. */
  get occupe(): boolean {
    return this.#occupe;
  }

  /** Ce que le dernier geste a donné, en mots simples ; `null` avant tout geste. */
  get message(): string | null {
    return this.#message;
  }

  /**
   * Les alertes que le serveur a déjà notifiées, par leur clé d'envoi
   * (« gel-2026-12-01 ») : la pastille « notification envoyée » des bandeaux
   * (D-039). Vide tant que le serveur ne l'a pas dit.
   */
  get envoyees(): ReadonlySet<string> {
    return this.#envoyees;
  }

  /**
   * Relit au serveur les alertes déjà notifiées, une relecture à la fois.
   * Sans réseau, connexion expirée ou serveur pas encore en service : rien ne
   * change, la pastille attend une réponse du serveur.
   */
  relireLesEnvoyees(): Promise<void> {
    this.#relecture ??= this.#relireLesEnvoyees().finally(() => {
      this.#relecture = null;
    });
    return this.#relecture;
  }

  async #relireLesEnvoyees(): Promise<void> {
    try {
      const lues = lireLesEnvoyees(await this.#transport.envoyees());
      if (lues.size === this.#envoyees.size && [...lues].every((cle) => this.#envoyees.has(cle))) return;
      this.#envoyees = lues;
      this.#signaler();
    } catch {
      // Rien à dire : la pastille ne se montre que sur la parole du serveur.
    }
  }

  /** Augmente à chaque changement : l'écran se redessine quand elle change. */
  get version(): number {
    return this.#version;
  }

  /** Être prévenu de chaque changement ; rend la fonction qui arrête de prévenir. */
  ecouter(abonne: () => void): () => void {
    this.#abonnes.add(abonne);
    return () => this.#abonnes.delete(abonne);
  }

  /**
   * Vérifie l'état de cet appareil : à l'ouverture de l'appli, puis à chaque
   * retour sur elle (une autorisation changée dans le navigateur entre-temps).
   * Une fois par ouverture, l'abonnement est rappelé au serveur, qui a pu
   * l'oublier, et refait si la clé de l'appli a changé. Sans réseau, rien
   * n'est dit : ce sera pour la prochaine ouverture.
   */
  async verifier(): Promise<void> {
    const autorisation = this.#navigateur.autorisation();
    const gestionnaire = autorisation === null ? null : await this.#navigateur.abonnements(false);
    if (autorisation === null || !gestionnaire) return this.#changer('impossible');
    const abonnement = await gestionnaire.getSubscription();
    if (autorisation === 'denied') return this.#changer('bloquees');
    if (!abonnement) return this.#changer('eteintes');
    this.#changer('allumees');
    if (this.#rappele || autorisation !== 'granted') return;
    this.#rappele = true;
    this.#rappel = this.#rappeler(gestionnaire, abonnement).finally(() => {
      this.#rappel = null;
    });
    await this.#rappel;
  }

  /** Rappelle l'abonnement au serveur, qui a pu l'oublier ; le refait d'abord si la clé de l'appli a changé. */
  async #rappeler(gestionnaire: GestionnaireDAbonnements, abonnement: AbonnementDuNavigateur): Promise<void> {
    try {
      const cle = lireLaCle(await this.#transport.cle());
      if (cleDe(abonnement) !== cle) {
        await abonnement.unsubscribe();
        abonnement = await gestionnaire.subscribe({ userVisibleOnly: true, applicationServerKey: cle });
      }
      await this.#transport.abonner(abonnement.toJSON());
    } catch {
      this.#rappele = false;
    }
  }

  /** Vérifie tout de suite, puis à chaque retour sur l'appli. Rend la fonction qui débranche. */
  brancher(fenetre: Window): () => void {
    const auRetour = () => {
      if (fenetre.document.visibilityState === 'visible') void this.verifier().catch(() => undefined);
    };
    fenetre.document.addEventListener('visibilitychange', auRetour);
    void this.verifier().catch(() => undefined);
    return () => fenetre.document.removeEventListener('visibilitychange', auRetour);
  }

  /** « Recevoir les notifications » : l'accord du navigateur, puis l'abonnement de cet appareil. */
  allumer(): Promise<void> {
    return this.#geste(async () => {
      // D'abord l'accord, tant que le geste de la personne est tout frais : le navigateur l'exige.
      const autorisation = await this.#navigateur.demanderLAutorisation();
      if (autorisation !== 'granted') {
        this.#etat = autorisation === 'denied' ? 'bloquees' : 'eteintes';
        return autorisation === 'denied' ? null : MESSAGES.refusees;
      }
      const gestionnaire = await this.#navigateur.abonnements(true);
      if (!gestionnaire) {
        this.#etat = 'impossible';
        return MESSAGES.impossibles;
      }
      const cle = lireLaCle(await this.#transport.cle());
      let abonnement = await gestionnaire.getSubscription();
      if (abonnement && cleDe(abonnement) !== cle) {
        await abonnement.unsubscribe();
        abonnement = null;
      }
      abonnement ??= await gestionnaire.subscribe({ userVisibleOnly: true, applicationServerKey: cle });
      try {
        await this.#transport.abonner(abonnement.toJSON());
      } catch (e) {
        // Le serveur ne le connaît pas : l'appareil reste éteint, plutôt qu'allumé pour rien.
        await abonnement.unsubscribe().catch(() => false);
        throw e;
      }
      this.#rappele = true;
      this.#etat = 'allumees';
      return MESSAGES.allumees;
    });
  }

  /** « Envoyer une notification d'essai », à cet appareil seulement. */
  essayer(): Promise<void> {
    return this.#geste(async () => {
      const abonnement = await (await this.#navigateur.abonnements(false))?.getSubscription();
      if (!abonnement) {
        this.#etat = 'eteintes';
        return MESSAGES.plusAbonne;
      }
      if (estEnvoyee(await this.#transport.essayer(abonnement.endpoint))) return MESSAGES.essai;
      // Le serveur a pu l'oublier : il le reprend, puis réessaie une fois.
      await this.#transport.abonner(abonnement.toJSON());
      return estEnvoyee(await this.#transport.essayer(abonnement.endpoint)) ? MESSAGES.essai : MESSAGES.essaiRate;
    });
  }

  /**
   * « Ne plus les recevoir ici » : marche aussi sans réseau, le serveur
   * oubliera l'appareil à son prochain envoi refusé. Le rappel de
   * l'ouverture, s'il est en route, passe d'abord : arrivé après l'oubli, il
   * referait l'abonnement que le serveur vient d'oublier.
   */
  eteindre(): Promise<void> {
    return this.#geste(async () => {
      await this.#rappel;
      const abonnement = await (await this.#navigateur.abonnements(false))?.getSubscription();
      if (abonnement) {
        await this.#transport.desabonner(abonnement.endpoint).catch(() => undefined);
        await abonnement.unsubscribe();
      }
      this.#etat = 'eteintes';
      return MESSAGES.eteintes;
    });
  }

  /** Un geste à la fois ; son résultat, ou la raison de son échec, devient le message. */
  async #geste(travail: () => Promise<string | null>): Promise<void> {
    if (this.#occupe) return;
    this.#occupe = true;
    this.#message = null;
    this.#signaler();
    try {
      this.#message = await travail();
    } catch (e) {
      this.#message = e instanceof EchecDEchange ? ECHECS[e.raison] : MESSAGES.navigateur;
    } finally {
      this.#occupe = false;
      this.#signaler();
    }
  }

  #changer(etat: EtatDesNotifications): void {
    if (etat === this.#etat) return;
    this.#etat = etat;
    this.#signaler();
  }

  #signaler(): void {
    this.#version += 1;
    for (const abonne of this.#abonnes) abonne();
  }
}
