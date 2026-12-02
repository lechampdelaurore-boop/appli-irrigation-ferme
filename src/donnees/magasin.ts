/**
 * La copie des données dans l'appareil (cahier des charges, § 7) : toutes les
 * lignes sont lues une fois au démarrage, gardées en mémoire pour que l'écran
 * réponde sans attendre (§ 7 quinquies), et chaque saisie est écrite aussitôt
 * dans la mémoire durable de l'appareil (IndexedDB dans le navigateur).
 *
 * Chaque saisie est aussi mise « en attente d'envoi » : elle y reste jusqu'à
 * ce que le serveur l'ait reçue, même sans réseau ou connexion expirée
 * (§ 7, règle a : une saisie n'est jamais perdue). Les lignes venues du
 * serveur ne remplacent la copie de l'appareil que si elles sont plus
 * récentes (§ 7, règle b).
 */
import { cleDeLigne, COLLECTIONS_AUTOMATIQUES, estPlusRecente, lireLigne, type Json, type Ligne, type NomAppareil } from './lignes.ts';

export type Contenu = { lignes: Ligne[]; envois: Ligne[]; etat: [string, Json][] };

/** Une saisie de cet appareil remplacée par celle, plus récente, d'un autre appareil. */
export type Remplacement = { avant: Ligne; apres: Ligne };

/** Ce qui est écrit d'un coup, en une seule transaction : tout ou rien. */
export type Lot = {
  lignes?: readonly Ligne[];
  envois?: readonly Ligne[];
  envoisRetires?: readonly Pick<Ligne, 'collection' | 'id'>[];
  etat?: Readonly<Record<string, Json>>;
};

/** La mémoire durable de l'appareil. */
export interface Persistance {
  charger(): Promise<Contenu>;
  ecrire(lot: Lot): Promise<void>;
}

/** Une mémoire qui ne survit pas à la page : pour les tests, et en dernier recours. */
export function persistanceEnMemoire(depart?: Partial<Contenu>): Persistance & { contenu: () => Contenu } {
  const lignes = new Map((depart?.lignes ?? []).map((l) => [cleDeLigne(l.collection, l.id), l]));
  const envois = new Map((depart?.envois ?? []).map((l) => [cleDeLigne(l.collection, l.id), l]));
  const etat = new Map(depart?.etat ?? []);
  const contenu = (): Contenu => ({ lignes: [...lignes.values()], envois: [...envois.values()], etat: [...etat.entries()] });
  return {
    contenu,
    charger: async () => structuredClone(contenu()),
    ecrire: async (lot) => {
      for (const l of lot.lignes ?? []) lignes.set(cleDeLigne(l.collection, l.id), structuredClone(l));
      for (const l of lot.envois ?? []) envois.set(cleDeLigne(l.collection, l.id), structuredClone(l));
      for (const l of lot.envoisRetires ?? []) envois.delete(cleDeLigne(l.collection, l.id));
      for (const [cle, valeur] of Object.entries(lot.etat ?? {})) etat.set(cle, structuredClone(valeur));
    },
  };
}

/** Clé d'état : l'identifiant de cet appareil, tiré au hasard à la première ouverture. */
const ETAT_APPAREIL = 'appareil';

type Options = { horloge?: () => number; nouvelIdentifiant?: () => string };

export class Magasin {
  readonly #persistance: Persistance;
  readonly #horloge: () => number;
  readonly #lignes = new Map<string, Ligne>();
  readonly #envois = new Map<string, Ligne>();
  readonly #etat = new Map<string, Json>();
  readonly #abonnes = new Set<() => void>();
  #version = 0;
  #saisies = 0;
  /** Dernière écriture refusée par la mémoire de l'appareil, à montrer à l'écran. */
  erreur: string | null = null;
  readonly appareil: { id: string; nom: NomAppareil };

  private constructor(persistance: Persistance, appareil: { id: string; nom: NomAppareil }, horloge: () => number) {
    this.#persistance = persistance;
    this.appareil = appareil;
    this.#horloge = horloge;
  }

