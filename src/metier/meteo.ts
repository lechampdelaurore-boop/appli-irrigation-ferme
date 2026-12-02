/**
 * La météo (cahier des charges, § 4.1) : ce que l'appli demande à
 * Open-Meteo, la lecture de ses réponses, et le déficit climatique
 * (ET0 − pluie, D-007), jour par jour et en cumul.
 *
 * Rien ici ne touche au réseau : la lecture elle-même est dans
 * src/donnees/meteo.ts. Une donnée absente ou invraisemblable reste
 * inconnue (`null`, écrite « — ») : rien n'est inventé.
 */
import { estJour } from './calendrier.ts';
import { jourEnChiffres } from './dates.ts';
import { ecrireNombre, INCONNU } from './nombres.ts';
import { FUSEAU_DE_LA_FERME } from './temps.ts';

/** Les adresses d'Open-Meteo, gratuites et sans clé ; public/_headers les autorise, elles seules. */
export const ADRESSE_DES_PREVISIONS = 'https://api.open-meteo.com/v1/forecast';
export const ADRESSE_DES_COMMUNES = 'https://geocoding-api.open-meteo.com/v1/search';

/** Les jours montrés (§ 4.1) : les 7 derniers, aujourd'hui et les 7 à venir. */
export const JOURS_PASSES = 7;
export const JOURS_A_VENIR = 7;
/**
 * Les jours passés lus d'un coup, dans la même demande : assez pour
 * l'historique des précipitations, 90 jours au plus (§ 4.8).
 */
export const JOURS_D_HISTORIQUE = 90;

/** Sous tunnel, l'ET0 compte à 80 % et la pluie n'entre pas (§ 4.1, validé par François le 1/12). */
export const COEFFICIENT_SOUS_TUNNEL = 0.8;

/** Une commune choisie dans les réglages : son nom, de quoi la distinguer d'une homonyme, et sa position. */
export type Lieu = { nom: string; precision: string; latitude: number; longitude: number };

/** Un jour de météo lu ; `null` : donnée absente, écrite « — ». */
export type JourMeteo = {
  /** « 2026-12-02 » : le jour à la ferme. */
  jour: string;
  et0Mm: number | null;
  pluieMm: number | null;
  tMinC: number | null;
  tMaxC: number | null;
  /** Vent moyen du jour. */
  ventKmH: number | null;
  /** Rafales : le maximum du jour. */
  rafalesKmH: number | null;
  /** D'où vient le vent, en degrés : 0 du nord, 90 d'est. */
  directionDeg: number | null;
  /** Le temps du jour, en code de l'Organisation météorologique mondiale. */
  code: number | null;
};

/** Une lecture gardée dans l'appareil : quand elle a été faite, pour quelle position, et les jours lus. */
export type LectureMeteo = { luLe: number; latitude: number; longitude: number; jours: JourMeteo[] };

type Chiffre = Exclude<keyof JourMeteo, 'jour'>;

type Borne = {
  /** Le nom du chiffre chez Open-Meteo. */
  nom: string;
  /** L'unité annoncée par Open-Meteo ; `null` : pas vérifiée. */
  unite: string | null;
  min: number;
  max: number;
  /** Décimales gardées à la lecture : le cumul d'une colonne est alors la somme des chiffres affichés. */
  decimales: number;
};

/** Bornes de bon sens : au-delà, un chiffre reçu est tenu pour absent. */
const ET0_MM_MAX = 30;
export const PLUIE_MM_MAX = 2000;
const TEMPERATURE_C_MIN = -90;
const TEMPERATURE_C_MAX = 60;
const VENT_KM_H_MAX = 500;
const DEGRES_PAR_TOUR = 360;
const CODE_MAX = 99;

const CHIFFRES: Readonly<Record<Chiffre, Borne>> = {
  et0Mm: { nom: 'et0_fao_evapotranspiration', unite: 'mm', min: 0, max: ET0_MM_MAX, decimales: 1 },
  pluieMm: { nom: 'precipitation_sum', unite: 'mm', min: 0, max: PLUIE_MM_MAX, decimales: 1 },
  tMinC: { nom: 'temperature_2m_min', unite: '°C', min: TEMPERATURE_C_MIN, max: TEMPERATURE_C_MAX, decimales: 1 },
  tMaxC: { nom: 'temperature_2m_max', unite: '°C', min: TEMPERATURE_C_MIN, max: TEMPERATURE_C_MAX, decimales: 1 },
  ventKmH: { nom: 'wind_speed_10m_mean', unite: 'km/h', min: 0, max: VENT_KM_H_MAX, decimales: 1 },
  rafalesKmH: { nom: 'wind_gusts_10m_max', unite: 'km/h', min: 0, max: VENT_KM_H_MAX, decimales: 1 },
  directionDeg: { nom: 'wind_direction_10m_dominant', unite: null, min: 0, max: DEGRES_PAR_TOUR, decimales: 0 },
  code: { nom: 'weather_code', unite: null, min: 0, max: CODE_MAX, decimales: 0 },
};

