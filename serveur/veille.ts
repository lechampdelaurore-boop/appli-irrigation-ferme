/**
 * La veille des alertes météo (cahier des charges, § 4.7 ; D-035) : ce que
 * fait le serveur toutes les 5 minutes, même appli fermée sur tous les
 * appareils, au réveil de la base de la ferme (une « alarme » de Durable
 * Object, ferme.ts), tant qu'un appareil est abonné. Pas de tâche planifiée
 * de Cloudflare : le compte n'en permet que 5, déjà prises par le module.
 *
 * 1. S'il y a au moins un appareil abonné et une commune choisie, relire la
 *    prévision chez Open-Meteo au plus une fois par heure (« plusieurs fois
 *    par jour », § 4.7), exactement comme l'appli la lit
 *    (src/donnees/meteo.ts).
 * 2. Calculer les alertes avec les réglages et la purge de la base, par les
 *    mêmes fonctions que l'appli (src/donnees/alertes.ts) : la notification
 *    dit ce que dit le bandeau.
 * 3. Pour chaque alerte des 3 jours à venir jamais notifiée pour son jour
 *    visé, ou nettement dégradée depuis (src/metier/alertes.ts), hors des
 *    heures de silence : une notification à chaque appareil abonné.
 *
 * Ce que la veille garde (la clé de signature, la dernière prévision, les
 * abonnements, les alertes notifiées) est dans la base de la ferme, à côté
 * des lignes mais hors d'elles : rien n'en part vers les appareils.
 */
import { versBase64url } from '../src/donnees/base64url.ts';
import { alertesDeLaLecture, type Lignes } from '../src/donnees/alertes.ts';
import { lireLaPrevision } from '../src/donnees/meteo.ts';
import { alertesANotifier, cleDEnvoi, ecrireAlerte, forceDe, type AlerteMeteo } from '../src/metier/alertes.ts';
import { heureDeLaFerme, jourEnChiffres } from '../src/metier/dates.ts';
import { lireLaLectureGardee, memePosition, type LectureMeteo, type Lieu } from '../src/metier/meteo.ts';
import { contenuDAlerte, estEnSilence, NOTIFICATION_D_ESSAI, type ContenuDeNotification } from '../src/metier/notifications.ts';
import { CLE_COMMUNE, heuresDeSilence, valeurDuReglage } from '../src/metier/reglages.ts';
import { MILLISECONDES_PAR_HEURE, MILLISECONDES_PAR_MINUTE, SECONDES_PAR_HEURE, SECONDES_PAR_MINUTE } from '../src/metier/temps.ts';
import type { Sql } from './registre.ts';
import {
  envoyerUneNotification,
  estUneClePublique,
  lireCleDeSignature,
  nouvelleCleDeSignature,
  type Abonnement,
  type CleDeSignature,
  type Envoi,
  type Telecharger,
} from './web-push.ts';

const MIGRATIONS = [
  'CREATE TABLE IF NOT EXISTS veille (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS abonnements (adresse TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, vu_le INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS notifiees (cle TEXT PRIMARY KEY, jour TEXT NOT NULL, force REAL NOT NULL, le INTEGER NOT NULL)',
];

/** Ce que la veille garde dans sa table `veille`. */
const CLE_DE_SIGNATURE = 'cle-de-signature';
const PREVISION = 'prevision';
const TENTATIVE = 'tentative';

/** Une veille toutes les 5 minutes, tant qu'un appareil est abonné. */
const INTERVALLE_MS = 5 * MILLISECONDES_PAR_MINUTE;
/** La prévision est relue au plus une fois par heure ; après un échec, pas avant 15 minutes. */
const RELECTURE_MS = MILLISECONDES_PAR_HEURE;
const NOUVELLE_TENTATIVE_MS = 15 * MILLISECONDES_PAR_MINUTE;
/** Une prévision de plus de 12 heures ne fait plus partir de notification : la veille attend d'en relire une. */
const PREVISION_VALABLE_MS = 12 * MILLISECONDES_PAR_HEURE;
/** Au plus 5 appareils abonnés (le téléphone, l'ordinateur, et de la marge) : au-delà, le moins récemment vu est oublié. */
const ABONNEMENTS_MAX = 5;
/**
 * Au plus 10 envois par veille : le reste part 5 minutes plus tard. Le
 * forfait gratuit de Cloudflare donne peu de temps de calcul par appel, et
 * chaque envoi chiffre son message.
 */
