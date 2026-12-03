/**
 * La lecture de la météo (cahier des charges, § 4.1) : l'appareil demande
 * lui-même à Open-Meteo, en arrière-plan, sans passer par le serveur de
 * l'appli ; l'écran ne l'attend jamais (§ 7 quinquies). La dernière lecture
 * est gardée dans l'appareil : sans réseau, elle reste visible avec son
 * heure. Rien n'est demandé tant qu'aucune commune n'est choisie. Chaque
 * lecture garde aussi la pluie prévue pour demain (§ 4.8).
 */
import type { Magasin } from './magasin.ts';
import {
  adresseDesCommunes,
  adresseDesPrevisions,
  lireLaLectureGardee,
  lireLesCommunes,
  lireLesPrevisions,
  memePosition,
  type JourMeteo,
  type LectureMeteo,
  type Lieu,
} from '../metier/meteo.ts';
import { COLLECTION_PREVISIONS, estPluiePrevueValide, previsionAGarder } from '../metier/pluie.ts';
import { CLE_COMMUNE, valeurDuReglage } from '../metier/reglages.ts';
import { MILLISECONDES_PAR_MINUTE, MILLISECONDES_PAR_SECONDE } from '../metier/temps.ts';

export type EtatMeteo = 'sans-commune' | 'jamais' | 'en-cours' | 'a-jour' | 'hors-reseau' | 'erreur';

/** La dernière lecture, gardée dans l'appareil (pas envoyée au serveur : chaque appareil lit la sienne). */
const LECTURE = 'meteo.lecture';
/** Une lecture plus récente n'est pas refaite à l'ouverture ; « Actualiser » la refait toujours. */
const FRAICHEUR_MS = 15 * MILLISECONDES_PAR_MINUTE;
/** Au-delà, la demande est abandonnée, comme sans réseau. */
const DELAI_MAX_MS = 20 * MILLISECONDES_PAR_SECONDE;
/** Open-Meteo refuse une demande qui nomme un chiffre qu'il ne connaît pas. */
const DEMANDE_REFUSEE = 400;

/** `fetch`, ou son remplaçant dans les essais. */
export type Telecharger = (adresse: string, options: RequestInit) => Promise<Response>;

type Reponse = { statut: number; corps: unknown } | 'hors-reseau';

/** Une demande à Open-Meteo, sans cookie ni cache ; `'hors-reseau'` si elle n'aboutit pas. */
async function demander(telecharger: Telecharger, adresse: string): Promise<Reponse> {
  let reponse: Response;
  try {
    reponse = await telecharger(adresse, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(DELAI_MAX_MS) });
  } catch {
    return 'hors-reseau';
  }
  try {
    return { statut: reponse.status, corps: reponse.ok ? await reponse.json() : null };
  } catch (e) {
    // Une réponse illisible n'est pas celle demandée ; une réponse coupée en route, c'est comme sans réseau.
    return e instanceof SyntaxError ? { statut: reponse.status, corps: null } : 'hors-reseau';
  }
}

/**
 * Lit la prévision d'une commune chez Open-Meteo : les jours lus,
 * `'hors-reseau'` si la demande n'aboutit pas, `null` si la réponse n'est pas
 * celle demandée. Sans les chiffres facultatifs, si Open-Meteo les refuse, le
 * reste arrive quand même (src/metier/meteo.ts). Le serveur lit la même
 * prévision, de la même façon, pour les notifications (serveur/veille.ts,
 * D-035).
 */
export async function lireLaPrevision(telecharger: Telecharger, lieu: Lieu): Promise<JourMeteo[] | 'hors-reseau' | null> {
  let reponse = await demander(telecharger, adresseDesPrevisions(lieu));
  if (reponse !== 'hors-reseau' && reponse.statut === DEMANDE_REFUSEE) reponse = await demander(telecharger, adresseDesPrevisions(lieu, false));
  if (reponse === 'hors-reseau') return 'hors-reseau';
  return lireLesPrevisions(reponse.corps);
}

export type Recherche = { communes: Lieu[] } | { echec: 'hors-reseau' | 'erreur' };

/** Cherche une commune française par son nom (réglages, § 6). */
export async function chercherCommunes(nom: string, telecharger: Telecharger = (a, o) => fetch(a, o)): Promise<Recherche> {
  const reponse = await demander(telecharger, adresseDesCommunes(nom));
  if (reponse === 'hors-reseau') return { echec: 'hors-reseau' };
  const communes = lireLesCommunes(reponse.corps);
  return communes ? { communes } : { echec: 'erreur' };
}

export class LecteurMeteo {
  readonly #magasin: Magasin;
  readonly #telecharger: Telecharger;
  readonly #horloge: () => number;
  readonly #abonnes = new Set<() => void>();
  #etat: Exclude<EtatMeteo, 'sans-commune'> = 'jamais';
  #version = 0;
  #enCours: Promise<void> | null = null;

  constructor(magasin: Magasin, telecharger: Telecharger = (a, o) => fetch(a, o), horloge: () => number = () => Date.now()) {
    this.#magasin = magasin;
    this.#telecharger = telecharger;
    this.#horloge = horloge;
  }