const LISTE_DES_CHIFFRES = Object.keys(CHIFFRES) as Chiffre[];

/**
 * Le vent moyen est un chiffre « complémentaire » d'Open-Meteo : s'il était
 * refusé, toute la demande le serait. Sans lui, le reste arrive quand même,
 * et le vent moyen s'écrit « — ».
 */
const CHIFFRES_FACULTATIFS: ReadonlySet<Chiffre> = new Set(['ventKmH']);

/** Au plus autant de jours dans une réponse : une réponse plus longue n'est pas celle demandée. */
const JOURS_LUS_MAX = 200;

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

export function arrondir(valeur: number, decimales: number): number {
  const facteur = 10 ** decimales;
  return Math.round(valeur * facteur) / facteur;
}

/** Un chiffre reçu, arrondi, ou `null` s'il manque ou sort des bornes de bon sens. */
function chiffre(x: unknown, borne: Borne): number | null {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < borne.min || x > borne.max) return null;
  return arrondir(x, borne.decimales);
}

/**
 * L'adresse de la lecture d'une commune : les 90 jours passés (pour
 * l'historique des précipitations), aujourd'hui et 7 à venir, en jours de la
 * ferme, avec le modèle « Automatique » d'Open-Meteo (aucun modèle nommé :
 * § 4.1). `complete` à `false` laisse de côté les chiffres facultatifs.
 */
export function adresseDesPrevisions(lieu: Lieu, complete = true): string {
  const chiffres = LISTE_DES_CHIFFRES.filter((c) => complete || !CHIFFRES_FACULTATIFS.has(c));
  const parametres = new URLSearchParams({
    latitude: String(lieu.latitude),
    longitude: String(lieu.longitude),
    daily: chiffres.map((c) => CHIFFRES[c].nom).join(','),
    timezone: FUSEAU_DE_LA_FERME,
    past_days: String(JOURS_D_HISTORIQUE),
    forecast_days: String(JOURS_A_VENIR + 1),
  });
  return `${ADRESSE_DES_PREVISIONS}?${parametres}`;
}

/**
 * Lit la réponse d'Open-Meteo : un jour par date, chaque chiffre vérifié.
 * Un chiffre absent de la réponse, ou dans une autre unité que celle
 * attendue, est inconnu ; `null` si la réponse n'est pas celle demandée.
 */
export function lireLesPrevisions(reponse: unknown): JourMeteo[] | null {
  if (!estObjet(reponse) || !estObjet(reponse.daily)) return null;
  if (reponse.timezone !== undefined && reponse.timezone !== FUSEAU_DE_LA_FERME) return null;
  const { daily } = reponse;
  const unites = estObjet(reponse.daily_units) ? reponse.daily_units : {};
  const jours: unknown = daily.time;
  if (!Array.isArray(jours) || jours.length === 0 || jours.length > JOURS_LUS_MAX || !jours.every(estJour)) return null;
  if (jours.some((jour, i) => i > 0 && jour <= (jours[i - 1] as string))) return null;
  const colonnes = new Map<Chiffre, readonly unknown[]>();
  for (const c of LISTE_DES_CHIFFRES) {
    const { nom, unite } = CHIFFRES[c];
    const colonne: unknown = daily[nom];
    if (colonne === undefined) continue;
    if (!Array.isArray(colonne) || colonne.length !== jours.length) return null;
    if (unite === null || unites[nom] === undefined || unites[nom] === unite) colonnes.set(c, colonne);
  }
  return jours.map((jour: string, i) => {
    const lu = Object.fromEntries(LISTE_DES_CHIFFRES.map((c) => [c, chiffre(colonnes.get(c)?.[i], CHIFFRES[c])]));
    return { jour, ...(lu as Record<Chiffre, number | null>) };
  });
}

function estJourMeteo(x: unknown): x is JourMeteo {
  if (!estObjet(x) || !estJour(x.jour)) return false;
  return LISTE_DES_CHIFFRES.every((c) => x[c] === null || chiffre(x[c], CHIFFRES[c]) === x[c]);
}

