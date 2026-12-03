/**
 * Une ferme de test : le vrai registre du serveur, sa vraie veille des
 * alertes et ses vraies copies de la sauvegarde automatique sur une base
 * SQLite en mémoire (`node:sqlite`, le même moteur que la base d'un Durable
 * Object chez Cloudflare), et le vrai serveur branché dessus.
 */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { creerServeur, type EspaceDeFermes, type Env, type FermeDistante } from '../serveur/api.ts';
import { Copies } from '../serveur/copies.ts';
import { Registre, type Sql } from '../serveur/registre.ts';
import { Veille, type Reveil } from '../serveur/veille.ts';
import type { Telecharger } from '../serveur/web-push.ts';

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

/** Ce que la veille d'une ferme de test utilise : un faux réseau (Open-Meteo, services de notification), et le mode d'essai local. */
export type OptionsDeFerme = { telecharger?: Telecharger; essai?: boolean };

/** Une ferme complète : son registre, sa veille, ses copies et son réveil, sur la même base, comme dans `Ferme` (serveur/ferme.ts). */
export function nouvelleFerme(
  horloge: () => number = () => Date.now(),
  options: OptionsDeFerme = {},
): { registre: Registre; veille: Veille; copies: Copies; reveil: Reveil & { heure: number | null } } {
  const { sql, enTransaction } = baseEnMemoire();
  const registre = new Registre(sql, enTransaction, horloge);
  registre.preparer();
  const veille = new Veille(sql, registre, { telecharger: options.telecharger ?? (() => Promise.reject(new Error('Aucun réseau dans les tests'))), essai: options.essai });
  veille.preparer();
  const copies = new Copies(sql, enTransaction);
  copies.preparer();
  // Comme `ctx.storage.getAlarm` et `setAlarm` : une seule heure à la fois.
  const reveil = {
    heure: null as number | null,
    quand: async () => reveil.heure,
    poser: async (heure: number) => void (reveil.heure = heure),
  };
  return { registre, veille, copies, reveil };
}

/** Un espace de fermes comme `env.FERME`, une base en mémoire par nom ; `recreer` simule une base perdue. */
export function espaceDeFermes(
  horloge: () => number = () => Date.now(),
  options: OptionsDeFerme = {},
): EspaceDeFermes & { noms: () => string[]; recreer: (nom: string) => void } {
  const fermes = new Map<string, ReturnType<typeof nouvelleFerme>>();
  const ferme = (nom: string) => {
    const existante = fermes.get(nom);
    if (existante) return existante;
    const nouvelle = nouvelleFerme(horloge, options);
    fermes.set(nom, nouvelle);
    return nouvelle;
  };
  return {
    idFromName: (nom) => nom,
    get: (id): FermeDistante => ({
      envoyer: async (lignes) => ferme(String(id)).registre.envoyer(lignes),
      recevoir: async (depuis, limite) => {
        const { registre, copies } = ferme(String(id));
        copies.copierSiBesoin(horloge());
        return registre.recevoir(depuis, limite);
      },
      copies: async () => ferme(String(id)).copies.liste(),
      sauvegarder: async () => ferme(String(id)).copies.copier(horloge()),
      lignesDeLaCopie: async (numero, depuis, limite) => ferme(String(id)).copies.lignesDeLaCopie(numero, depuis, limite),
      veiller: (maintenant, optionsDeVeille) => ferme(String(id)).veille.veiller(maintenant, optionsDeVeille),
      cleDesNotifications: () => ferme(String(id)).veille.clePublique(),
      alertesNotifiees: async () => ferme(String(id)).veille.alertesNotifiees(),
      abonner: async (abonnement) => {
        const { veille, reveil } = ferme(String(id));
        const abonne = await veille.abonner(abonnement, horloge());
        if (abonne) await veille.armer(reveil, horloge());
        return abonne;
      },
      desabonner: async (adresse) => ferme(String(id)).veille.desabonner(adresse),
      essayerLesNotifications: (adresse) => ferme(String(id)).veille.essayer(adresse, horloge()),
      reveilPourEssai: () => ferme(String(id)).reveil.quand(),
      // Le réveil sonne tout de suite, comme `Ferme.alarm` : Cloudflare l'efface en le sonnant, la veille le repose au besoin.
      sonnerPourEssai: async (essai) => {
        const { veille, reveil } = ferme(String(id));
        reveil.heure = null;
        await veille.auReveil(reveil, horloge(), essai);
      },
    }),
    noms: () => [...fermes.keys()],
    recreer: (nom) => void fermes.set(nom, nouvelleFerme(horloge, options)),
  };
}

export const ADRESSE = 'https://appli.ferme.test';

/** Le serveur complet, comme en ligne derrière la connexion par code, avec sa base ; `ferme.essai` : comme l'environnement d'essai local. */
export function serveurDeTest(options: { horloge?: () => number; env?: Env; ferme?: OptionsDeFerme } = {}) {
  const fermes = espaceDeFermes(options.horloge ?? (() => Date.now()), options.ferme);
  const env: Env = options.env ?? { FERME: fermes, ...(options.ferme?.essai === true ? { FERMES_D_ESSAI: 'oui' } : {}) };
  const serveur = creerServeur({ horloge: options.horloge });
  /** Comme `fetch`, mais vers ce serveur, sans réseau. */
  const recuperer = ((entree: RequestInfo | URL, init?: RequestInit) =>
    serveur.repondre(new Request(new URL(String(entree), ADRESSE), init), env, { access: { aud: 'essai' } })) as typeof fetch;
  return { fermes, env, serveur, recuperer };
}
