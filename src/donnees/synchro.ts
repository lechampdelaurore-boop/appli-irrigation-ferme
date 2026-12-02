/**
 * La synchronisation avec le serveur (cahier des charges, § 7), en arrière-
 * plan : l'écran ne l'attend jamais (§ 7 quinquies).
 *
 * Un échange : recevoir d'abord les lignes arrivées sur le serveur depuis le
 * dernier échange (curseur), puis envoyer les saisies en attente. Les trois
 * règles du § 7 :
 * (a) une saisie n'est jamais perdue : elle ne quitte l'attente que quand le
 *     serveur l'a reçue, même sans réseau ou connexion expirée ;
 * (b) la plus récente gagne, ligne par ligne, et l'appli le dit
 *     (« modifié sur l'ordinateur à 18 h 12 ») ;
 * (c) l'alarme ne dépend jamais du réseau : rien ici ne la touche.
 *
 * Si le serveur a été recréé (son identifiant de base a changé), l'appareil
 * lui renvoie tout ce qu'il a. Si l'appli a appris de nouvelles sortes de
 * lignes, elle relit tout le serveur.
 */
import { cleDeLigne, LIGNES_PAR_ECHANGE, lireLigne, SIGNATURE_DES_REGLES, type Json, type Ligne, type NomAppareil } from './lignes.ts';
import type { Magasin, Remplacement } from './magasin.ts';
import { EchecDEchange, type Echec, type Transport } from './transport.ts';
import { MILLISECONDES_PAR_MINUTE, MILLISECONDES_PAR_SECONDE } from '../metier/temps.ts';

export type EtatSynchro = 'jamais' | 'en-cours' | 'a-jour' | Echec;

/** Un remplacement à dire à l'écran : quelle ligne, par quel appareil, quand. */
export type RemplacementVu = { collection: string; id: string; appareilNom: NomAppareil; modifieLe: number };

/** Clés d'état gardées dans l'appareil. */
const BASE = 'synchro.base';
const CURSEUR = 'synchro.curseur';
const REGLES = 'synchro.regles';
const DERNIER_ECHANGE = 'synchro.dernier-echange';
const REMPLACEMENTS = 'synchro.remplacements';

/** Garde-fou : au plus autant de paquets reçus par échange. */
const PAQUETS_PAR_ECHANGE = 100;
/** Les remplacements gardés pour l'écran, les plus récents. */
const REMPLACEMENTS_GARDES = 20;
/** Après une saisie, le temps que les saisies rapprochées partent ensemble. */
const DELAI_APRES_SAISIE_MS = 2 * MILLISECONDES_PAR_SECONDE;
/** Un échange de routine, tant que l'appli est à l'écran. */
const PERIODE_MS = 5 * MILLISECONDES_PAR_MINUTE;

type Reception = { base: string; lignes: unknown[]; curseur: number; suite: boolean };
type ResultatEnvoi = { refus: unknown[]; invalides: { collection: string; id: string }[] };

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function lireReception(x: unknown): Reception | null {
  if (!estObjet(x)) return null;
  const { base, lignes, curseur, suite } = x;
  if (typeof base !== 'string' || base.length === 0 || base.length > 100) return null;
  if (!Array.isArray(lignes) || typeof suite !== 'boolean') return null;
  if (typeof curseur !== 'number' || !Number.isSafeInteger(curseur) || curseur < 0) return null;
  return { base, lignes, curseur, suite };
}

function lireResultatEnvoi(x: unknown): ResultatEnvoi | null {
  if (!estObjet(x) || !Array.isArray(x.refus) || !Array.isArray(x.invalides)) return null;
  const invalides = x.invalides.filter((i): i is { collection: string; id: string } => estObjet(i) && typeof i.collection === 'string' && typeof i.id === 'string');
  return { refus: x.refus, invalides };
}

/** Les lignes du serveur sont déjà vérifiées par lui : l'horloge de cet appareil n'a pas à les juger. */
function lignesDuServeur(brutes: readonly unknown[]): Ligne[] {
  return brutes.map((brute) => lireLigne(brute, Number.POSITIVE_INFINITY)).filter((ligne): ligne is Ligne => ligne !== null);
}

