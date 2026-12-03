/**
 * La base de la ferme chez Cloudflare : un « Durable Object » à base SQLite,
 * gratuit sur le forfait de base (cahier des charges, § 7). Une seule ferme,
 * donc un seul objet, qui traite les demandes une par une : deux appareils
 * qui envoient en même temps ne peuvent pas se marcher dessus.
 *
 * Toute la logique est dans `registre.ts` (les lignes) et `veille.ts` (les
 * notifications des alertes, D-035), essayés sans Cloudflare ; ce fichier ne
 * fait que les brancher sur la base de l'objet. Son réveil (une « alarme »,
 * gratuite, que l'objet repose lui-même) lance la veille des alertes toutes
 * les 5 minutes, tant qu'un appareil est abonné.
 */
import { DurableObject, type DurableObjectState } from 'cloudflare:workers';
import { Registre, type ResultatEnvoi, type ResultatReception } from './registre.ts';
import { Veille, type BilanDeVeille, type OptionsDeVeille, type Reveil, type VeilleDEssai } from './veille.ts';
import type { Abonnement } from './web-push.ts';

export class Ferme extends DurableObject {
  readonly #registre: Registre;
  readonly #veille: Veille;
  readonly #reveil: Reveil;
  readonly #essai: boolean;
  /** Essais locaux seulement : la veille du réveil qui va sonner (`sonnerPourEssai`). */
  #veilleDEssai: VeilleDEssai | null = null;

  constructor(ctx: DurableObjectState, env: { FERMES_D_ESSAI?: string }) {
    super(ctx, env);
    // Les faux services des essais locaux ne sont permis que dans l'environnement d'essai (wrangler.jsonc).
    this.#essai = env.FERMES_D_ESSAI === 'oui';
    this.#registre = new Registre(ctx.storage.sql, (travail) => ctx.storage.transactionSync(travail));
    this.#veille = new Veille(ctx.storage.sql, this.#registre, { essai: this.#essai });
    this.#reveil = { quand: () => ctx.storage.getAlarm(), poser: (heure) => ctx.storage.setAlarm(heure) };
    // Les tables existent avant la première demande ; le réveil est posé s'il manque.
    void ctx.blockConcurrencyWhile(async () => {
      this.#registre.preparer();
      this.#veille.preparer();
      await this.#veille.armer(this.#reveil, Date.now());
    });
  }

  /** Le réveil sonne : la veille des alertes, puis le réveil suivant (veille.ts). */
  override async alarm(): Promise<void> {
    const essai = this.#veilleDEssai;
    this.#veilleDEssai = null;
    await this.#veille.auReveil(this.#reveil, Date.now(), essai);
  }

  envoyer(lignes: unknown[]): ResultatEnvoi {
    return this.#registre.envoyer(lignes);
  }

  recevoir(depuis: number, limite: number): ResultatReception {
    return this.#registre.recevoir(depuis, limite);
  }

  veiller(maintenant: number, options?: OptionsDeVeille): Promise<BilanDeVeille> {
    return this.#veille.veiller(maintenant, options);
  }

  cleDesNotifications(): Promise<string> {
    return this.#veille.clePublique();
  }

  alertesNotifiees(): string[] {
    return this.#veille.alertesNotifiees();
  }

  async abonner(abonnement: Abonnement): Promise<boolean> {
    const abonne = await this.#veille.abonner(abonnement, Date.now());
    if (abonne) await this.#veille.armer(this.#reveil, Date.now());
    return abonne;
  }

  desabonner(adresse: string): void {
    this.#veille.desabonner(adresse);
  }

  essayerLesNotifications(adresse: string): Promise<boolean> {
    return this.#veille.essayer(adresse, Date.now());
  }

  /** Essais locaux seulement : l'heure du prochain réveil. */
  reveilPourEssai(): Promise<number | null> {
    return this.#reveil.quand();
  }

  /** Essais locaux seulement : le réveil sonne tout de suite, et sa veille croit être à l'heure dite. */
  async sonnerPourEssai(essai: VeilleDEssai): Promise<void> {
    if (!this.#essai) return;
    this.#veilleDEssai = essai;
    await this.#reveil.poser(Date.now());
  }
}