  /** La commune des réglages ; `null` tant qu'aucune n'est choisie. */
  get lieu(): Lieu | null {
    const valeur = valeurDuReglage(CLE_COMMUNE, (cle) => this.#magasin.valeur('reglages', cle));
    return typeof valeur === 'object' ? valeur : null;
  }

  /** La dernière lecture gardée, si elle est celle de la commune des réglages. */
  get lecture(): LectureMeteo | null {
    const lieu = this.lieu;
    const lecture = lireLaLectureGardee(this.#magasin.etat(LECTURE));
    return lieu && lecture && memePosition(lieu, lecture) ? lecture : null;
  }

  get etat(): EtatMeteo {
    return this.lieu === null ? 'sans-commune' : this.#etat;
  }

  /** Augmente à chaque changement d'état : l'écran se redessine quand elle change. */
  get version(): number {
    return this.#version;
  }

  /** Être prévenu de chaque changement d'état ; rend la fonction qui arrête de prévenir. */
  ecouter(abonne: () => void): () => void {
    this.#abonnes.add(abonne);
    return () => this.#abonnes.delete(abonne);
  }

  /**
   * Lit la météo de la commune des réglages, sauf si sa dernière lecture est
   * toute fraîche ; `forcer` la relit toujours. Une seule lecture à la fois :
   * si la commune change pendant une lecture, la nouvelle est lue juste après.
   */
  lire(forcer = false): Promise<void> {
    if (this.#enCours) return this.#enCours;
    const lecture = this.lecture;
    if (!forcer && lecture && this.#horloge() - lecture.luLe < FRAICHEUR_MS) {
      this.#changer('a-jour');
      return Promise.resolve();
    }
    // `finally` passe toujours après coup : même une lecture finie d'emblée (sans commune) libère la place.
    const travail = this.#lireLaCommune().finally(() => {
      this.#enCours = null;
    });
    this.#enCours = travail;
    return travail;
  }

  /** Lit la commune des réglages ; si elle a changé pendant la lecture, lit aussitôt la nouvelle. */
  async #lireLaCommune(): Promise<void> {
    for (let lieu = this.lieu; lieu; ) {
      await this.#lire(lieu);
      const suivant = this.lieu;
      if (memePosition(suivant, lieu)) return;
      lieu = suivant;
    }
  }

  /**
   * Branche les lectures : tout de suite, au retour du réseau, au retour sur
   * l'appli et quand la commune change. Rend la fonction qui débranche.
   */
  brancher(fenetre: Window): () => void {
    let lieuVu = this.lieu;
    const arreterDEcouter = this.#magasin.ecouter(() => {
      const lieu = this.lieu;
      if (memePosition(lieu, lieuVu)) return;
      lieuVu = lieu;
      this.#signaler();
      void this.lire(true);
    });
    const enLigne = () => void this.lire();
    const auRetour = () => {
      if (fenetre.document.visibilityState === 'visible') void this.lire();
    };
    fenetre.addEventListener('online', enLigne);
    fenetre.document.addEventListener('visibilitychange', auRetour);
    void this.lire();
    return () => {
      arreterDEcouter();
      fenetre.removeEventListener('online', enLigne);
      fenetre.document.removeEventListener('visibilitychange', auRetour);
    };
  }

  async #lire(lieu: Lieu): Promise<void> {
    this.#changer('en-cours');
    const jours = await lireLaPrevision(this.#telecharger, lieu);
    if (jours === 'hors-reseau') return this.#changer('hors-reseau');
    if (!jours) return this.#changer('erreur');
    // Lue pour une commune qui n'est plus celle des réglages : elle ne vaut plus rien.
    if (!memePosition(this.lieu, lieu)) return;
    const lecture: LectureMeteo = { luLe: this.#horloge(), latitude: lieu.latitude, longitude: lieu.longitude, jours };
    await this.#magasin.ecrireEtat(LECTURE, lecture);
    await this.#garderLaPrevision(lecture);
    this.#changer('a-jour');
  }

  /**
   * La pluie prévue pour demain, gardée pour l'historique des précipitations
   * (§ 4.8, D-021) : comme une ligne de données, pour passer à l'autre
   * appareil et dans le fichier de sauvegarde. Rien n'est écrit si elle n'a
   * pas changé depuis la lecture d'avant.
   */
  async #garderLaPrevision(lecture: LectureMeteo): Promise<void> {
    const aGarder = previsionAGarder(lecture);
    if (!aGarder) return;
    const gardee = this.#magasin.valeur(COLLECTION_PREVISIONS, aGarder.jour);
    if (estPluiePrevueValide(aGarder.jour, gardee) && gardee.mm === aGarder.prevue.mm) return;
    await this.#magasin.modifier(COLLECTION_PREVISIONS, aGarder.jour, aGarder.prevue);
  }

  #changer(etat: Exclude<EtatMeteo, 'sans-commune'>): void {
    if (etat === this.#etat) return;
    this.#etat = etat;
    this.#signaler();
  }

  #signaler(): void {
    this.#version += 1;
    for (const abonne of this.#abonnes) abonne();
  }
}
