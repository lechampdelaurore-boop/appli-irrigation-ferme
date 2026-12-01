import type { NomAppareil } from './lignes.ts';

/**
 * Le nom de cet appareil dans les messages (« modifié sur l'ordinateur à
 * 18 h 12 ») : un écran tactile est le téléphone, le reste l'ordinateur
 * (cahier des charges, § 7 : un téléphone et un ordinateur, mêmes données).
 */
export function nomDeCetAppareil(): NomAppareil {
  return matchMedia('(pointer: coarse)').matches ? 'téléphone' : 'ordinateur';
}