/** La lecture gardée dans l'appareil, vérifiée ; `null` s'il n'y en a pas ou si elle est illisible. */
export function lireLaLectureGardee(x: unknown): LectureMeteo | null {
  if (!estObjet(x)) return null;
  const { luLe, latitude, longitude, jours } = x;
  if (typeof luLe !== 'number' || !Number.isFinite(luLe) || typeof latitude !== 'number' || typeof longitude !== 'number') return null;
  if (!Array.isArray(jours) || jours.length > JOURS_LUS_MAX || !jours.every(estJourMeteo)) return null;
  return { luLe, latitude, longitude, jours };
}

/**
 * Les chiffres d'un jour d'après une lecture, ou `null` s'ils sont inconnus.
 * Un jour passé ne compte que s'il était fini à l'heure de la lecture : lu le
 * jour même, ce n'était encore qu'une prévision.
 */
export function chiffresDuJour(lecture: LectureMeteo | null, jour: string, aujourdHui: string): JourMeteo | null {
  const trouve = lecture?.jours.find((j) => j.jour === jour);
  if (!lecture || !trouve) return null;
  if (jour < aujourdHui && jour >= jourEnChiffres(new Date(lecture.luLe))) return null;
  return trouve;
}

/** Le déficit d'un jour, en plein champ : ET0 − pluie, jamais sous 0 ; inconnu si l'un des deux l'est. */
export function deficitDuJour(et0Mm: number | null, pluieMm: number | null): number | null {
  if (et0Mm === null || pluieMm === null) return null;
  return arrondir(Math.max(0, et0Mm - pluieMm), 1);
}

export type Cumul = { et0Mm: number | null; pluieMm: number | null; pleinChampMm: number | null; sousTunnelMm: number | null };

/**
 * Le cumul d'une période (D-007) : total de l'ET0 moins total de la pluie,
 * jamais sous 0 ; sous tunnel, ET0 × 0,80 sans pluie. Un seul jour inconnu
 * rend le total inconnu (« — ») : une prévision incomplète ne se devine pas.
 */
export function cumulDuDeficit(jours: readonly { et0Mm: number | null; pluieMm: number | null }[]): Cumul {
  const total = (valeurs: readonly (number | null)[]): number | null => {
    if (valeurs.length === 0 || valeurs.some((v) => v === null)) return null;
    return arrondir(valeurs.reduce<number>((somme, v) => somme + (v ?? 0), 0), 1);
  };
  const et0Mm = total(jours.map((j) => j.et0Mm));
  const pluieMm = total(jours.map((j) => j.pluieMm));
  return {
    et0Mm,
    pluieMm,
    pleinChampMm: deficitDuJour(et0Mm, pluieMm),
    sousTunnelMm: et0Mm === null ? null : arrondir(et0Mm * COEFFICIENT_SOUS_TUNNEL, 1),
  };
}

/** « 3,2 », « 0,0 », « — » : des mm toujours à une décimale, comme dans la maquette (les chiffres s'alignent en colonne). */
export function ecrireMm(mm: number | null): string {
  return ecrireNombre(mm, 1, 1);
}

/** « 14 », « −3 » : des degrés entiers, avec le vrai signe moins et jamais « −0 ». */
export function ecrireDegres(c: number | null): string {
  if (c === null) return INCONNU;
  const entier = Math.round(c);
  return entier < 0 ? `−${-entier}` : String(Math.abs(entier));
}

/** Vrai quand la minimale affichée est à 0° ou en dessous : elle s'écrit en bleu gras, comme dans la maquette. */
export function estGel(tMinC: number | null): boolean {
  return tMinC !== null && Math.round(tMinC) <= 0;
}

/** « 12 km/h », « — » : des km/h entiers. */
export function ecrireKmH(kmH: number | null): string {
  return kmH === null ? INCONNU : `${Math.round(kmH)} km/h`;
}

const DIRECTIONS = ['du nord', 'de nord-est', 'd’est', 'de sud-est', 'du sud', 'de sud-ouest', 'd’ouest', 'de nord-ouest'] as const;

/** « du nord », « d’ouest » : d'où vient le vent, en huit directions ; `null` si elle n'est pas donnée. */
export function directionDuVent(degres: number | null): string | null {
  if (degres === null) return null;
  const secteur = DEGRES_PAR_TOUR / DIRECTIONS.length;
  return DIRECTIONS[Math.round(degres / secteur) % DIRECTIONS.length] ?? null;
}

export type SorteDeCiel = 'soleil' | 'nuages' | 'pluie' | 'neige' | 'orage';
export type Ciel = { texte: string; sorte: SorteDeCiel };

