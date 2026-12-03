/**
 * Le registre du serveur (cahier des charges, § 7) : la copie de référence
 * de toutes les lignes, dans une petite base SQLite, et leur ordre d'arrivée,
 * qui sert de curseur aux appareils pour ne recevoir que les nouveautés.
 *
 * Règle b du § 7 : en cas de double modification, la plus récente gagne,
 * ligne par ligne (`estPlusRecente`, la même fonction que dans l'appli). Une
 * ligne refusée parce que plus ancienne renvoie la ligne gagnante, pour que
 * l'appareil la prenne et le dise.
 *
 * Ce fichier ne dépend que d'une interface SQL minimale : la base d'un
 * Durable Object chez Cloudflare (`ferme.ts`), ou `node:sqlite` dans les
 * tests.
 */
import { estPlusRecente, LIGNES_PAR_ECHANGE, lireLigne, type Json, type Ligne, type LigneLue, type NomAppareil } from '../src/donnees/lignes.ts';

type ValeurSql = string | number | null;

/** Ce que le registre attend d'une base SQLite : `ctx.storage.sql` d'un Durable Object. */
export interface Sql {
  exec(requete: string, ...parametres: ValeurSql[]): { toArray(): Record<string, unknown>[] };
}

/** Une ligne telle que le registre la garde : avec son numéro d'arrivée. */
type LigneNumerotee = Ligne & { numero: number };

export type ResultatEnvoi = {
  /** Lignes refusées parce qu'une version plus récente est déjà là : la version gagnante. */
  refus: Ligne[];
  /** Lignes mal formées ou de collection inconnue, laissées de côté. */
  invalides: { collection: string; id: string }[];
};

export type ResultatReception = {
  /** Identifiant de cette base : s'il change, l'appareil renvoie tout ce qu'il a. */
  base: string;
  lignes: Ligne[];
  /** Numéro de la dernière ligne rendue, à redonner la fois suivante. */
  curseur: number;
  /** Vrai s'il reste des lignes après celles-ci. */
  suite: boolean;
};

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS lignes (
     collection TEXT NOT NULL,
     id TEXT NOT NULL,
     valeur TEXT NOT NULL,
     efface INTEGER NOT NULL,
     modifie_le INTEGER NOT NULL,
     appareil TEXT NOT NULL,
     appareil_nom TEXT NOT NULL,
     numero INTEGER NOT NULL,
     PRIMARY KEY (collection, id)
   )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS lignes_par_numero ON lignes (numero)',
  'CREATE TABLE IF NOT EXISTS reperes (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)',
];

const COLONNES = 'collection, id, valeur, efface, modifie_le, appareil, appareil_nom, numero';

/** Un rang de la base, avec ses colonnes `COLONNES`, en ligne numérotée ; aussi pour les copies de la sauvegarde automatique (copies.ts). */
export function versLigne(rang: Record<string, unknown>): LigneNumerotee {
  return {
    collection: String(rang.collection),
    id: String(rang.id),
    valeur: JSON.parse(String(rang.valeur)) as Json,
    efface: Number(rang.efface) === 1,
    modifieLe: Number(rang.modifie_le),
    appareil: String(rang.appareil),
    appareilNom: String(rang.appareil_nom) as NomAppareil,
    numero: Number(rang.numero),
  };
}

export function sansNumero(ligne: LigneNumerotee): Ligne {
  const { collection, id, valeur, efface, modifieLe, appareil, appareilNom } = ligne;
  return { collection, id, valeur, efface, modifieLe, appareil, appareilNom };
}

/** Un paquet demandé, ramené à ce qui est permis : au plus LIGNES_PAR_ECHANGE lignes, après un numéro positif. */
export function paquetPermis(depuis: number, limite: number): { apres: number; taille: number } {
  return {
    apres: Number.isSafeInteger(depuis) ? Math.max(0, depuis) : 0,
    taille: Number.isSafeInteger(limite) ? Math.max(1, Math.min(LIGNES_PAR_ECHANGE, limite)) : LIGNES_PAR_ECHANGE,
  };
}

export class Registre {
  readonly #sql: Sql;
  readonly #enTransaction: <T>(travail: () => T) => T;
  readonly #horloge: () => number;

  /**
   * `enTransaction` exécute un travail d'un seul tenant (tout ou rien) :
   * `ctx.storage.transactionSync` dans un Durable Object.
   */
  constructor(sql: Sql, enTransaction: <T>(travail: () => T) => T, horloge: () => number = () => Date.now()) {
    this.#sql = sql;
    this.#enTransaction = enTransaction;
    this.#horloge = horloge;
  }