function lireRemplacementsVus(x: Json | undefined): RemplacementVu[] {
  if (!Array.isArray(x)) return [];
  return x.filter(
    (r): r is RemplacementVu =>
      estObjet(r) &&
      typeof r.collection === 'string' &&
      typeof r.id === 'string' &&
      (r.appareilNom === 'téléphone' || r.appareilNom === 'ordinateur') &&
      typeof r.modifieLe === 'number',
  );
}

export class Synchro {
  readonly #magasin: Magasin;
  readonly #transport: Transport;
  readonly #horloge: () => number;
  readonly #abonnes = new Set<() => void>();
  #etat: EtatSynchro = 'jamais';
  #version = 0;
  #enCours: Promise<void> | null = null;
  #relancer = false;
  #attenteSaisie: ReturnType<typeof setTimeout> | null = null;

  constructor(magasin: Magasin, transport: Transport, horloge: () => number = () => Date.now()) {
    this.#magasin = magasin;
    this.#transport = transport;
    this.#horloge = horloge;
  }

  get etat(): EtatSynchro {
    return this.#etat;
  }

  /** Augmente à chaque changement d'état : l'écran se redessine quand elle change. */
  get version(): number {
    return this.#version;
  }

  /** L'heure du dernier échange abouti, gardée dans l'appareil. */
  get dernierEchange(): number | null {
    const heure = this.#magasin.etat(DERNIER_ECHANGE);
    return typeof heure === 'number' ? heure : null;
  }

