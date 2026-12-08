/**
 * Les réglages de l'appli (cahier des charges, § 2, § 3, § 4.1, § 4.2,
 * § 4.2 bis, § 4.7 et § 6) : mm/h et doses habituelles par matériel,
 * surfaces des zones, « Deux lignes dans ce bloc », commune de la météo, ce
 * qui sonne à la fin d'un arrosage, le repère de durée de la nuit au
 * programmateur et son rappel du soir, les alertes météo et les heures de
 * silence des notifications.
 * Chaque réglage est une
 * ligne de données à part : une modification faite sur le téléphone et une
 * autre faite sur l'ordinateur ne s'écrasent que si elles touchent le même
 * réglage (§ 7, règle b).
 *
 * Ce fichier est la seule source de ces règles : l'appli et le serveur
 * valident les réglages par les mêmes fonctions.
 */
import { CULTURES_GEL, MICROCLIMAT_C, RAFALES_KM_H, SEUIL_PURGE_C, type CultureGel, type ReglagesDesAlertes } from './alertes.ts';
import { estHeureDuJour } from './calendrier.ts';
import { estLieuValide, type Lieu } from './meteo.ts';
import type { HeuresDeSilence } from './notifications.ts';
import { BLOCS_B, SURFACES_PLAN_2026_M2, TUNNELS, ZONES, type Zone } from './zones.ts';

/** Les deux façons d'arroser, et les deux listes de la Semaine (§ 4.3). */
export const FACONS = ['aspersion', 'goutte-a-goutte'] as const;
export type Facon = (typeof FACONS)[number];

/**
 * Un matériel, c'est-à-dire un réglage de mm/h et de dose habituelle (§ 2) :
 * un seul pour l'aspersion des blocs B et BF, un par tunnel pour
 * l'aspersion, un seul pour le goutte-à-goutte, partout.
 */
export type Materiel = { cle: string; libelle: string; facon: Facon };

export const MATERIELS: readonly Materiel[] = [
  { cle: 'aspersion.blocs', libelle: 'Aspersion des blocs B et BF', facon: 'aspersion' },
  ...TUNNELS.map((tunnel): Materiel => ({ cle: `aspersion.${tunnel}`, libelle: `Aspersion du tunnel ${tunnel}`, facon: 'aspersion' })),
  { cle: 'goutte-a-goutte', libelle: 'Goutte-à-goutte', facon: 'goutte-a-goutte' },
];

/** Le matériel qui arrose une zone d'une façon donnée (§ 2). */
export function materielDe(zone: Zone, facon: Facon): Materiel {
  const cle = facon === 'goutte-a-goutte' ? 'goutte-a-goutte' : zone.famille === 'T' ? `aspersion.${zone.bloc}` : 'aspersion.blocs';
  const materiel = MATERIELS.find((m) => m.cle === cle);
  if (!materiel) throw new Error(`Matériel ${cle} inconnu`);
  return materiel;
}

/** Bornes de bon sens des saisies, refusées au-delà (§ 7 quater : saisies vérifiées). */
export const MM_PAR_HEURE_MAX = 200;
export const DOSE_MM_MAX = 500;
export const SURFACE_M2_MAX = 100_000;

type Unite = 'mm/h' | 'mm' | 'm²' | 'h' | '°C' | 'km/h';

export type DefinitionNombre = {
  sorte: 'nombre';
  libelle: string;
  unite: Unite;
  /** Valeur la plus petite acceptée ; sans elle, toute valeur doit être plus grande que 0. */
  min?: number;
  /** Valeur la plus grande acceptée. */
  max: number;
  /** Les valeurs vont de `pas` en `pas` (de 0,5 °C en 0,5 °C, par exemple). */
  pas?: number;
  /** Le chiffre donné en exemple quand une saisie est refusée, s'il en faut un autre que 6,5 (ou 4,5 sous 0). */
  exemple?: number;
  /** `null` : inconnue au départ, écrite « — ». */
  defaut: number | null;
  /** Vrai pour un réglage qui ne reste jamais vide : il garde sa valeur de départ tant qu'il n'est pas changé. */
  obligatoire?: true;
};

type DefinitionBooleen = { sorte: 'booleen'; libelle: string; defaut: boolean };

/** Une commune, choisie dans une liste : aucune au départ. */
type DefinitionLieu = { sorte: 'lieu'; libelle: string; defaut: null };

