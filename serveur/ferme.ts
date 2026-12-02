/**
 * La base de la ferme chez Cloudflare : un « Durable Object » à base SQLite,
 * gratuit sur le forfait de base (cahier des charges, § 7). Une seule ferme,
 * donc un seul objet, qui traite les demandes une par une : deux appareils
 * qui envoient en même temps ne peuvent pas se marcher dessus.
 *
 * Toute la logique est dans `registre.ts`, essayée sans Cloudflare ; ce
 * fichier ne fait que la brancher sur la base de l'objet.
 */
import { DurableObject, type DurableObjectState } from 'cloudflare:workers';
import { Registre, type ResultatEnvoi, type ResultatReception } from './registre.ts';

export class Ferme extends DurableObject {
  readonly #registre: Registre;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    this.#registre = new Registre(ctx.storage.sql, (travail) => ctx.storage.transactionSync(travail));
    // Les tables existent avant la première demande.
    void ctx.blockConcurrencyWhile(async () => this.#registre.preparer());
  }

  envoyer(lignes: unknown[]): ResultatEnvoi {
    return this.#registre.envoyer(lignes);
  }

  recevoir(depuis: number, limite: number): ResultatReception {
    return this.#registre.recevoir(depuis, limite);
  }
}
