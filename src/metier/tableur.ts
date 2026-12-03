/**
 * Les fichiers tableur (cahier des charges, § 4.9 ; maquette version 17,
 * « Exporter : … » ; D-028) : un fichier « .csv » qui s'ouvre tel quel dans
 * un tableur français. Séparateur point-virgule, virgule décimale, aucun
 * espace entre les milliers (le tableur lirait le nombre comme du texte),
 * dates « 06/07/2026 », heures « 14:05 », et « — » pour une donnée
 * inconnue, comme à l'écran. Le texte est en UTF-8, précédé de la marque
 * qui le dit au tableur (sans elle, Excel lit mal « m³ » et les accents) ;
 * chaque ligne finit par un retour chariot et un saut de ligne (RFC 4180).
 */
import { minutesDuJour } from './calendrier.ts';
import type { Etendue } from './consommation.ts';
import { dateHeureDeLaFerme } from './dates.ts';
import { INCONNU } from './nombres.ts';

const SEPARATEUR = ';';
const FIN_DE_LIGNE = '\r\n';
/** La marque d'ordre des octets, au tout début du fichier : elle dit « UTF-8 » au tableur. */
const MARQUE_UTF8 = '\uFEFF';
/** Ce qui oblige à mettre une cellule entre guillemets : un séparateur, un guillemet, un retour à la ligne. */
const A_PROTEGER = /[;"\r\n]/;
/**
 * Ce qu'un tableur lirait comme le début d'une formule (« =A1 », « +3 »,
 * « @SOMME ») : une note qui commence ainsi est précédée d'une apostrophe et
 * reste du texte, telle que François l'a tapée. Un nombre négatif reste un
 * nombre.
 */
const DEBUT_DE_FORMULE = /^[=+\-@\t\r]/;
const NOMBRE_NEGATIF = /^-\d+(?:,\d+)?$/;

/** Le type du fichier, pour le navigateur. */
export const TYPE_DU_TABLEUR = 'text/csv;charset=utf-8';

/** Un tableau à écrire : le nom du fichier, ses lignes (la première est celle des titres) et le nombre de choses qu'il compte. */
export type Tableur = { nom: string; lignes: string[][]; nombre: number };

/** Une cellule telle qu'écrite dans le fichier : jamais une formule ; entre guillemets, guillemets doublés, si elle en a besoin. */
function cellule(texte: string): string {
  const sansFormule = DEBUT_DE_FORMULE.test(texte) && !NOMBRE_NEGATIF.test(texte) ? `'${texte}` : texte;
  return A_PROTEGER.test(sansFormule) ? `"${sansFormule.replaceAll('"', '""')}"` : sansFormule;
}

/** Une ligne du fichier, sans sa fin de ligne. */
function ligneDuTableur(cellules: readonly string[]): string {
  return cellules.map(cellule).join(SEPARATEUR);
}

/** Le contenu du fichier : la marque UTF-8, puis chaque ligne et sa fin. */
export function ecrireTableur(lignes: readonly (readonly string[])[]): string {
  return `${MARQUE_UTF8}${lignes.map((l) => `${ligneDuTableur(l)}${FIN_DE_LIGNE}`).join('')}`;
}

/** Le début du fichier, tel que la feuille d'export le montre : ses `nombre` premières lignes. */
export function debutDuTableur(lignes: readonly (readonly string[])[], nombre: number): string {
  return lignes.slice(0, nombre).map(ligneDuTableur).join('\n');
}

/** Les façons d'écrire un nombre, gardées : en préparer une prend du temps, et un fichier en écrit des milliers. */
const FORMATS = new Map<string, Intl.NumberFormat>();

function formatDe(decimalesMax: number, decimalesMin: number): Intl.NumberFormat {
  const cle = `${decimalesMax}/${decimalesMin}`;
  let format = FORMATS.get(cle);
  if (!format) {
    format = new Intl.NumberFormat('fr-FR', { useGrouping: false, minimumFractionDigits: decimalesMin, maximumFractionDigits: decimalesMax });
    FORMATS.set(cle, format);
  }
  return format;
}

/**
 * « 1219,004 », « 6,5 », « 0 » ; « — » s'il est inconnu. Au plus
 * `decimalesMax` décimales, et au moins `decimalesMin` (les zéros gardés).
 */
export function nombreDuTableur(valeur: number | null | undefined, decimalesMax: number, decimalesMin = 0): string {
  if (valeur === null || valeur === undefined || !Number.isFinite(valeur)) return INCONNU;
  // Jamais « -0 » : un zéro est un zéro.
  return formatDe(decimalesMax, decimalesMin).format(valeur === 0 ? 0 : valeur);
}

/** « 06/07/2026 » : un jour « 2026-07-06 », comme un tableur français le lit. */
export function dateDuTableur(jour: string): string {
  if (minutesDuJour(jour) === null) throw new Error(`Jour ${jour} illisible`);
  return `${jour.slice(8, 10)}/${jour.slice(5, 7)}/${jour.slice(0, 4)}`;
}

/** « 06/07/2026 07:50 » : une date-heure de la ferme « 2026-07-06T07:50 ». */
export function dateHeureDuTableur(dateHeure: string): string {
  return `${dateDuTableur(dateHeure.slice(0, 10))} ${dateHeure.slice(11, 16)}`;
}

/** « 14:05 » : l'heure d'un instant (millisecondes depuis 1970), à la ferme. */
export function heureDuTableur(instant: number): string {
  return dateHeureDeLaFerme(new Date(instant)).slice(11, 16);
}

/** « arrosages-2026-04-01-au-2026-12-01.csv » : le nom du fichier dit ce qu'il contient et sa période. */
export function nomDuTableur(sujet: string, { du, au }: Etendue): string {
  return `${sujet}-${du}-au-${au}.csv`;
}