/** Un choix parmi quelques valeurs écrites en toutes lettres. */
type DefinitionChoix = { sorte: 'choix'; libelle: string; choix: readonly string[]; defaut: string };

/** Une heure de la journée, « 21:00 », jamais vide. */
type DefinitionHeure = { sorte: 'heure'; libelle: string; defaut: string };

export type Definition = DefinitionNombre | DefinitionBooleen | DefinitionLieu | DefinitionChoix | DefinitionHeure;

export type ValeurReglage = number | boolean | string | Lieu | null;

/**
 * Ce qui sonne à la fin d'un arrosage (§ 4.2, étage D ; D-004, D-012,
 * D-023) : l'Horloge du téléphone, réglée par la passerelle (par défaut,
 * D-004) ; la passerelle elle-même (le secours mis à l'essai) ; ou, sans
 * passerelle, l'Horloge réglée à la main. Le choix final revient au porteur,
 * après son essai sur le téléphone.
 */
export const SONNERIES = ['horloge', 'passerelle', 'sans-passerelle'] as const;
export type Sonnerie = (typeof SONNERIES)[number];
const SONNERIE_PAR_DEFAUT: Sonnerie = 'horloge';

/** Clés des réglages, construites ici seulement. */
export const cleMmParHeure = (materiel: Materiel) => `mm-par-heure.${materiel.cle}`;
export const cleDose = (materiel: Materiel) => `dose-mm.${materiel.cle}`;
export const cleSurface = (zone: Zone) => `surface-m2.${zone.id}`;
export const cleDeuxLignes = (bloc: string) => `deux-lignes.${bloc}`;
/** La commune de la météo (§ 4.1) : une donnée de la ferme, jamais écrite dans le dépôt. */
export const CLE_COMMUNE = 'meteo.commune';
/** Ce qui sonne à la fin d'un arrosage (§ 4.2, D-023). */
export const CLE_SONNERIE = 'alarme.sonnerie';
/** « Proposer les mm d'après la météo » (§ 4.3) : une seule fois pour toute l'appli. */
export const CLE_PROPOSER_MM = 'planning.proposer-mm';
/** « Reprendre la semaine passée automatiquement » (§ 4.5 bis, D-027) : allumé par défaut. */
export const CLE_REPRISE_AUTO = 'planning.reprise-auto';
/** « Durée de nuit au-delà de laquelle prévenir » (§ 4.2 bis, D-026) : un simple repère, en heures. */
export const CLE_REPERE_DE_NUIT = 'programmateur.repere-heures';
/** Le repère de départ : 6 h (§ 4.2 bis) ; au plus une journée entière. */
const REPERE_DE_NUIT_H = 6;
const REPERE_DE_NUIT_MAX_H = 24;
/**
 * Le rappel « Pensez au programmateur ce soir » (§ 4.2 bis, D-039) : une
 * notification facultative, éteinte par défaut, à l'heure choisie ; 18 h 30
 * proposé (maquette).
 */
export const CLE_RAPPEL_DU_SOIR = 'programmateur.rappel';
export const CLE_HEURE_DU_RAPPEL = 'programmateur.rappel-heure';
const HEURE_DU_RAPPEL = '18:30';
/** Les alertes météo (§ 4.7, D-031) : chaque alerte a son interrupteur, chaque culture sa case. */
export const CLE_ALERTE_GEL = 'alertes.gel-cultures';
export const cleCulture = (culture: CultureGel) => `alertes.culture.${culture.cle}`;
export const CLE_MICROCLIMAT = 'alertes.microclimat';
export const CLE_ALERTE_PURGE = 'alertes.purge';
export const CLE_SEUIL_PURGE = 'alertes.purge-seuil';
export const CLE_SEUIL_RAFALES = 'alertes.rafales-seuil';
export const CLE_ALERTE_ORAGE = 'alertes.orage';
/** Les heures de silence des notifications (§ 4.7, maquette) : facultatives, éteintes au départ, de 21 h à 6 h proposé. */
export const CLE_SILENCE = 'notifications.silence';
export const CLE_SILENCE_DE = 'notifications.silence-de';
export const CLE_SILENCE_A = 'notifications.silence-a';
const SILENCE_DE = '21:00';
const SILENCE_A = '06:00';

