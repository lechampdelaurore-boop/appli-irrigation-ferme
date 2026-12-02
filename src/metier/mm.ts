/**
 * Des mm tapés à la main : ceux d'un arrosage (§ 4.2), le total de la
 * semaine d'une zone et la part d'un jour (§ 4.3). Une seule règle pour tous
 * (AGENTS.md, une règle vit en un seul endroit) : plus grands que 0, au
 * dixième, jusqu'à une borne de bon sens. Rien n'est arrondi en douce : plus
 * d'une décimale est refusé, avec ce qu'il faut écrire.
 */
import { lireNombre } from './nombres.ts';
import { estAuDixieme } from './pluie.ts';

/** Des mm lus, rien (champ vide), ou ce qu'il faut corriger. */
export type LectureDeMm = { ok: true; mm: number | null } | { ok: false; message: string };

/** Lit des mm tapés ; `trop` est le message d'une saisie au-delà de `max`. */
export function lireDesMm(texte: string, max: number, trop: string): LectureDeMm {
  const lecture = lireNombre(texte);
  if (lecture.ok && lecture.valeur === null) return { ok: true, mm: null };
  if (!lecture.ok || lecture.valeur === null || lecture.valeur <= 0) return { ok: false, message: 'Ces mm ne se lisent pas : écrivez un nombre plus grand que 0, par exemple 8 ou 6,5.' };
  if (lecture.valeur > max) return { ok: false, message: trop };
  if (!estAuDixieme(lecture.valeur, max)) return { ok: false, message: 'Écrivez les mm avec une décimale au plus, par exemple 6,5.' };
  return { ok: true, mm: lecture.valeur };
}