  /** Ouvre la copie de l'appareil : relit tout ce qu'elle contient. */
  static async ouvrir(persistance: Persistance, nom: NomAppareil, options: Options = {}): Promise<Magasin> {
    const horloge = options.horloge ?? (() => Date.now());
    const contenu = await persistance.charger();
    const etat = new Map(contenu.etat);
    let id = etat.get(ETAT_APPAREIL);
    if (typeof id !== 'string') {
      id = (options.nouvelIdentifiant ?? (() => crypto.randomUUID()))();
      await persistance.ecrire({ etat: { [ETAT_APPAREIL]: id } });
      etat.set(ETAT_APPAREIL, id);
    }
    const magasin = new Magasin(persistance, { id, nom }, horloge);
    for (const l of contenu.lignes) magasin.#lignes.set(cleDeLigne(l.collection, l.id), l);
    for (const l of contenu.envois) magasin.#envois.set(cleDeLigne(l.collection, l.id), l);
    for (const [cle, valeur] of etat) magasin.#etat.set(cle, valeur);
    return magasin;
  }

  /** Augmente à chaque changement : l'écran se redessine quand elle change. */
  get version(): number {
    return this.#version;
  }

  /** Augmente à chaque saisie faite sur cet appareil (pas aux lignes venues du serveur). */
  get saisies(): number {
    return this.#saisies;
  }

  ligne(collection: string, id: string): Ligne | undefined {
    return this.#lignes.get(cleDeLigne(collection, id));
  }

  /** La valeur d'une ligne ; `undefined` si elle n'a jamais été écrite ou si elle est effacée. */
  valeur(collection: string, id: string): Json | undefined {
    const l = this.ligne(collection, id);
    return l && !l.efface ? l.valeur : undefined;
  }