const minuscule = (texte: string) => texte.charAt(0).toLowerCase() + texte.slice(1);

export const REGLAGES: ReadonlyMap<string, Definition> = new Map<string, Definition>([
  // mm/h : inconnus tant qu'ils ne sont pas repris du module (§ 3, « vas-y » exprès) ou saisis.
  ...MATERIELS.map((m): [string, Definition] => [
    cleMmParHeure(m),
    { sorte: 'nombre', libelle: `mm/h : ${minuscule(m.libelle)}`, unite: 'mm/h', max: MM_PAR_HEURE_MAX, defaut: null },
  ]),
  // Dose habituelle : total de la semaine, facultative (§ 2).
  ...MATERIELS.map((m): [string, Definition] => [
    cleDose(m),
    { sorte: 'nombre', libelle: `dose habituelle : ${minuscule(m.libelle)}`, unite: 'mm', max: DOSE_MM_MAX, defaut: null },
  ]),
  // Surfaces : celles du plan 2026, intégrées d'office et modifiables (§ 3).
  ...ZONES.map((z): [string, Definition] => [
    cleSurface(z),
    { sorte: 'nombre', libelle: `surface de ${z.nom}`, unite: 'm²', max: SURFACE_M2_MAX, defaut: SURFACES_PLAN_2026_M2[z.id] ?? null },
  ]),
  // « Deux lignes dans ce bloc » : éteint par défaut (§ 4.2 bis, D-008).
  ...BLOCS_B.map((bloc): [string, Definition] => [
    cleDeuxLignes(bloc),
    { sorte: 'booleen', libelle: `deux lignes dans le bloc ${bloc}`, defaut: false },
  ]),
  // La commune de la météo : aucune au départ, rien n'est lu avant (§ 4.1, D-020).
  [CLE_COMMUNE, { sorte: 'lieu', libelle: 'commune de la météo', defaut: null }],
  // Ce qui sonne à la fin d'un arrosage : l'Horloge, réglée par la passerelle, au départ (D-004, D-023).
  [CLE_SONNERIE, { sorte: 'choix', libelle: 'alarme de fin d’arrosage', choix: SONNERIES, defaut: SONNERIE_PAR_DEFAUT }],
  // « Proposer les mm d'après la météo » : éteint par défaut (§ 4.3, D-024).
  [CLE_PROPOSER_MM, { sorte: 'booleen', libelle: 'proposer les mm d’après la météo', defaut: false }],
  // « Reprendre la semaine passée automatiquement » : allumé par défaut (§ 4.5 bis, D-010, D-027).
  [CLE_REPRISE_AUTO, { sorte: 'booleen', libelle: 'reprendre la semaine passée automatiquement', defaut: true }],
  // Le repère de durée de la nuit au programmateur : 6 h au départ, jamais vide (§ 4.2 bis, D-026).
  [
    CLE_REPERE_DE_NUIT,
    { sorte: 'nombre', libelle: 'durée de nuit au-delà de laquelle prévenir', unite: 'h', max: REPERE_DE_NUIT_MAX_H, defaut: REPERE_DE_NUIT_H, obligatoire: true },
  ],
  // Le rappel du soir : éteint par défaut, 18 h 30 proposé (§ 4.2 bis, maquette, D-039).
  [CLE_RAPPEL_DU_SOIR, { sorte: 'booleen', libelle: 'rappel « Pensez au programmateur ce soir »', defaut: false }],
  [CLE_HEURE_DU_RAPPEL, { sorte: 'heure', libelle: 'heure du rappel du soir', defaut: HEURE_DU_RAPPEL }],
  // Les alertes météo (§ 4.7, D-031) : le gel des cultures et la purge allumés, aucune culture cochée, les rafales éteintes.
  [CLE_ALERTE_GEL, { sorte: 'booleen', libelle: 'alerte de gel des cultures', defaut: true }],
  ...CULTURES_GEL.map((c): [string, Definition] => [cleCulture(c), { sorte: 'booleen', libelle: `culture en place : ${minuscule(c.nom)}`, defaut: false }]),
  [
    CLE_MICROCLIMAT,
    { sorte: 'nombre', libelle: 'microclimat de votre parcelle', unite: '°C', min: MICROCLIMAT_C.min, max: MICROCLIMAT_C.max, pas: MICROCLIMAT_C.pas, defaut: MICROCLIMAT_C.defaut, obligatoire: true },
  ],
  [CLE_ALERTE_PURGE, { sorte: 'booleen', libelle: 'rappel de purge du circuit d’eau', defaut: true }],
  [CLE_SEUIL_PURGE, { sorte: 'nombre', libelle: 'seuil du rappel de purge', unite: '°C', min: SEUIL_PURGE_C.min, max: SEUIL_PURGE_C.max, defaut: SEUIL_PURGE_C.defaut, obligatoire: true }],
  [CLE_SEUIL_RAFALES, { sorte: 'nombre', libelle: 'seuil des rafales de vent', unite: 'km/h', max: RAFALES_KM_H.max, exemple: RAFALES_KM_H.exemple, defaut: null }],
  // L'alerte d'orage : allumée au départ, à la demande du porteur (D-042).
  [CLE_ALERTE_ORAGE, { sorte: 'booleen', libelle: 'alerte d’orage', defaut: true }],
  // Les heures de silence des notifications : éteintes au départ, « Pas d'heures de silence réglées d'office » (§ 4.7, D-035).
  [CLE_SILENCE, { sorte: 'booleen', libelle: 'heures de silence des notifications', defaut: false }],
  [CLE_SILENCE_DE, { sorte: 'heure', libelle: 'début des heures de silence', defaut: SILENCE_DE }],
  [CLE_SILENCE_A, { sorte: 'heure', libelle: 'fin des heures de silence', defaut: SILENCE_A }],
]);