  /** Crée les tables si besoin, et l'identifiant de la base à sa création. */
  preparer(nouvelIdentifiant: () => string = () => crypto.randomUUID()): void {
    this.#enTransaction(() => {
      for (const migration of MIGRATIONS) this.#sql.exec(migration);
      this.#sql.exec('INSERT OR IGNORE INTO reperes (cle, valeur) VALUES (?, ?)', 'base', nouvelIdentifiant());
    });
  }

  /** L'identifiant de cette base, tiré au hasard à sa création. */
  base(): string {
    const [rang] = this.#sql.exec('SELECT valeur FROM reperes WHERE cle = ?', 'base').toArray();
    if (!rang) throw new Error('Base non préparée');
    return String(rang.valeur);
  }

  /** La valeur d'une ligne, comme l'appareil la lit ; `undefined` si elle n'existe pas ou est effacée. */
  valeur(collection: string, id: string): unknown {
    const [rang] = this.#sql.exec('SELECT valeur, efface FROM lignes WHERE collection = ? AND id = ?', collection, id).toArray();
    return rang && Number(rang.efface) !== 1 ? (JSON.parse(String(rang.valeur)) as unknown) : undefined;
  }

  /** Les lignes non effacées d'une collection, comme l'appareil les lit (src/donnees/lignes.ts) : pour la liste du soir du rappel (D-039). */
  lignes(collection: string): LigneLue[] {
    return this.#sql
      .exec('SELECT id, valeur, appareil FROM lignes WHERE collection = ? AND efface <> 1', collection)
      .toArray()
      .map((rang) => ({ id: String(rang.id), valeur: JSON.parse(String(rang.valeur)) as Json, appareil: String(rang.appareil) }));
  }

  /** Reçoit les saisies d'un appareil : chacune est gardée si elle est la plus récente de sa ligne. */
  envoyer(lignes: readonly unknown[]): ResultatEnvoi {
    const maintenant = this.#horloge();
    const resultat: ResultatEnvoi = { refus: [], invalides: [] };
    this.#enTransaction(() => {
      for (const brute of lignes) {
        const ligne = lireLigne(brute, maintenant);
        if (!ligne) {
          const { collection, id } = (brute ?? {}) as { collection?: unknown; id?: unknown };
          resultat.invalides.push({ collection: String(collection).slice(0, 100), id: String(id).slice(0, 100) });
          continue;
        }
        const [rang] = this.#sql.exec(`SELECT ${COLONNES} FROM lignes WHERE collection = ? AND id = ?`, ligne.collection, ligne.id).toArray();
        const actuelle = rang ? versLigne(rang) : undefined;
        if (actuelle && !estPlusRecente(ligne, actuelle)) {
          // La même version renvoyée (un envoi répété) est déjà là : rien à faire.
          const memeVersion = actuelle.modifieLe === ligne.modifieLe && actuelle.appareil === ligne.appareil;
          if (!memeVersion) resultat.refus.push(sansNumero(actuelle));
          continue;
        }
        this.#sql.exec(
          `INSERT INTO lignes (${COLONNES})
           VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(numero), 0) + 1 FROM lignes))
           ON CONFLICT (collection, id) DO UPDATE SET
             valeur = excluded.valeur, efface = excluded.efface, modifie_le = excluded.modifie_le,
             appareil = excluded.appareil, appareil_nom = excluded.appareil_nom, numero = excluded.numero`,
          ligne.collection,
          ligne.id,
          JSON.stringify(ligne.valeur),
          ligne.efface ? 1 : 0,
          ligne.modifieLe,
          ligne.appareil,
          ligne.appareilNom,
        );
      }
    });
    return resultat;
  }

  /** Les lignes arrivées après `depuis`, dans leur ordre d'arrivée, par paquets. */
  recevoir(depuis: number, limite: number = LIGNES_PAR_ECHANGE): ResultatReception {
    const { apres, taille } = paquetPermis(depuis, limite);
    const rangs = this.#sql.exec(`SELECT ${COLONNES} FROM lignes WHERE numero > ? ORDER BY numero LIMIT ?`, apres, taille + 1).toArray();
    const lignes = rangs.slice(0, taille).map(versLigne);
    return {
      base: this.base(),
      lignes: lignes.map(sansNumero),
      curseur: lignes.at(-1)?.numero ?? apres,
      suite: rangs.length > taille,
    };
  }
}
