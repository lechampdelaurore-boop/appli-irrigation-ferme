/**
 * Le lien de l'appli vers la passerelle Android (cahier des charges, § 4.2,
 * étage D ; D-004, D-012, D-023). Son format est un contrat, écrit dans
 * `passerelle-android/README.md` (« Le lien », version 1) et lu par
 * `passerelle-android/…/Lien.kt` : l'appli n'écrit jamais un lien que la
 * passerelle refuserait. Plusieurs minuteurs passent dans un seul lien, car
 * Chrome n'ouvre qu'une appli par appui.
 *
 * Depuis Chrome, le lien part sous la forme « intent: », qui vise la
 * passerelle et donne une page de secours : si la passerelle n'est pas
 * installée, Chrome ouvre cette page, et l'appli le dit.
 */
import type { Sonnerie } from './reglages.ts';
import { MILLISECONDES_PAR_JOUR } from './temps.ts';

const SCHEMA = 'irrigation-ferme';
/** L'identifiant Android de la passerelle (passerelle-android/app/build.gradle.kts). */
const PAQUET = 'io.github.lechampdelaurore_boop.passerelle';
const VERSION_DU_LIEN = '1';
/** Les règles de Lien.kt : identifiant, nombre de minuteurs, nom, fin à moins de 24 heures. */
const ID_VALIDE = /^[A-Za-z0-9_-]{1,64}$/;
const MINUTEURS_MAX = 50;
const NOM_LONGUEUR_MAX = 60;
const FIN_LA_PLUS_LOINTAINE_MS = MILLISECONDES_PAR_JOUR;
/** Les caractères de contrôle ISO, que la passerelle ôte d'un nom (Char.isISOControl). */
// eslint-disable-next-line no-control-regex -- ce sont eux qu'on cherche
const CARACTERES_DE_CONTROLE = /[\u0000-\u001f\u007f-\u009f]/g;

/** Ce que la passerelle peut faire sonner : l'Horloge, ou elle-même. */
export type SonnerieDeLaPasserelle = Exclude<Sonnerie, 'sans-passerelle'>;

/** Un minuteur confié à la passerelle : son identifiant (celui de l'arrosage), sa fin et le nom de la zone. */
export type MinuteurDeLaPasserelle = { id: string; fin: number; nom: string };

const encoder = (texte: string) => encodeURIComponent(texte);

/** Des identifiants que la passerelle accepte : bien formés, sans doublon, 50 au plus. */
function identifiantsValides(ids: readonly string[]): boolean {
  return ids.length > 0 && ids.length <= MINUTEURS_MAX && ids.every((id) => ID_VALIDE.test(id)) && new Set(ids).size === ids.length;
}

/**
 * « irrigation-ferme://minuteur?v=1&id=…&fin=…&nom=B1%20nord&sonnerie=horloge » ;
 * `null` si un minuteur n'entre pas dans le contrat (fin passée ou à plus de
 * 24 heures, nom trop long) : la passerelle le refuserait sans rien régler.
 */
export function lienMinuteur(minuteurs: readonly MinuteurDeLaPasserelle[], sonnerie: SonnerieDeLaPasserelle, maintenant: number): string | null {
  if (!identifiantsValides(minuteurs.map((m) => m.id))) return null;
  const nomsPropres = minuteurs.map((m) => m.nom.replace(CARACTERES_DE_CONTROLE, '').trim());
  if (nomsPropres.some((nom) => nom.length > NOM_LONGUEUR_MAX)) return null;
  if (minuteurs.some((m) => !Number.isSafeInteger(m.fin) || m.fin <= maintenant || m.fin - maintenant > FIN_LA_PLUS_LOINTAINE_MS)) return null;
  const parametres = minuteurs.map((m, rang) => `&id=${encoder(m.id)}&fin=${m.fin}&nom=${encoder(nomsPropres[rang] ?? '')}`).join('');
  return `${SCHEMA}://minuteur?v=${VERSION_DU_LIEN}${parametres}&sonnerie=${sonnerie}`;
}

/** « irrigation-ferme://arreter?v=1&id=…&id=… » ; `null` pour des identifiants que la passerelle refuserait. */
export function lienArreter(ids: readonly string[]): string | null {
  if (!identifiantsValides(ids)) return null;
  return `${SCHEMA}://arreter?v=${VERSION_DU_LIEN}${ids.map((id) => `&id=${encoder(id)}`).join('')}`;
}

/**
 * Le même lien sous la forme « intent: » de Chrome sur Android : il vise la
 * passerelle, et Chrome ouvre `secours` (une adresse de l'appli) si elle
 * n'est pas installée.
 */
export function enIntent(lien: string, secours: string): string {
  const prefixe = `${SCHEMA}://`;
  if (!lien.startsWith(prefixe)) throw new Error('Lien de passerelle attendu');
  return `intent://${lien.slice(prefixe.length)}#Intent;scheme=${SCHEMA};package=${PAQUET};S.browser_fallback_url=${encoder(secours)};end`;
}

/** Le paramètre de l'adresse de secours : la passerelle n'a pas répondu, elle n'est pas installée. */
const PARAMETRE_ABSENTE = 'passerelle';
const VALEUR_ABSENTE = 'absente';

/**
 * L'adresse de secours : la page de l'appli, qui saura quels minuteurs la
 * passerelle n'a pas reçus (`ids`, ceux d'un départ ; aucun pour un arrêt ou
 * un essai).
 */
export function adresseDeSecours(page: URL, ids: readonly string[] = []): string {
  const adresse = new URL(page.pathname, page.origin);
  adresse.searchParams.set(PARAMETRE_ABSENTE, VALEUR_ABSENTE);
  for (const id of ids) adresse.searchParams.append('id', id);
  return adresse.href;
}

/** Ce que dit une adresse de secours ouverte par Chrome : les minuteurs non reçus, ou `null` pour une adresse ordinaire. */
export function lireLeSecours(adresse: URL): { ids: string[] } | null {
  if (adresse.searchParams.get(PARAMETRE_ABSENTE) !== VALEUR_ABSENTE) return null;
  return { ids: adresse.searchParams.getAll('id').filter((id) => ID_VALIDE.test(id)) };
}
