/**
 * Les quelques types de Cloudflare Workers dont le serveur se sert, écrits à
 * la main plutôt que d'ajouter le paquet complet des types (des milliers de
 * lignes) : le serveur n'emploie que la base SQLite d'un Durable Object.
 * Référence : https://developers.cloudflare.com/durable-objects/api/
 */
declare module 'cloudflare:workers' {
  export interface SqlStorage {
    exec(requete: string, ...parametres: (string | number | null)[]): { toArray(): Record<string, unknown>[] };
  }

  export interface DurableObjectState {
    readonly storage: {
      readonly sql: SqlStorage;
      /** Exécute un travail d'un seul tenant : tout ou rien. */
      transactionSync<T>(travail: () => T): T;
    };
    /** Aucune demande n'arrive à l'objet tant que ce travail n'est pas fini. */
    blockConcurrencyWhile<T>(travail: () => Promise<T>): Promise<T>;
  }

  export abstract class DurableObject<Env = unknown> {
    protected readonly ctx: DurableObjectState;
    protected readonly env: Env;
    constructor(ctx: DurableObjectState, env: Env);
  }
}
