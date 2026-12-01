/**
 * La copie des données dans l'appareil (cahier des charges, § 7) : toutes les
 * lignes sont lues une fois au démarrage, gardées en mémoire pour que l'écran
 * réponde sans attendre (§ 7 quinquies), et chaque saisie est écrite aussitôt
 * dans la mémoire durable de l'appareil (IndexedDB dans le navigateur).
 *
 * Chaque saisie est aussi mise « en attente d'envoi » : elle y reste jusqu'à
 * ce que le serveur l'ait reçue, même sans réseau ou connexion expirée
 * (§ 7, règle a : une saisie n'est jamais perdue).
 */
import { cleDeLigne, lireLigne, type Json, type Ligne, type NomAppareil } from './lignes.ts';

export type Contenu = { lignes: Ligne[]; envois: Ligne[]; etat: [string, Json][] };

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

  ligne(collection: string, id: string): Ligne | undefined {
    return this.#lignes.get(cleDeLigne(collection, id));
  }

  /** La valeur d'une ligne ; `undefined` si elle n'a jamais été écrite ou si elle est effacée. */
  valeur(collection: string, id: string): Json | undefined {
    const l = this.ligne(collection, id);
    return l && !l.efface ? l.valeur : undefined;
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

  async ecrireEtat(cle: string, valeur: Json): Promise<void> {
    this.#etat.set(cle, valeur);
    this.#signaler();
    await this.#garder({ etat: { [cle]: valeur } });
  }

  /** Être prévenu de chaque changement ; rend la fonction qui arrête de prévenir. */
  ecouter(abonne: () => void): () => void {
    this.#abonnes.add(abonne);
    return () => this.#abonnes.delete(abonne);
  }

  async #saisir(collection: string, id: string, valeur: Json, efface: boolean): Promise<void> {
    const maintenant = this.#horloge();
    const precedente = this.ligne(collection, id);
    // Une saisie est toujours plus récente que la précédente sur ce même appareil,
    // même si deux saisies tombent à la même milliseconde ou si l'horloge recule.
    const modifieLe = precedente ? Math.max(maintenant, precedente.modifieLe + 1) : maintenant;
    const ligne: Ligne = { collection, id, valeur, efface, modifieLe, appareil: this.appareil.id, appareilNom: this.appareil.nom };
    if (!lireLigne(ligne, maintenant)) throw new Error(`Saisie refusée : ${collection} ${id}`);
    const cle = cleDeLigne(collection, id);
    this.#lignes.set(cle, ligne);
    this.#envois.set(cle, ligne);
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