/** L'écart toléré par le calcul en virgule flottante, bien en dessous de tout pas. */
const TOLERANCE_D_ARRONDI = 1e-9;

/** Vrai quand `valeur` tombe sur un pas, à l'arrondi près (−1,5 °C pour un pas de 0,5 °C). */
function surUnPas(valeur: number, pas: number): boolean {
  return Math.abs(Math.round(valeur / pas) * pas - valeur) < TOLERANCE_D_ARRONDI;
}

/** Vrai si `valeur` est acceptable pour le réglage `cle` (clé connue, type et bornes). */
export function estReglageValide(cle: string, valeur: unknown): boolean {
  const definition = REGLAGES.get(cle);
  if (!definition) return false;
  if (definition.sorte === 'booleen') return typeof valeur === 'boolean';
  if (definition.sorte === 'choix') return typeof valeur === 'string' && definition.choix.includes(valeur);
  if (definition.sorte === 'heure') return estHeureDuJour(valeur);
  if (valeur === null) return definition.sorte === 'lieu' || definition.obligatoire !== true;
  if (definition.sorte === 'lieu') return estLieuValide(valeur);
  if (typeof valeur !== 'number' || !Number.isFinite(valeur) || valeur > definition.max) return false;
  if (definition.pas !== undefined && !surUnPas(valeur, definition.pas)) return false;
  return definition.min === undefined ? valeur > 0 : valeur >= definition.min;
}

/** « −10 », « 5 », « 100 000 » : une borne ou un exemple d'un message, avec le vrai signe moins. */
const ecrireBorne = (borne: number) => (borne < 0 ? `−${(-borne).toLocaleString('fr-FR')}` : borne.toLocaleString('fr-FR'));

/** Le message qui explique une saisie refusée, dans les mots de l'écran. */
export function messageDeRefus(definition: DefinitionNombre): string {
  const { min, max, unite, exemple } = definition;
  if (min !== undefined) return `Écrivez un nombre de ${ecrireBorne(min)} à ${ecrireBorne(max)} ${unite}, par exemple ${exemple === undefined ? '4,5' : ecrireBorne(exemple)}.`;
  return `Écrivez un nombre plus grand que 0, jusqu’à ${ecrireBorne(max)} ${unite}, par exemple ${exemple === undefined ? '6,5' : ecrireBorne(exemple)}.`;
}

/**
 * La valeur d'un réglage : celle qui a été enregistrée, sinon celle de
 * départ. `lire` rend `undefined` pour un réglage jamais enregistré.
 */
export function valeurDuReglage(cle: string, lire: (cle: string) => unknown): ValeurReglage {
  const definition = REGLAGES.get(cle);
  if (!definition) throw new Error(`Réglage ${cle} inconnu`);
  const enregistree = lire(cle);
  return enregistree !== undefined && estReglageValide(cle, enregistree) ? (enregistree as ValeurReglage) : definition.defaut;
}

