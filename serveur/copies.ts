/**
 * La sauvegarde automatique (cahier des charges, § 4.9 ; maquette version 17,
 * réglages, « Sauvegarde automatique » ; D-040) : une copie de toutes les
 * données de la ferme, faite au premier échange d'un appareil une semaine au
 * moins après la précédente, ou à la demande (« Sauvegarder maintenant ») ;
 * les 8 dernières sont gardées. L'appareil remet une copie en place comme un
 * fichier importé (D-016) : il en lit toutes les données, puis remplace tout.
 *
 * Les copies sont dans la base de la ferme, à côté des lignes du registre
 * mais hors d'elles : rien à créer sur Cloudflare (choix du 3 décembre 2026,
 * modifiable par le porteur). Elles protègent d'une erreur (un import de
 * trop, des saisies effacées), pas de la perte de la base elle-même : le
 * fichier exporté, gardé ailleurs, s'en charge.
 *
 * Le forfait gratuit compte les lignes écrites (100 000 par jour) et donne
 * peu de temps de calcul par appel : une copie n'écrit que ce qui a changé
 * depuis la précédente. Chaque version d'une donnée est gardée une seule
 * fois, avec la première copie qui la contient et la première qui ne la
 * contient plus. Les versions se lisent dans la table `lignes` du registre
 * (registre.ts), par la base elle-même, sans passer par le code.
 */
import { LIGNES_PAR_ECHANGE } from '../src/donnees/lignes.ts';
import { COPIES_GARDEES } from '../src/metier/copies.ts';
import { MILLISECONDES_PAR_HEURE, MILLISECONDES_PAR_JOUR } from '../src/metier/temps.ts';
import { paquetPermis, sansNumero, versLigne, type ResultatReception, type Sql } from './registre.ts';

const MIGRATIONS = [
  // Une copie : son numéro (1, 2, 3…, jamais repris), son heure, son nombre de données, et le numéro de la dernière ligne arrivée au registre quand elle a été faite.
  `CREATE TABLE IF NOT EXISTS copies (
     numero INTEGER PRIMARY KEY,
     faite_le INTEGER NOT NULL,
     lignes INTEGER NOT NULL,
     curseur INTEGER NOT NULL
   )`,
  // Une version d'une donnée, dans les copies `premiere` à `fin - 1` (`fin` vide : jusqu'à la dernière copie) ; son numéro est celui de son arrivée au registre, jamais repris.
  `CREATE TABLE IF NOT EXISTS versions_copiees (
     numero INTEGER PRIMARY KEY,
     collection TEXT NOT NULL,
     id TEXT NOT NULL,
     valeur TEXT NOT NULL,
     modifie_le INTEGER NOT NULL,
     appareil TEXT NOT NULL,
     appareil_nom TEXT NOT NULL,
     premiere INTEGER NOT NULL,
     fin INTEGER
   )`,
  'CREATE INDEX IF NOT EXISTS versions_de_la_derniere_copie ON versions_copiees (collection, id) WHERE fin IS NULL',
];

/** Une copie par semaine (contrat, § 4.9), sauf à la demande. */
const INTERVALLE_DES_COPIES_MS = 7 * MILLISECONDES_PAR_JOUR;
/** Après une copie ratée, la suivante n'est pas tentée avant une heure : les échanges n'en sont jamais ralentis. */
const NOUVELLE_TENTATIVE_MS = MILLISECONDES_PAR_HEURE;

export type Copie = { numero: number; faiteLe: number; lignes: number };

/**
 * Une copie demandée : la copie faite, ou la dernière si rien n'a changé
 * depuis (`nouvelle` faux) ; `copie` vide tant que la ferme n'a aucune
 * donnée, rien à copier.
 */
export type CopieFaite = { copie: Copie | null; nouvelle: boolean };

/** Un paquet des données d'une copie, comme une réception du registre. */
export type LignesDeLaCopie = Omit<ResultatReception, 'base'>;

type CopieGardee = Copie & { curseur: number };

function versCopie(rang: Record<string, unknown>): CopieGardee {
  return { numero: Number(rang.numero), faiteLe: Number(rang.faite_le), lignes: Number(rang.lignes), curseur: Number(rang.curseur) };
}

function sansCurseur({ numero, faiteLe, lignes }: CopieGardee): Copie {
  return { numero, faiteLe, lignes };
}

export class Copies {
  readonly #sql: Sql;
  readonly #enTransaction: <T>(travail: () => T) => T;
  /** L'heure de la dernière copie automatique ratée, tant que la suivante n'a pas réussi. */
  #rateeLe: number | null = null;

  /** `sql` : la base du registre (registre.ts), dont la table `lignes` est copiée. */
  constructor(sql: Sql, enTransaction: <T>(travail: () => T) => T) {
    this.#sql = sql;
    this.#enTransaction = enTransaction;
  }