const ENVOIS_PAR_VEILLE_MAX = 10;
/** Combien de temps le service de notification garde un message pour un appareil éteint ou sans réseau. */
const GARDE_D_UNE_ALERTE_S = 12 * SECONDES_PAR_HEURE;
const GARDE_D_UN_ESSAI_S = 10 * SECONDES_PAR_MINUTE;
/** Le contact que la signature des envois doit donner (RFC 8292) : le dépôt public de l'appli, jamais une adresse électronique. */
const CONTACT = 'https://github.com/lechampdelaurore-boop/appli-irrigation-ferme';

/**
 * La notification d'une alerte : le texte de sa ligne du bandeau, vu du jour
 * où elle part (maquette), et sa clé d'envoi pour étiquette. Ici plutôt que
 * dans src/metier/ : le service worker lit src/metier/notifications.ts, que
 * le code de la page ne doit pas importer (src/hors-reseau/sw.ts).
 */
function notificationDAlerte(alerte: AlerteMeteo, aujourdHui: string): ContenuDeNotification {
  return contenuDAlerte(ecrireAlerte(alerte, aujourdHui), cleDEnvoi(alerte));
}

export type BilanDeVeille = {
  /** Pourquoi rien n'est parti, ou « fait » : la veille est allée au bout. */
  etat: 'sans-abonnement' | 'sans-commune' | 'sans-prevision' | 'silence' | 'fait';
  /** Les alertes notifiées par cette veille : « gel-2026-12-01 »… */
  notifiees: string[];
};

/** Essais locaux seulement (`env.FERMES_D_ESSAI`) : l'adresse d'un faux Open-Meteo sur cette machine. */
export type OptionsDeVeille = { openMeteo?: string };

/** Le réveil de la base (chez Cloudflare, `ctx.storage.getAlarm` et `setAlarm`) : une seule heure à la fois. */
export interface Reveil {
  /** L'heure du prochain réveil, en millisecondes ; `null` s'il n'y en a pas. */
  quand(): Promise<number | null>;
  /** Pose le prochain réveil à cette heure, à la place de celui d'avant. */
  poser(heure: number): Promise<void>;
}

/** Essais locaux seulement : l'heure que la veille du réveil croit être, et ses options. */
export type VeilleDEssai = { veilleA: number; options: OptionsDeVeille };

export class Veille {
  readonly #sql: Sql;
  readonly #lignes: Lignes;
  readonly #telecharger: Telecharger;
  readonly #essai: boolean;
  #cle: Promise<CleDeSignature> | null = null;
  #enCours: Promise<BilanDeVeille> | null = null;

  /** `lignes` : le registre de la même base, d'où la veille lit les réglages et la purge. */
  constructor(sql: Sql, lignes: Lignes, options: { telecharger?: Telecharger; essai?: boolean } = {}) {
    this.#sql = sql;
    this.#lignes = lignes;
    this.#telecharger = options.telecharger ?? ((adresse, init) => fetch(adresse, init));
    this.#essai = options.essai === true;
  }

  /** Crée les tables de la veille si besoin. */
  preparer(): void {
    for (const migration of MIGRATIONS) this.#sql.exec(migration);
  }