  /** Toutes les lignes de l'appareil, effacements compris. */
  toutesLesLignes(): Ligne[] {
    return [...this.#lignes.values()];
  }

  /** Les lignes non effacées d'une collection. */
  lignes(collection: string): Ligne[] {
    return [...this.#lignes.values()].filter((l) => l.collection === collection && !l.efface);
  }

  etat(cle: string): Json | undefined {
    return this.#etat.get(cle);
  }

  /** Les saisies que le serveur n'a pas encore reçues. */
  envoisEnAttente(): Ligne[] {
    return [...this.#envois.values()];
  }

  /** Enregistre une saisie faite sur cet appareil. */
  modifier(collection: string, id: string, valeur: Json): Promise<void> {
    return this.#saisir(collection, id, valeur, false);
  }

  /** Efface une ligne ; l'effacement part vers le serveur comme une saisie. */
  effacer(collection: string, id: string): Promise<void> {
    return this.#saisir(collection, id, null, true);
  }

  /**
   * Remplace toutes les données par celles d'une sauvegarde : chaque ligne
   * donnée devient une saisie de cet appareil, et chaque ligne en place qui
   * n'y est pas est effacée. Tout est vérifié avant, puis écrit d'un coup
   * (tout ou rien), et part au serveur comme toute saisie : l'autre appareil
   * suit. Rend le nombre de saisies faites.
   */
  async remplacerTout(lignes: readonly Pick<Ligne, 'collection' | 'id' | 'valeur'>[]): Promise<number> {
    const maintenant = this.#horloge();
    const nouvelles = new Map<string, Ligne>();
    const preparer = (collection: string, id: string, valeur: Json, efface: boolean) => {
      const ligne = this.#nouvelleSaisie(collection, id, valeur, efface, maintenant);
      if (!lireLigne(ligne, maintenant)) throw new Error(`Donnée refusée : ${collection} ${id}`);
      nouvelles.set(cleDeLigne(collection, id), ligne);
    };
    for (const { collection, id, valeur } of lignes) preparer(collection, id, valeur, false);
    for (const [cle, ligne] of this.#lignes) {
      if (!ligne.efface && !nouvelles.has(cle)) preparer(ligne.collection, ligne.id, null, true);
    }
    for (const [cle, ligne] of nouvelles) {
      this.#lignes.set(cle, ligne);
      this.#envois.set(cle, ligne);
    }
    this.#saisies += 1;
    this.#signaler();
    const lot = [...nouvelles.values()];
    await this.#garder({ lignes: lot, envois: lot });
    return lot.length;
  }

  async ecrireEtat(cle: string, valeur: Json): Promise<void> {
    this.#etat.set(cle, valeur);
    this.#signaler();
    await this.#garder({ etat: { [cle]: valeur } });
  }

  /**
   * Applique des lignes venues du serveur : chacune remplace la copie de
   * l'appareil si elle est plus récente, et retire alors de l'attente la
   * saisie qu'elle remplace. `etat` est écrit dans la même transaction (le
   * curseur de réception, pour ne jamais sauter de ligne). Rend les saisies
   * de cet appareil remplacées par un autre, pour le dire à l'écran (pas
   * celles que l'appli écrit seule, D-021).
   */
  async appliquerDuServeur(lignes: readonly Ligne[], etat: Readonly<Record<string, Json>> = {}): Promise<Remplacement[]> {
    const gardees: Ligne[] = [];
    const retirees: Pick<Ligne, 'collection' | 'id'>[] = [];
    const remplacements: Remplacement[] = [];
    for (const ligne of lignes) {
      const cle = cleDeLigne(ligne.collection, ligne.id);
      const avant = this.#lignes.get(cle);
      if (avant && !estPlusRecente(ligne, avant)) continue;
      this.#lignes.set(cle, ligne);
      gardees.push(ligne);
      const envoi = this.#envois.get(cle);
      if (envoi && !estPlusRecente(envoi, ligne)) {
        this.#envois.delete(cle);
        retirees.push({ collection: ligne.collection, id: ligne.id });
      }
      const changee = !avant || avant.efface !== ligne.efface || JSON.stringify(avant.valeur) !== JSON.stringify(ligne.valeur);
      const annoncee = !COLLECTIONS_AUTOMATIQUES.has(ligne.collection);
      if (avant && changee && annoncee && avant.appareil === this.appareil.id && ligne.appareil !== this.appareil.id) remplacements.push({ avant, apres: ligne });
    }
    for (const [cle, valeur] of Object.entries(etat)) this.#etat.set(cle, valeur);
    this.#signaler();
    await this.#garder({ lignes: gardees, envoisRetires: retirees, etat });
    return remplacements;
  }

  /** Le serveur a reçu ces saisies : elles quittent l'attente, sauf si une plus récente les a remplacées entre-temps. */
  async confirmerEnvois(lignes: readonly Ligne[]): Promise<void> {
    const retirees: Pick<Ligne, 'collection' | 'id'>[] = [];
    for (const ligne of lignes) {
      const cle = cleDeLigne(ligne.collection, ligne.id);
      const envoi = this.#envois.get(cle);
      if (envoi && envoi.modifieLe === ligne.modifieLe && envoi.appareil === ligne.appareil) {
        this.#envois.delete(cle);
        retirees.push({ collection: ligne.collection, id: ligne.id });
      }
    }
    if (retirees.length === 0) return;
    this.#signaler();
    await this.#garder({ envoisRetires: retirees });
  }

  /** Le serveur a perdu ses données (base recréée) : toutes les lignes de l'appareil repartent. */
  async remettreToutEnAttente(etat: Readonly<Record<string, Json>> = {}): Promise<void> {
    const lignes = [...this.#lignes.values()];
    for (const ligne of lignes) this.#envois.set(cleDeLigne(ligne.collection, ligne.id), ligne);
    for (const [cle, valeur] of Object.entries(etat)) this.#etat.set(cle, valeur);
    this.#signaler();
    await this.#garder({ envois: lignes, etat });
  }

  /** Être prévenu de chaque changement ; rend la fonction qui arrête de prévenir. */
  ecouter(abonne: () => void): () => void {
    this.#abonnes.add(abonne);
    return () => this.#abonnes.delete(abonne);
  }

  /**
   * Une saisie de cet appareil. Elle est toujours plus récente que la
   * précédente de la même ligne, même si deux saisies tombent à la même
   * milliseconde ou si l'horloge recule.
   */
  #nouvelleSaisie(collection: string, id: string, valeur: Json, efface: boolean, maintenant: number): Ligne {
    const precedente = this.ligne(collection, id);
    const modifieLe = precedente ? Math.max(maintenant, precedente.modifieLe + 1) : maintenant;
    return { collection, id, valeur, efface, modifieLe, appareil: this.appareil.id, appareilNom: this.appareil.nom };
  }

  async #saisir(collection: string, id: string, valeur: Json, efface: boolean): Promise<void> {
    const maintenant = this.#horloge();
    const ligne = this.#nouvelleSaisie(collection, id, valeur, efface, maintenant);
    if (!lireLigne(ligne, maintenant)) throw new Error(`Saisie refusée : ${collection} ${id}`);
    const cle = cleDeLigne(collection, id);
    this.#lignes.set(cle, ligne);
    this.#envois.set(cle, ligne);
    this.#saisies += 1;
    this.#signaler();
    await this.#garder({ lignes: [ligne], envois: [ligne] });
  }

  async #garder(lot: Lot): Promise<void> {
    try {
      await this.#persistance.ecrire(lot);
    } catch {
      this.erreur = 'Votre dernière saisie n’a pas pu être gardée dans cet appareil. Rechargez la page avant de continuer.';
      this.#signaler();
    }
  }

  #signaler(): void {
    this.#version += 1;
    for (const abonne of this.#abonnes) abonne();
  }
}