  /** Les saisies de cet appareil remplacées par un autre, à dire à l'écran jusqu'à « Compris ». */
  get remplacements(): RemplacementVu[] {
    return lireRemplacementsVus(this.#magasin.etat(REMPLACEMENTS));
  }

  oublierRemplacements(): Promise<void> {
    return this.#magasin.ecrireEtat(REMPLACEMENTS, []);
  }

  /** Être prévenu de chaque changement d'état ; rend la fonction qui arrête de prévenir. */
  ecouter(abonne: () => void): () => void {
    this.#abonnes.add(abonne);
    return () => this.#abonnes.delete(abonne);
  }

  /** Un échange complet. Un seul à la fois : un appel pendant un échange en relance un autre juste après. */
  synchroniser(): Promise<void> {
    if (this.#enCours) {
      this.#relancer = true;
      return this.#enCours;
    }
    const travail = (async () => {
      try {
        do {
          this.#relancer = false;
          await this.#echange();
        } while (this.#relancer);
      } finally {
        this.#enCours = null;
      }
    })();
    this.#enCours = travail;
    return travail;
  }

  /** Après une saisie : un échange un peu plus tard, pour que les saisies rapprochées partent ensemble. */
  apresSaisie(): void {
    if (this.#attenteSaisie !== null) clearTimeout(this.#attenteSaisie);
    this.#attenteSaisie = setTimeout(() => {
      this.#attenteSaisie = null;
      void this.synchroniser();
    }, DELAI_APRES_SAISIE_MS);
  }

  /**
   * Branche les déclencheurs : tout de suite, après chaque saisie, au retour
   * du réseau, au retour sur l'appli, et toutes les cinq minutes tant
   * qu'elle est à l'écran. Rend la fonction qui débranche.
   */
  brancher(fenetre: Window): () => void {
    const visible = () => fenetre.document.visibilityState === 'visible';
    let saisiesVues = this.#magasin.saisies;
    const arreterDEcouter = this.#magasin.ecouter(() => {
      if (this.#magasin.saisies === saisiesVues) return;
      saisiesVues = this.#magasin.saisies;
      this.apresSaisie();
    });
    const enLigne = () => void this.synchroniser();
    const horsLigne = () => {
      if (!this.#enCours) this.#changer('hors-reseau');
    };
    const auRetour = () => {
      if (visible()) void this.synchroniser();
    };
    fenetre.addEventListener('online', enLigne);
    fenetre.addEventListener('offline', horsLigne);
    fenetre.document.addEventListener('visibilitychange', auRetour);
    const routine = setInterval(auRetour, PERIODE_MS);
    void this.synchroniser();
    return () => {
      arreterDEcouter();
      fenetre.removeEventListener('online', enLigne);
      fenetre.removeEventListener('offline', horsLigne);
      fenetre.document.removeEventListener('visibilitychange', auRetour);
      clearInterval(routine);
      if (this.#attenteSaisie !== null) clearTimeout(this.#attenteSaisie);
    };
  }

  async #echange(): Promise<void> {
    this.#changer('en-cours');
    try {
      await this.#recevoir();
      const refusees = await this.#envoyer();
      await this.#magasin.ecrireEtat(DERNIER_ECHANGE, this.#horloge());
      // Une saisie refusée par le serveur reste en attente dans l'appareil (règle a).
      this.#changer(refusees > 0 ? 'erreur' : 'a-jour');
    } catch (e) {
      this.#changer(e instanceof EchecDEchange ? e.raison : 'erreur');
    }
  }

  async #recevoir(): Promise<void> {
    if (this.#magasin.etat(REGLES) !== SIGNATURE_DES_REGLES) {
      // Nouvelles sortes de lignes : relire tout le serveur.
      await this.#magasin.appliquerDuServeur([], { [CURSEUR]: 0, [REGLES]: SIGNATURE_DES_REGLES });
    }
    for (let paquet = 0; paquet < PAQUETS_PAR_ECHANGE; paquet += 1) {
      const base = this.#magasin.etat(BASE);
      const curseur = this.#magasin.etat(CURSEUR);
      const depuis = typeof curseur === 'number' ? curseur : 0;
      const reception = lireReception(await this.#transport.recevoir(depuis));
      if (!reception) throw new EchecDEchange('erreur');
      if (reception.base !== base && (typeof base === 'string' || depuis !== 0)) {
        // Base recréée : ce qu'elle avait est perdu ; l'appareil lui renvoie tout, puis relit depuis le début.
        if (typeof base === 'string') await this.#magasin.remettreToutEnAttente({ [BASE]: reception.base, [CURSEUR]: 0 });
        else await this.#magasin.appliquerDuServeur([], { [CURSEUR]: 0 });
        continue;
      }
      const etat = { [BASE]: reception.base, [CURSEUR]: reception.curseur };
      await this.#noter(await this.#magasin.appliquerDuServeur(lignesDuServeur(reception.lignes), etat));
      if (!reception.suite) return;
    }
  }

  /** Envoie les saisies en attente, par paquets ; rend le nombre de saisies refusées comme invalides. */
  async #envoyer(): Promise<number> {
    const enAttente = this.#magasin.envoisEnAttente();
    let refusees = 0;
    for (let debut = 0; debut < enAttente.length; debut += LIGNES_PAR_ECHANGE) {
      const paquet = enAttente.slice(debut, debut + LIGNES_PAR_ECHANGE);
      const resultat = lireResultatEnvoi(await this.#transport.envoyer(paquet));
      if (!resultat) throw new EchecDEchange('erreur');
      const invalides = new Set(resultat.invalides.map((i) => cleDeLigne(i.collection, i.id)));
      await this.#magasin.confirmerEnvois(paquet.filter((ligne) => !invalides.has(cleDeLigne(ligne.collection, ligne.id))));
      // Une version plus récente était déjà sur le serveur : la voici.
      await this.#noter(await this.#magasin.appliquerDuServeur(lignesDuServeur(resultat.refus)));
      refusees += invalides.size;
    }
    return refusees;
  }

  async #noter(remplacements: readonly Remplacement[]): Promise<void> {
    if (remplacements.length === 0) return;
    const nouveaux: RemplacementVu[] = remplacements.map(({ apres }) => ({
      collection: apres.collection,
      id: apres.id,
      appareilNom: apres.appareilNom,
      modifieLe: apres.modifieLe,
    }));
    const anciens = this.remplacements.filter((r) => !nouveaux.some((n) => n.collection === r.collection && n.id === r.id));
    await this.#magasin.ecrireEtat(REMPLACEMENTS, [...anciens, ...nouveaux].slice(-REMPLACEMENTS_GARDES));
  }

  #changer(etat: EtatSynchro): void {
    if (etat === this.#etat) return;
    this.#etat = etat;
    this.#version += 1;
    for (const abonne of this.#abonnes) abonne();
  }
}
