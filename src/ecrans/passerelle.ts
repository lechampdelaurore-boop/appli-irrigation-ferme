/**
 * Appeler la passerelle Android depuis la page (cahier des charges, § 4.2,
 * étage D ; D-023) : Chrome ouvre la passerelle par un lien « intent: », ou,
 * si elle n'est pas installée, rouvre l'appli à son adresse de secours. Le
 * lien part juste après un geste (un toucher sur « Démarrer » ou « Essayer »,
 * un appui long relâché), sinon Chrome le bloque.
 */
import { adresseDeSecours, enIntent } from '../metier/passerelle.ts';

/** Vrai dans le navigateur d'un téléphone Android : la passerelle ne s'installe que là. */
export function surAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

/** Ouvre la passerelle avec ce lien ; `ids` : les minuteurs qu'elle doit recevoir, que l'adresse de secours nommera. */
export function appelerLaPasserelle(lien: string, ids: readonly string[] = []): void {
  location.assign(enIntent(lien, adresseDeSecours(new URL(location.href), ids)));
}