/** La surface d'une zone, en m² ; `null` si elle n'est pas renseignée (« — » dans les m³ du bilan, § 4.9). */
export function surfaceDe(zone: Zone, lire: (cle: string) => unknown): number | null {
  const valeur = valeurDuReglage(cleSurface(zone), lire);
  return typeof valeur === 'number' ? valeur : null;
}

/** Le mm/h qui arrose une zone d'une façon donnée ; `null` s'il est inconnu. */
export function mmParHeureDe(zone: Zone, facon: Facon, lire: (cle: string) => unknown): number | null {
  const valeur = valeurDuReglage(cleMmParHeure(materielDe(zone, facon)), lire);
  return typeof valeur === 'number' ? valeur : null;
}

/** La dose habituelle d'une zone arrosée d'une façon donnée, total de la semaine (§ 2) ; `null` si elle n'est pas notée. */
export function doseHabituelleDe(zone: Zone, facon: Facon, lire: (cle: string) => unknown): number | null {
  const valeur = valeurDuReglage(cleDose(materielDe(zone, facon)), lire);
  return typeof valeur === 'number' ? valeur : null;
}

/** Le repère de durée de la nuit au programmateur, en heures (§ 4.2 bis, D-026). */
export function repereDeNuitHeures(lire: (cle: string) => unknown): number {
  const valeur = valeurDuReglage(CLE_REPERE_DE_NUIT, lire);
  return typeof valeur === 'number' ? valeur : REPERE_DE_NUIT_H;
}

/** Le rappel « Pensez au programmateur ce soir » (§ 4.2 bis, D-039) : allumé ou non, et son heure à la ferme (« 18:30 »). */
export function rappelDuSoir(lire: (cle: string) => unknown): { allume: boolean; heure: string } {
  const heure = valeurDuReglage(CLE_HEURE_DU_RAPPEL, lire);
  return { allume: valeurDuReglage(CLE_RAPPEL_DU_SOIR, lire) === true, heure: typeof heure === 'string' ? heure : HEURE_DU_RAPPEL };
}

/** Ce qui sonne à la fin d'un arrosage, d'après les réglages (§ 4.2, D-023). */
export function sonnerieChoisie(lire: (cle: string) => unknown): Sonnerie {
  const valeur = valeurDuReglage(CLE_SONNERIE, lire);
  return SONNERIES.find((sonnerie) => sonnerie === valeur) ?? SONNERIE_PAR_DEFAUT;
}

/** Les réglages de la rubrique « Alertes météo » (§ 4.7, D-031), tels que les alertes les lisent. */
export function reglagesDesAlertes(lire: (cle: string) => unknown): ReglagesDesAlertes {
  const nombre = (cle: string, defaut: number) => {
    const valeur = valeurDuReglage(cle, lire);
    return typeof valeur === 'number' ? valeur : defaut;
  };
  const seuilRafales = valeurDuReglage(CLE_SEUIL_RAFALES, lire);
  return {
    gelCultures: valeurDuReglage(CLE_ALERTE_GEL, lire) === true,
    cultures: new Set(CULTURES_GEL.filter((c) => valeurDuReglage(cleCulture(c), lire) === true).map((c) => c.cle)),
    microclimatC: nombre(CLE_MICROCLIMAT, MICROCLIMAT_C.defaut),
    purge: valeurDuReglage(CLE_ALERTE_PURGE, lire) === true,
    seuilPurgeC: nombre(CLE_SEUIL_PURGE, SEUIL_PURGE_C.defaut),
    seuilRafalesKmH: typeof seuilRafales === 'number' ? seuilRafales : null,
    orage: valeurDuReglage(CLE_ALERTE_ORAGE, lire) === true,
  };
}

/** Les heures de silence des notifications (§ 4.7, D-035), telles que le serveur les lit avant d'envoyer. */
export function heuresDeSilence(lire: (cle: string) => unknown): HeuresDeSilence {
  const heure = (cle: string, defaut: string) => {
    const valeur = valeurDuReglage(cle, lire);
    return typeof valeur === 'string' ? valeur : defaut;
  };
  return { allumees: valeurDuReglage(CLE_SILENCE, lire) === true, de: heure(CLE_SILENCE_DE, SILENCE_DE), a: heure(CLE_SILENCE_A, SILENCE_A) };
}