  /** La clé publique de l'appli, que l'appareil donne à son navigateur en s'abonnant ; tirée au hasard au premier besoin. */
  async clePublique(): Promise<string> {
    return versBase64url((await this.#cleDeSignature()).publique);
  }

  /** Garde l'abonnement d'un appareil, ou le renouvelle ; faux si sa clé n'est pas utilisable. */
  async abonner(abonnement: Abonnement, maintenant: number): Promise<boolean> {
    if (!(await estUneClePublique(abonnement.p256dh))) return false;
    this.#sql.exec(
      `INSERT INTO abonnements (adresse, p256dh, auth, vu_le) VALUES (?, ?, ?, ?)
       ON CONFLICT (adresse) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, vu_le = excluded.vu_le`,
      abonnement.adresse,
      abonnement.p256dh,
      abonnement.auth,
      maintenant,
    );
    this.#sql.exec('DELETE FROM abonnements WHERE adresse NOT IN (SELECT adresse FROM abonnements ORDER BY vu_le DESC, adresse LIMIT ?)', ABONNEMENTS_MAX);
    return true;
  }

  /** Oublie l'abonnement d'un appareil (« Ne plus les recevoir ici »). */
  desabonner(adresse: string): void {
    this.#sql.exec('DELETE FROM abonnements WHERE adresse = ?', adresse);
  }

  /** La notification d'essai, au seul appareil qui la demande ; vrai si son service de notification l'a prise. */
  async essayer(adresse: string, maintenant: number): Promise<boolean> {
    const abonnement = this.#abonnements().find((a) => a.adresse === adresse);
    return abonnement !== undefined && (await this.#envoyer([abonnement], NOTIFICATION_D_ESSAI, GARDE_D_UN_ESSAI_S, maintenant)) > 0;
  }

  /**
   * Pose le réveil de la prochaine veille, dans 5 minutes, s'il manque et
   * qu'un appareil est abonné : à chaque abonnement, et quand la base
   * démarre (ferme.ts).
   */
  async armer(reveil: Reveil, maintenant: number): Promise<void> {
    if (this.#abonnements().length > 0 && (await reveil.quand()) === null) await reveil.poser(maintenant + INTERVALLE_MS);
  }

  /**
   * Le réveil sonne (ferme.ts) : une veille, puis le réveil suivant dans
   * 5 minutes, tant qu'un appareil est abonné ; sans appareil abonné, plus de
   * réveil, jusqu'au prochain abonnement. Une veille qui échoue n'arrête rien :
   * la suivante réessaie (Cloudflare conseille de reposer soi-même le réveil
   * plutôt que de compter sur ses nouveaux essais). `essai` : les seuls essais
   * locaux, dont la veille croit être à une autre heure.
   */
  async auReveil(reveil: Reveil, maintenant: number, essai: VeilleDEssai | null = null): Promise<void> {
    try {
      await this.veiller(essai?.veilleA ?? maintenant, essai?.options);
    } catch {
      // Rien de plus à faire ici : la veille suivante réessaie.
    }
    if (this.#abonnements().length > 0) await reveil.poser(maintenant + INTERVALLE_MS);
  }

  /** Une veille (voir l'en-tête). Une seule à la fois : une veille lente (Open-Meteo qui tarde) n'est pas doublée par la suivante. */
  veiller(maintenant: number, options: OptionsDeVeille = {}): Promise<BilanDeVeille> {
    this.#enCours ??= this.#veiller(maintenant, options).finally(() => {
      this.#enCours = null;
    });
    return this.#enCours;
  }

  async #veiller(maintenant: number, options: OptionsDeVeille): Promise<BilanDeVeille> {
    const rien = (etat: BilanDeVeille['etat']): BilanDeVeille => ({ etat, notifiees: [] });
    if (this.#abonnements().length === 0) return rien('sans-abonnement');
    const reglage = (cle: string) => this.#lignes.valeur('reglages', cle);
    const lieu = valeurDuReglage(CLE_COMMUNE, reglage);
    if (typeof lieu !== 'object' || lieu === null) return rien('sans-commune');
    const lecture = await this.#prevision(lieu, maintenant, options);
    if (!lecture || maintenant - lecture.luLe > PREVISION_VALABLE_MS) return rien('sans-prevision');
    const date = new Date(maintenant);
    const aujourdHui = jourEnChiffres(date);
    // Un jour passé ne se notifie plus : ses traces s'effacent.
    this.#sql.exec('DELETE FROM notifiees WHERE jour < ?', aujourdHui);
    const aNotifier = alertesANotifier(alertesDeLaLecture(this.#lignes, lecture, aujourdHui).alertes, this.#notifiees());
    if (aNotifier.length > 0 && estEnSilence(heureDeLaFerme(date), heuresDeSilence(reglage))) return rien('silence');
    const notifiees: string[] = [];
    let place = ENVOIS_PAR_VEILLE_MAX;
    for (const alerte of aNotifier) {
      const abonnements = this.#abonnements();
      if (abonnements.length === 0 || abonnements.length > place) break;
      place -= abonnements.length;
      if ((await this.#envoyer(abonnements, notificationDAlerte(alerte, aujourdHui), GARDE_D_UNE_ALERTE_S, maintenant)) === 0) continue;
      this.#sql.exec(
        'INSERT INTO notifiees (cle, jour, force, le) VALUES (?, ?, ?, ?) ON CONFLICT (cle) DO UPDATE SET force = excluded.force, le = excluded.le',
        cleDEnvoi(alerte),
        alerte.jour,
        forceDe(alerte),
        maintenant,
      );
      notifiees.push(cleDEnvoi(alerte));
    }
    return { etat: 'fait', notifiees };
  }

  /**
   * La prévision de la commune : la gardée si elle a moins d'une heure, sinon
   * relue ; en cas d'échec, la gardée, et pas de nouvel essai avant 15 minutes.
   */
  async #prevision(lieu: Lieu, maintenant: number, options: OptionsDeVeille): Promise<LectureMeteo | null> {
    const gardee = lireLaLectureGardee(this.#repere(PREVISION));
    const valable = gardee && memePosition(gardee, lieu) ? gardee : null;
    if (valable && maintenant - valable.luLe < RELECTURE_MS) return valable;
    const tentative = this.#repere(TENTATIVE);
    if (typeof tentative === 'number' && tentative <= maintenant && maintenant - tentative < NOUVELLE_TENTATIVE_MS) return valable;
    this.#ecrire(TENTATIVE, maintenant);
    const jours = await lireLaPrevision(this.#openMeteo(options), lieu);
    if (jours === 'hors-reseau' || jours === null) return valable;
    const lecture: LectureMeteo = { luLe: maintenant, latitude: lieu.latitude, longitude: lieu.longitude, jours };
    this.#ecrire(PREVISION, lecture);
    // Seul un échec retarde la lecture suivante : une autre commune choisie se lit tout de suite.
    this.#sql.exec('DELETE FROM veille WHERE cle = ?', TENTATIVE);
    return lecture;
  }

  /**
   * Les demandes à Open-Meteo, sans les options que l'appli donne au
   * navigateur (cookies, cache) ; en essai local seulement, vers un faux
   * Open-Meteo sur cette machine.
   */
  #openMeteo(options: OptionsDeVeille): Telecharger {
    const faux = this.#essai ? options.openMeteo : undefined;
    return (adresse, init) => this.#telecharger(faux === undefined ? adresse : `${faux}${new URL(adresse).search}`, { signal: init.signal ?? null });
  }

  /** Envoie un contenu à des abonnements ; rend combien l'ont reçu. Un abonnement disparu est oublié. */
  async #envoyer(abonnements: readonly Abonnement[], contenu: ContenuDeNotification, garde: number, maintenant: number): Promise<number> {
    const message = new TextEncoder().encode(JSON.stringify(contenu));
    const envoi: Envoi = { cle: await this.#cleDeSignature(), contact: CONTACT, maintenant, garde, sujet: contenu.etiquette, telecharger: this.#telecharger, essai: this.#essai };
    let remises = 0;
    for (const abonnement of abonnements) {
      const issue = await envoyerUneNotification(abonnement, message, envoi);
      if (issue === 'remise') remises += 1;
      if (issue === 'abonnement-perdu') this.desabonner(abonnement.adresse);
    }
    return remises;
  }

  #cleDeSignature(): Promise<CleDeSignature> {
    this.#cle ??= this.#chargerLaCle().catch((erreur: unknown) => {
      this.#cle = null;
      throw erreur;
    });
    return this.#cle;
  }

  async #chargerLaCle(): Promise<CleDeSignature> {
    if (this.#repere(CLE_DE_SIGNATURE) === undefined) {
      const nouvelle = await nouvelleCleDeSignature();
      // Deux premières demandes en même temps : la clé écrite la première reste, l'autre est oubliée.
      this.#sql.exec('INSERT OR IGNORE INTO veille (cle, valeur) VALUES (?, ?)', CLE_DE_SIGNATURE, JSON.stringify(nouvelle));
    }
    return lireCleDeSignature(this.#repere(CLE_DE_SIGNATURE) as JsonWebKey);
  }

  #abonnements(): Abonnement[] {
    return this.#sql
      .exec('SELECT adresse, p256dh, auth FROM abonnements ORDER BY vu_le DESC, adresse')
      .toArray()
      .map((rang) => ({ adresse: String(rang.adresse), p256dh: String(rang.p256dh), auth: String(rang.auth) }));
  }

  #notifiees(): Map<string, number> {
    return new Map(
      this.#sql
        .exec('SELECT cle, force FROM notifiees')
        .toArray()
        .map((rang): [string, number] => [String(rang.cle), Number(rang.force)]),
    );
  }

  #repere(cle: string): unknown {
    const [rang] = this.#sql.exec('SELECT valeur FROM veille WHERE cle = ?', cle).toArray();
    return rang ? (JSON.parse(String(rang.valeur)) as unknown) : undefined;
  }

  #ecrire(cle: string, valeur: unknown): void {
    this.#sql.exec('INSERT INTO veille (cle, valeur) VALUES (?, ?) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur', cle, JSON.stringify(valeur));
  }
}
