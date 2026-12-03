/**
 * Donner un fichier fait dans l'appli au navigateur, qui l'enregistre avec
 * ses téléchargements : le fichier de toutes les données (§ 7) et les
 * tableurs (§ 4.9, D-028).
 */
import { MILLISECONDES_PAR_MINUTE } from '../metier/temps.ts';

/** Télécharge le fichier ; rend ce qu'il faut en dire à l'écran. */
export function telecharger(contenu: string, type: string, nom: string): string {
  const fichier = new Blob([contenu], { type });
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(fichier);
  lien.download = nom;
  lien.click();
  // Le navigateur a lu le fichier bien avant : la mémoire qu'il occupe est rendue.
  setTimeout(() => URL.revokeObjectURL(lien.href), MILLISECONDES_PAR_MINUTE);
  return `Fichier « ${nom} » prêt : votre navigateur l’enregistre avec vos téléchargements.`;
}