  /** Crée les tables si besoin. */
  preparer(): void {
    this.#enTransaction(() => {
      for (const migration of MIGRATIONS) this.#sql.exec(migration);
    });
  }

  /** Les copies gardées, de la plus récente à la plus ancienne. */
  liste(): Copie[] {
    return this.#sql
      .exec('SELECT numero, faite_le, lignes, curseur FROM copies ORDER BY numero DESC')
      .toArray()
      .map((rang) => sansCurseur(versCopie(rang)));
  }

  #derniere(): CopieGardee | null {
    const [rang] = this.#sql.exec('SELECT numero, faite_le, lignes, curseur FROM copies ORDER BY numero DESC LIMIT 1').toArray();
    return rang ? versCopie(rang) : null;
  }

  /**
   * La copie de la semaine, au premier échange d'un appareil : faite si la
   * dernière a une semaine au moins, ou s'il n'y en a pas. Ne lève jamais :
   * une copie ratée n'empêche pas l'échange, elle est retentée une heure
   * plus tard.
   */
  copierSiBesoin(maintenant: number): void {
    if (this.#rateeLe !== null && maintenant - this.#rateeLe < NOUVELLE_TENTATIVE_MS) return;
    try {
      const derniere = this.#derniere();
      if (derniere && maintenant - derniere.faiteLe < INTERVALLE_DES_COPIES_MS) return;
      this.copier(maintenant);
      this.#rateeLe = null;
    } catch {
      this.#rateeLe = maintenant;
    }
  }

  /**
   * Une copie de toutes les données en place, sauf si aucune n'a changé
   * depuis la dernière copie (celle-ci les garde déjà), ou si la ferme n'en a
   * encore aucune : rien n'est alors écrit. Au-delà des 8 dernières, la plus
   * ancienne part, avec les versions qu'aucune copie gardée ne contient plus.
   */
  copier(maintenant: number): CopieFaite {
    return this.#enTransaction(() => {
      const derniere = this.#derniere();
      const [rang] = this.#sql.exec('SELECT COALESCE(MAX(numero), 0) AS curseur FROM lignes').toArray();
      const curseur = Number(rang?.curseur ?? 0);
      if (derniere && derniere.curseur === curseur) return { copie: sansCurseur(derniere), nouvelle: false };
      if (curseur === 0) return { copie: null, nouvelle: false };
      const numero = (derniere?.numero ?? 0) + 1;
      const depuis = derniere?.curseur ?? 0;
      // Les données changées ou effacées depuis la copie précédente : leur version d'avant s'arrête à celle-ci.
      this.#sql.exec(
        'UPDATE versions_copiees SET fin = ? WHERE fin IS NULL AND (collection, id) IN (SELECT collection, id FROM lignes WHERE numero > ?)',
        numero,
        depuis,
      );
      // Leur version d'aujourd'hui, sauf pour les données effacées.
      this.#sql.exec(
        `INSERT INTO versions_copiees (numero, collection, id, valeur, modifie_le, appareil, appareil_nom, premiere)
         SELECT numero, collection, id, valeur, modifie_le, appareil, appareil_nom, ? FROM lignes WHERE numero > ? AND efface = 0`,
        numero,
        depuis,
      );
      const [compte] = this.#sql.exec('SELECT COUNT(*) AS lignes FROM versions_copiees WHERE fin IS NULL').toArray();
      const copie: Copie = { numero, faiteLe: maintenant, lignes: Number(compte?.lignes ?? 0) };
      this.#sql.exec('INSERT INTO copies (numero, faite_le, lignes, curseur) VALUES (?, ?, ?, ?)', numero, maintenant, copie.lignes, curseur);
      const plusAncienne = numero - COPIES_GARDEES + 1;
      this.#sql.exec('DELETE FROM copies WHERE numero < ?', plusAncienne);
      this.#sql.exec('DELETE FROM versions_copiees WHERE fin IS NOT NULL AND fin <= ?', plusAncienne);
      return { copie, nouvelle: true };
    });
  }

  /** Les données d'une copie, par paquets, dans leur ordre d'arrivée au registre ; `null` si elle n'est pas (ou plus) gardée. */
  lignesDeLaCopie(numero: number, depuis: number, limite: number = LIGNES_PAR_ECHANGE): LignesDeLaCopie | null {
    if (this.#sql.exec('SELECT numero FROM copies WHERE numero = ?', numero).toArray().length === 0) return null;
    const { apres, taille } = paquetPermis(depuis, limite);
    const rangs = this.#sql
      .exec(
        `SELECT numero, collection, id, valeur, 0 AS efface, modifie_le, appareil, appareil_nom FROM versions_copiees
         WHERE numero > ? AND premiere <= ? AND (fin IS NULL OR fin > ?) ORDER BY numero LIMIT ?`,
        apres,
        numero,
        numero,
        taille + 1,
      )
      .toArray();
    const lignes = rangs.slice(0, taille).map(versLigne);
    return { lignes: lignes.map(sansNumero), curseur: lignes.at(-1)?.numero ?? apres, suite: rangs.length > taille };
  }
}
