/**
 * Les chiffres tels que François les tape et les lit : virgule décimale (le
 * point est accepté aussi), espaces ignorés, et « — » pour une valeur
 * inconnue, jamais un zéro inventé (AGENTS.md, règles invariantes).
 */

/** Ce qui s'écrit à la place d'une valeur inconnue. */
export const INCONNU = '—';

/** Le résultat de la lecture d'une saisie : un nombre, rien (champ vidé) ou une saisie refusée. */
export type Lecture = { ok: true; valeur: number | null } | { ok: false };

/** Espaces ordinaires, insécables et fines : `\s` les comprend toutes. */
const ESPACES = /\s/g;
const NOMBRE_DECIMAL = /^-?\d+(?:[.,]\d+)?$/;

/** Le vrai signe moins, que l'écran écrit (« −2 °C ») et qu'un clavier peut donner. */
const SIGNE_MOINS = /\u2212/g;

/** Lit une saisie : « 6,5 », « 6.5 », « 1 234,567 », « −2 » ; un champ vide veut dire « inconnu ». */
export function lireNombre(saisie: string): Lecture {
  const texte = saisie.replace(ESPACES, '').replace(SIGNE_MOINS, '-');
  if (texte === '') return { ok: true, valeur: null };
  if (!NOMBRE_DECIMAL.test(texte)) return { ok: false };
  const valeur = Number(texte.replace(',', '.'));
  return Number.isFinite(valeur) ? { ok: true, valeur } : { ok: false };
}

/**
 * Écrit un nombre à la française, avec au plus `decimalesMax` décimales et
 * sans zéro inutile (« 6 », « 6,5 », « 103,125 ») ; « — » s'il est inconnu.
 * Avec `decimalesMin`, les zéros sont gardés jusque-là (« 1 219,000 »).
 */
export function ecrireNombre(valeur: number | null | undefined, decimalesMax = 3, decimalesMin = 0): string {
  if (valeur === null || valeur === undefined || !Number.isFinite(valeur)) return INCONNU;
  return valeur.toLocaleString('fr-FR', { minimumFractionDigits: decimalesMin, maximumFractionDigits: decimalesMax });
}

/** « 1 saisie », « 3 saisies » : le nombre et le mot, accordé (au singulier jusqu'à 1). */
export function pluriel(nombre: number, singulier: string, plurielDuMot: string): string {
  return `${nombre} ${nombre > 1 ? plurielDuMot : singulier}`;
}
