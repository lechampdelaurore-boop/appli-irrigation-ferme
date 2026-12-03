/**
 * Les 31 zones de la ferme (cahier des charges, § 2 et § 3) et leurs surfaces
 * du plan 2026 (`surfaces-zones.md`, données de François du 1er décembre
 * 2026, intégrées d'office par le contrat, modifiables dans les réglages).
 *
 * - Blocs B1 à B12 : deux zones chacun, « nord » puis « sud », arrosées à leur
 *   tour par le même matériel déplacé (24 zones) ;
 * - blocs fleurs BF1 à BF3 : une zone chacun, arrosée en une fois ;
 * - tunnels T1 à T4 : une zone chacun, arrosée en une fois.
 *
 * L'ordre de ce tableau est « l'ordre de vos zones » du contrat (liste du
 * soir, réglages, exports).
 */

type Famille = 'B' | 'BF' | 'T';
export type Cote = 'nord' | 'sud';

export type Zone = {
  /** Identifiant stable, gardé dans les données (« B1n », « BF2 », « T3 »). */
  id: string;
  /** Nom écrit à l'écran (« B1 nord », « BF2 », « T3 »). */
  nom: string;
  famille: Famille;
  /** Le bloc ou le tunnel (« B1 », « BF2 », « T3 »). */
  bloc: string;
  /** Moitié d'un bloc B ; absent pour les blocs fleurs et les tunnels. */
  cote?: Cote;
};

const NOMBRE_DE_BLOCS_B = 12;
const NOMBRE_DE_BLOCS_FLEURS = 3;
const NOMBRE_DE_TUNNELS = 4;
const COTES: readonly Cote[] = ['nord', 'sud'];

function numeros(combien: number): number[] {
  return Array.from({ length: combien }, (_, i) => i + 1);
}

/** Les blocs B, chacun en deux zones (nord et sud). */
export const BLOCS_B: readonly string[] = numeros(NOMBRE_DE_BLOCS_B).map((n) => `B${n}`);

/** Les tunnels, chacun avec son propre réglage d'aspersion (contrat § 2). */
export const TUNNELS: readonly string[] = numeros(NOMBRE_DE_TUNNELS).map((n) => `T${n}`);

export const ZONES: readonly Zone[] = [
  ...BLOCS_B.flatMap((bloc) =>
    COTES.map((cote): Zone => ({ id: `${bloc}${cote[0]}`, nom: `${bloc} ${cote}`, famille: 'B', bloc, cote })),
  ),
  ...numeros(NOMBRE_DE_BLOCS_FLEURS).map((n): Zone => ({ id: `BF${n}`, nom: `BF${n}`, famille: 'BF', bloc: `BF${n}` })),
  ...TUNNELS.map((bloc): Zone => ({ id: bloc, nom: bloc, famille: 'T', bloc })),
];

const PAR_ID = new Map(ZONES.map((zone) => [zone.id, zone]));

export function zoneParId(id: string): Zone | undefined {
  return PAR_ID.get(id);
}

/**
 * Surface de chaque bloc, en m², d'après le plan 2026 (surface cultivée,
 * passe-pieds exclus, sauf BF1 donné passe-pieds compris).
 */
const SURFACE_DES_BLOCS_M2: Readonly<Record<string, number>> = {
  B1: 206.25,
  ...Object.fromEntries(BLOCS_B.slice(1).map((bloc) => [bloc, 240])),
  BF1: 96,
  BF2: 56.25,
  BF3: 45,
  T1: 128,
  T2: 256,
  T3: 256,
  T4: 256,
};

/**
 * Surface d'une zone au plan 2026, en m² : une zone nord ou sud vaut la
 * moitié de son bloc (contrat § 3, moitié exacte confirmée pour B1).
 */
function surfaceAuPlanM2(zone: Zone): number {
  const surfaceDuBloc = SURFACE_DES_BLOCS_M2[zone.bloc];
  if (surfaceDuBloc === undefined) throw new Error(`Surface du bloc ${zone.bloc} absente du plan 2026`);
  return zone.cote ? surfaceDuBloc / COTES.length : surfaceDuBloc;
}

/** Les surfaces du plan 2026, zone par zone, en m² : la valeur de départ des réglages. */
export const SURFACES_PLAN_2026_M2: Readonly<Record<string, number>> = Object.fromEntries(
  ZONES.map((zone) => [zone.id, surfaceAuPlanM2(zone)]),
);
