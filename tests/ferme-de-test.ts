/**
 * Une ferme de test : le vrai registre du serveur sur une base SQLite en
 * mémoire (`node:sqlite`, le même moteur que la base d'un Durable Object chez
 * Cloudflare), et le vrai serveur branché dessus.
 */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { creerServeur, type EspaceDeFermes, type Env, type FermeDistante } from '../serveur/api.ts';
import { Registre, type Sql } from '../serveur/registre.ts';

export function baseEnMemoire(): { sql: Sql; enTransaction: <T>(travail: () => T) => T } {
  const base = new DatabaseSync(':memory:');
  return {
    // Comme chez Cloudflare, la requête s'exécute tout de suite ; ses rangs se lisent ensuite.
    sql: {
      exec: (requete, ...parametres) => {
        const rangs = base.prepare(requete).all(...(parametres as SQLInputValue[])) as Record<string, unknown>[];
        return { toArray: () => rangs };
      },
    },
    enTransaction: (travail) => {
      base.exec('BEGIN');
      try {
        const resultat = travail();
        base.exec('COMMIT');
        return resultat;
      } catch (e) {
        base.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

export function nouveauRegistre(horloge?: () => number, identifiant?: string): Registre {
  const { sql, enTransaction } = baseEnMemoire();
  const registre = new Registre(sql, enTransaction, horloge);
  registre.preparer(identifiant ? () => identifiant : undefined);
  return registre;
}

/** Un espace de fermes comme `env.FERME`, une base en mémoire par nom ; `recreer` simule une base perdue. */
export function espaceDeFermes(horloge?: () => number): EspaceDeFermes & { noms: () => string[]; recreer: (nom: string) => void } {
  const fermes = new Map<string, Registre>();
  const registre = (nom: string): Registre => {
    const existant = fermes.get(nom);
    if (existant) return existant;
    const nouveau = nouveauRegistre(horloge);
    fermes.set(nom, nouveau);
    return nouveau;
  };
  return {
    idFromName: (nom) => nom,
    get: (id): FermeDistante => ({
      envoyer: async (lignes) => registre(String(id)).envoyer(lignes),
      recevoir: async (depuis, limite) => registre(String(id)).recevoir(depuis, limite),
    }),
    noms: () => [...fermes.keys()],
    recreer: (nom) => void fermes.set(nom, nouveauRegistre(horloge)),
  };
}

export const ADRESSE = 'https://appli.ferme.test';

/** Le serveur complet, comme en ligne derrière la connexion par code, avec sa base. */
export function serveurDeTest(options: { horloge?: () => number; env?: Env } = {}) {
  const fermes = espaceDeFermes(options.horloge);
  const env: Env = options.env ?? { FERME: fermes };
  const serveur = creerServeur({ horloge: options.horloge });
  /** Comme `fetch`, mais vers ce serveur, sans réseau. */
  const recuperer = ((entree: RequestInfo | URL, init?: RequestInit) =>
    serveur.repondre(new Request(new URL(String(entree), ADRESSE), init), env, { access: { aud: 'essai' } })) as typeof fetch;
  return { fermes, env, serveur, recuperer };
}
