/**
 * Les alertes météo d'après les données gardées (src/metier/alertes.ts ;
 * D-031) : la dernière lecture de la météo, les réglages de la rubrique
 * « Alertes météo » et la purge du circuit d'eau, commune au téléphone et à
 * l'ordinateur. La page Météo les montre ; les réglages disent la purge.
 * Le serveur les calcule par les mêmes fonctions, sur sa base, pour les
 * notifications (serveur/veille.ts, D-035) : la notification dit ce que dit
 * le bandeau.
 */
import { alertesMeteo, COLLECTION_PURGE, estPurgeValide, froidSansCultureCochee, ID_PURGE, type AlerteMeteo, type JourDePrevision, type Purge } from '../metier/alertes.ts';
import { chiffresDuJour, type LectureMeteo } from '../metier/meteo.ts';
import { reglagesDesAlertes } from '../metier/reglages.ts';
import type { Magasin } from './magasin.ts';

/** Ce qui garde les lignes : le magasin de l'appareil, ou le registre du serveur. */
export interface Lignes {
  /** La valeur d'une ligne ; `undefined` si elle n'existe pas ou est effacée. */
  valeur(collection: string, id: string): unknown;
}

/** La purge notée (« Purgé »), tant que le circuit n'est pas remis en eau ; `null` sinon. */
export function purgeNotee(lignes: Lignes): Purge | null {
  const valeur = lignes.valeur(COLLECTION_PURGE, ID_PURGE);
  return estPurgeValide(ID_PURGE, valeur) ? valeur : null;
}

export type AlertesDuJour = { alertes: AlerteMeteo[]; sansCultureCochee: boolean };

/**
 * Les alertes de la dernière lecture, vues d'aujourd'hui. Un jour passé ne
 * compte que s'il était fini à l'heure de la lecture (src/metier/meteo.ts).
 */
export function alertesDeLaLecture(lignes: Lignes, lecture: LectureMeteo, aujourdHui: string): AlertesDuJour {
  const jours = lecture.jours.flatMap((j): JourDePrevision[] => {
    const chiffres = chiffresDuJour(lecture, j.jour, aujourdHui);
    return chiffres ? [{ jour: j.jour, tMinC: chiffres.tMinC, rafalesKmH: chiffres.rafalesKmH }] : [];
  });
  const reglages = reglagesDesAlertes((cle) => lignes.valeur('reglages', cle));
  return {
    alertes: alertesMeteo({ aujourdHui, jours, reglages, purge: purgeNotee(lignes) }),
    sansCultureCochee: froidSansCultureCochee({ aujourdHui, jours, reglages }),
  };
}

/** « Purgé », touché aujourd'hui pour le froid annoncé le jour `jourVise` : le rappel s'éteint jusqu'au prochain épisode, sur les deux appareils. */
export function noterLaPurge(magasin: Magasin, aujourdHui: string, jourVise: string): Promise<void> {
  const purge: Purge = { le: aujourdHui, jourVise };
  return magasin.modifier(COLLECTION_PURGE, ID_PURGE, purge);
}

/** « Circuit remis en eau » : le rappel de purge se rallume. */
export function remettreEnEau(magasin: Magasin): Promise<void> {
  return magasin.effacer(COLLECTION_PURGE, ID_PURGE);
}