const CIELS: readonly (readonly [codes: readonly number[], ciel: Ciel])[] = [
  [[0], { texte: 'Ensoleillé', sorte: 'soleil' }],
  [[1], { texte: 'Plutôt ensoleillé', sorte: 'soleil' }],
  [[2], { texte: 'Éclaircies', sorte: 'nuages' }],
  [[3], { texte: 'Couvert', sorte: 'nuages' }],
  [[45], { texte: 'Brouillard', sorte: 'nuages' }],
  [[48], { texte: 'Brouillard givrant', sorte: 'nuages' }],
  [[51, 53, 55], { texte: 'Bruine', sorte: 'pluie' }],
  [[56, 57], { texte: 'Bruine verglaçante', sorte: 'pluie' }],
  [[61], { texte: 'Pluie faible', sorte: 'pluie' }],
  [[63], { texte: 'Pluie', sorte: 'pluie' }],
  [[65], { texte: 'Forte pluie', sorte: 'pluie' }],
  [[66, 67], { texte: 'Pluie verglaçante', sorte: 'pluie' }],
  [[71, 73, 75, 77], { texte: 'Neige', sorte: 'neige' }],
  [[80, 81, 82], { texte: 'Averses', sorte: 'pluie' }],
  [[85, 86], { texte: 'Averses de neige', sorte: 'neige' }],
  [[95], { texte: 'Orage', sorte: 'orage' }],
  [[96, 99], { texte: 'Orage avec grêle', sorte: 'orage' }],
];

/** Le temps d'un jour en mots et en image, d'après son code ; `null` s'il est inconnu. */
export function cielDu(code: number | null): Ciel | null {
  return CIELS.find(([codes]) => code !== null && codes.includes(code))?.[1] ?? null;
}

/** Bornes d'une commune gardée dans les réglages. */
export const NOM_DE_COMMUNE_MAX = 100;
const PRECISION_MAX = 200;
const LATITUDE_MAX = 90;
const LONGITUDE_MAX = 180;
const CLES_D_UN_LIEU = ['latitude', 'longitude', 'nom', 'precision'];

/** Vrai pour une commune bien formée : la valeur du réglage « commune de la météo », vérifiée aussi par le serveur. */
export function estLieuValide(x: unknown): x is Lieu {
  if (!estObjet(x) || Object.keys(x).sort().join() !== CLES_D_UN_LIEU.join()) return false;
  const { nom, precision, latitude, longitude } = x;
  return (
    typeof nom === 'string' &&
    nom.trim() !== '' &&
    nom.length <= NOM_DE_COMMUNE_MAX &&
    typeof precision === 'string' &&
    precision.length <= PRECISION_MAX &&
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= LATITUDE_MAX &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= LONGITUDE_MAX
  );
}

type Position = Pick<Lieu, 'latitude' | 'longitude'>;

/** Même position (deux fois aucune, aussi) : une lecture faite pour l'une vaut pour l'autre. */
export function memePosition(a: Position | null, b: Position | null): boolean {
  return a?.latitude === b?.latitude && a?.longitude === b?.longitude;
}

/** Il faut au moins deux lettres pour chercher une commune. */
export const LETTRES_MIN_D_UNE_RECHERCHE = 2;
const COMMUNES_DEMANDEES = 10;

/** L'adresse de la recherche d'une commune française par son nom. */
export function adresseDesCommunes(nom: string): string {
  const parametres = new URLSearchParams({ name: nom.trim(), count: String(COMMUNES_DEMANDEES), language: 'fr', format: 'json', countryCode: 'FR' });
  return `${ADRESSE_DES_COMMUNES}?${parametres}`;
}

const texte = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

/** « 99350, Exemple-Maritime, Autre Région » : le code postal quand il est unique, le département et la région. */
function precisionDe(resultat: Record<string, unknown>): string {
  const { postcodes } = resultat;
  const codePostal = Array.isArray(postcodes) && postcodes.length === 1 ? texte(postcodes[0]) : '';
  return [codePostal, texte(resultat.admin2), texte(resultat.admin1)].filter((partie) => partie !== '').join(', ').slice(0, PRECISION_MAX);
}

/**
 * Les communes trouvées : seulement des lieux habités (« PPL » chez
 * GeoNames), pas un aéroport ni une montagne ; `[]` si rien n'est trouvé ;
 * `null` si la réponse n'est pas celle demandée.
 */
export function lireLesCommunes(reponse: unknown): Lieu[] | null {
  if (!estObjet(reponse)) return null;
  const { results } = reponse;
  if (results === undefined) return [];
  if (!Array.isArray(results)) return null;
  return results.flatMap((resultat: unknown): Lieu[] => {
    if (!estObjet(resultat)) return [];
    if (typeof resultat.feature_code === 'string' && !resultat.feature_code.startsWith('PPL')) return [];
    const lieu = { nom: texte(resultat.name), precision: precisionDe(resultat), latitude: resultat.latitude, longitude: resultat.longitude };
    return estLieuValide(lieu) ? [lieu] : [];
  });
}
