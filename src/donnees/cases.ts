/**
 * Les cases « fait » gardées dans l'appareil (src/metier/cases.ts ; D-025,
 * D-026) : lire les lignes d'une semaine et où elles en sont, et les cartes
 * d'aujourd'hui ; cocher à la main, cocher la ligne prévue un autre jour,
 * décocher ; au programmateur, « Pas fait », « Faire de jour cette fois »
 * et « Remettre de nuit ». Chaque geste part au serveur comme toute saisie
 * (§ 7) : le téléphone et l'ordinateur ont les mêmes cases.
 */
import { COLLECTION_ARROSAGES, etatDe, lireDeuxLignes, type ArrosageRange } from '../metier/arrosages.ts';
import { ajouterJours, lundiDe } from '../metier/calendrier.ts';
import { arrosagesParLigne, cocheDeLaLigne, COLLECTION_COCHES, journee, lireIdDeLaLigne, type Coche, type Journee, type Ligne, type LigneEtEtat } from '../metier/cases.ts';
import { jourEnChiffres } from '../metier/dates.ts';
import { arrosagesGardes, lecteurDesReglages } from './arrosages.ts';
import type { LecteurDeLignes } from './lignes.ts';
import type { Magasin } from './magasin.ts';
import { avantUnGeste, cochesGardees, lignesDesSemaines, ouSontLesLignes } from './semaines.ts';

/** Avant une case : la semaine de la ligne, si elle n'est qu'un aperçu de reprise, est enregistrée d'abord (§ 4.5 bis, D-027). */
const semaineDe = (magasin: Magasin, ligne: Ligne) => avantUnGeste(magasin, lundiDe(ligne.jour));

/**
 * Les cartes d'aujourd'hui (§ 4.2 bis, § 4.4) : d'après les lignes de la
 * semaine d'aujourd'hui, de la veille (le dimanche, pour le lundi matin), et
 * des lignes renvoyées à un soir ou passées de jour hier ou cette semaine,
 * de quelque semaine qu'elles soient. Le serveur lit ainsi la liste du soir
 * pour le rappel du soir (D-039).
 */
export function journeeGardee(magasin: LecteurDeLignes, aujourdHui: string, maintenant: number): Journee {
  const veille = ajouterJours(aujourdHui, -1);
  const lundis = new Set([lundiDe(aujourdHui), lundiDe(veille)]);
  for (const [id, coche] of cochesGardees(magasin)) {
    const quand = coche.etat === 'pas-fait' ? coche.au : coche.etat === 'de-jour' ? coche.le : null;
    const jour = lireIdDeLaLigne(id)?.jour;
    if (jour && quand !== null && (quand === veille || lundiDe(quand) === lundiDe(aujourdHui))) lundis.add(lundiDe(jour));
  }
  return journee(lignesDesSemaines(magasin, lundis, maintenant), aujourdHui);
}

/** Les arrosages au minuteur d'une ligne. */
export function arrosagesDeLaLigne(magasin: Magasin, ligne: Ligne): ArrosageRange[] {
  return arrosagesParLigne(arrosagesGardes(magasin)).get(ligne.id) ?? [];
}

/** Cocher une ligne : arrosée telle que prévue ; une ligne en partie garde les mm du minuteur et se complète jusqu'au prévu (§ 4.4). */
export async function cocher(magasin: Magasin, l: LigneEtEtat): Promise<void> {
  await semaineDe(magasin, l.ligne);
  await magasin.modifier(COLLECTION_COCHES, l.ligne.id, cocheDeLaLigne(l.ligne, l.etat));
}

/** Cocher la ligne prévue un autre jour : la zone a été arrosée hors planning le jour `le`, dans la même semaine (§ 4.4). */
export async function cocherUnAutreJour(magasin: Magasin, ligne: Ligne, le: string): Promise<void> {
  const coche: Coche = { etat: 'fait-un-autre-jour', le };
  await semaineDe(magasin, ligne);
  await magasin.modifier(COLLECTION_COCHES, ligne.id, coche);
}

/** « Tout fait comme prévu » (§ 4.2 bis) : chaque ligne de la nuit dernière est cochée, arrosée telle que prévue. */
export async function toutFaitCommePrevu(magasin: Magasin, lignes: readonly LigneEtEtat[]): Promise<void> {
  await Promise.all(lignes.map((l) => cocher(magasin, l)));
}

/** « Pas fait » (§ 4.2 bis) : la ligne n'a pas été arrosée cette nuit ; elle revient dans la liste de ce soir. */
export async function pasFaitCetteNuit(magasin: Magasin, ligne: Ligne, aujourdHui: string): Promise<void> {
  const coche: Coche = { etat: 'pas-fait', au: aujourdHui };
  await semaineDe(magasin, ligne);
  await magasin.modifier(COLLECTION_COCHES, ligne.id, coche);
}

/** « Faire de jour cette fois » (§ 4.2 bis) : la ligne sort de la liste du soir et se fait aujourd'hui au minuteur, avec son alarme. */
export async function faireDeJour(magasin: Magasin, ligne: Ligne, aujourdHui: string): Promise<void> {
  const coche: Coche = { etat: 'de-jour', le: aujourdHui };
  await semaineDe(magasin, ligne);
  await magasin.modifier(COLLECTION_COCHES, ligne.id, coche);
}

/** « Remettre de nuit » : la ligne revient dans la liste de ce soir ; celle d'un jour passé y revient comme une ligne reportée. */
export function remettreDeNuit(magasin: Magasin, ligne: Ligne, aujourdHui: string): Promise<void> {
  if (ligne.jour < aujourdHui) return pasFaitCetteNuit(magasin, ligne, aujourdHui);
  return magasin.effacer(COLLECTION_COCHES, ligne.id);
}

/**
 * Décocher une ligne : sa case est effacée, et les mm notés par ses
 * minuteurs avec, une fois la question posée (§ 4.4, « Décocher une ligne
 * remplie par un minuteur demande confirmation »). Un minuteur qui tourne
 * n'est jamais effacé.
 */
export async function decocher(magasin: Magasin, ligne: Ligne, maintenant: number): Promise<void> {
  const finis = arrosagesDeLaLigne(magasin, ligne).filter((r) => etatDe(r.arrosage, maintenant) !== 'en-cours');
  const effacements = finis.map((r) => magasin.effacer(COLLECTION_ARROSAGES, r.id));
  if (magasin.valeur(COLLECTION_COCHES, ligne.id) !== undefined) effacements.push(magasin.effacer(COLLECTION_COCHES, ligne.id));
  await Promise.all(effacements);
}

/**
 * « Votre ligne est au nord : commencez par B1 nord ? » (§ 4.5, maquette) :
 * avant de démarrer de jour une moitié de bloc à l'aspersion, la ligne du
 * jour de l'autre moitié, quand la ligne d'aspersion est restée de ce côté
 * et que cette ligne reste à faire. `null` : rien à dire (deux lignes dans
 * ce bloc, ligne déjà de ce côté, rien à faire de l'autre côté aujourd'hui).
 */
export function autreMoitieDAbord(magasin: Magasin, ligne: Ligne, maintenant: number): LigneEtEtat | null {
  const { zone } = ligne;
  if (ligne.facon !== 'aspersion' || zone.cote === undefined || lireDeuxLignes(lecteurDesReglages(magasin))(zone.bloc)) return null;
  const cote = ouSontLesLignes(magasin, maintenant).get(zone.bloc);
  if (cote === undefined || cote === zone.cote) return null;
  const { aspersionDeJour } = journeeGardee(magasin, jourEnChiffres(new Date(maintenant)), maintenant);
  return aspersionDeJour.find((l) => l.ligne.zone.bloc === zone.bloc && l.ligne.zone.cote === cote && (l.etat.quoi === 'a-faire' || l.etat.quoi === 'en-partie')) ?? null;
}
