/**
 * Les semaines telles qu'elles s'affichent, la semaine suivante et la
 * reprise automatique, gardées dans l'appareil (src/metier/semaines.ts ;
 * cahier des charges, § 4.5 et § 4.5 bis ; D-027).
 *
 * Réglage allumé (par défaut), une semaine à venir encore vierge (ni zone
 * cochée, ni marque) montre en aperçu la reprise de la dernière semaine
 * remplie, recalculée tant qu'on n'y touche pas. Elle est enregistrée au
 * premier geste sur elle, ou quand elle commence : la semaine en cours
 * est enregistrée dès que l'appareil a échangé avec le serveur (ou qu'il
 * n'y en a pas), pour ne jamais écraser ce que l'autre appareil aurait
 * déjà enregistré. Une semaine qui a des zones ou une marque n'est jamais
 * reprise.
 */
import { ajouterJours, JOURS_PAR_SEMAINE, lundiDe } from '../metier/calendrier.ts';
import { arrosagesParLigne, COLLECTION_COCHES, estCocheValide, etatsDeLaSemaine, type Coche, type LigneEtEtat } from '../metier/cases.ts';
import { jourEnChiffres } from '../metier/dates.ts';
import { aDesJours, COLLECTION_PLANNING, estPlanValide, lireIdDuPlan, type PlanDeZone, type PlanningDeLaSemaine } from '../metier/planning.ts';
import { CLE_REPRISE_AUTO, FACONS, valeurDuReglage } from '../metier/reglages.ts';
import {
  aDesZones,
  ajouterA,
  coteActuel,
  COLLECTION_SEMAINES,
  estMarqueValide,
  jourDeReference,
  recopier,
  SEMAINES_EN_ARRIERE,
  type MarqueDeSemaine,
  type Recopie,
} from '../metier/semaines.ts';
import { BLOCS_B, type Cote } from '../metier/zones.ts';
import { arrosagesGardes } from './arrosages.ts';
import type { LecteurDeLignes } from './lignes.ts';
import type { Magasin } from './magasin.ts';
import { ecrirePlan, planningGarde } from './planning.ts';

/** Les cases cochées à la main, par identifiant de ligne. */
export function cochesGardees(magasin: LecteurDeLignes): Map<string, Coche> {
  const coches = new Map<string, Coche>();
  for (const { id, valeur } of magasin.lignes(COLLECTION_COCHES)) if (estCocheValide(id, valeur)) coches.set(id, valeur);
  return coches;
}

/** Une semaine telle qu'elle s'affiche : son planning, ses lignes et où elles en sont, sa marque, et la semaine qu'elle reprend si c'est un aperçu. */
export type SemaineAffichee = {
  lundi: string;
  planning: PlanningDeLaSemaine;
  lignes: LigneEtEtat[];
  marque: MarqueDeSemaine | null;
  /** Le lundi de la semaine reprise, tant que la reprise n'est qu'un aperçu ; `null` pour une semaine enregistrée. */
  apercuDe: string | null;
};

/** Ce qu'une lecture des semaines partage : l'heure, les données lues une fois, et les semaines déjà calculées. */
type Lecture = {
  magasin: LecteurDeLignes;
  aujourdHui: string;
  maintenant: number;
  reprise: boolean;
  parLigne: ReturnType<typeof arrosagesParLigne>;
  coches: Map<string, Coche>;
  remplies: Set<string>;
  deja: Map<string, SemaineAffichee>;
};

/** Les lundis des semaines gardées qui ont au moins un jour prévu. */
function lundisRemplis(magasin: LecteurDeLignes): Set<string> {
  const lundis = new Set<string>();
  for (const { id, valeur } of magasin.lignes(COLLECTION_PLANNING)) {
    if (!estPlanValide(id, valeur) || !valeur.jours.some((jour) => jour !== false)) continue;
    const cle = lireIdDuPlan(id);
    if (cle) lundis.add(cle.lundi);
  }
  return lundis;
}

function marqueGardee(magasin: LecteurDeLignes, lundi: string): MarqueDeSemaine | null {
  const valeur = magasin.valeur(COLLECTION_SEMAINES, lundi);
  return estMarqueValide(lundi, valeur) ? valeur : null;
}

function lecture(magasin: LecteurDeLignes, maintenant: number): Lecture {
  return {
    magasin,
    aujourdHui: jourEnChiffres(new Date(maintenant)),
    maintenant,
    reprise: valeurDuReglage(CLE_REPRISE_AUTO, (cle) => magasin.valeur('reglages', cle)) === true,
    parLigne: arrosagesParLigne(arrosagesGardes(magasin)),
    coches: cochesGardees(magasin),
    remplies: lundisRemplis(magasin),
    deja: new Map(),
  };
}

function affichee(l: Lecture, lundi: string): SemaineAffichee {
  const deja = l.deja.get(lundi);
  if (deja) return deja;
  const gardee = planningGarde(l.magasin, lundi);
  const marque = marqueGardee(l.magasin, lundi);
  let planning = gardee;
  let apercuDe: string | null = null;
  if (l.reprise && marque === null && !aDesZones(gardee) && lundi >= lundiDe(l.aujourdHui)) {
    const source = derniereRemplie(l, lundi);
    if (source) {
      planning = recopier(source.planning, source.lignes, jourDeReference(source.lundi, l.aujourdHui), false).planning;
      apercuDe = source.lundi;
    }
  }
  const semaine = { lundi, planning, lignes: etatsDeLaSemaine(planning, lundi, l.parLigne, l.coches, l.maintenant), marque, apercuDe };
  l.deja.set(lundi, semaine);
  return semaine;
}

/** La dernière semaine remplie avant `lundi`, telle qu'elle s'affiche (une semaine à venir peut l'être en aperçu). */
function derniereRemplie(l: Lecture, lundi: string): SemaineAffichee | null {
  const courant = lundiDe(l.aujourdHui);
  for (let n = 1; n <= SEMAINES_EN_ARRIERE; n += 1) {
    const avant = ajouterJours(lundi, -n * JOURS_PAR_SEMAINE);
    if (avant >= courant) {
      const semaine = affichee(l, avant);
      if (aDesJours(semaine.planning)) return semaine;
    } else if (l.remplies.has(avant)) {
      return affichee(l, avant);
    }
  }
  return null;
}

/** Une semaine, nommée par son lundi, telle qu'elle s'affiche. */
export function semaineAffichee(magasin: LecteurDeLignes, lundi: string, maintenant: number): SemaineAffichee {
  return affichee(lecture(magasin, maintenant), lundi);
}

/** Les lignes d'une semaine (nommée par son lundi) et où elles en sont, d'après le planning affiché, les minuteurs et les cases gardés. */
export function lignesDeLaSemaine(magasin: LecteurDeLignes, lundi: string, maintenant: number): LigneEtEtat[] {
  return semaineAffichee(magasin, lundi, maintenant).lignes;
}

/** Les lignes de plusieurs semaines, lues ensemble (dans l'appareil, ou au serveur pour le rappel du soir, D-039). */
export function lignesDesSemaines(magasin: LecteurDeLignes, lundis: Iterable<string>, maintenant: number): LigneEtEtat[] {
  const l = lecture(magasin, maintenant);
  return [...lundis].flatMap((lundi) => affichee(l, lundi).lignes);
}

/** Vrai pour un plan identique : rien à réécrire. */
const memePlan = (a: PlanDeZone | undefined, b: PlanDeZone) => a !== undefined && a.mm === b.mm && a.jours.every((jour, i) => jour === b.jours[i]);

/** Écrit le planning d'une semaine à la place de `avant` : les zones en trop sont décochées, les autres écrites si elles changent. */
function remplacerLePlanning(magasin: Magasin, lundi: string, avant: PlanningDeLaSemaine, apres: PlanningDeLaSemaine): Promise<void>[] {
  return FACONS.flatMap((facon) => [
    ...[...avant[facon].keys()].filter((zone) => !apres[facon].has(zone)).map((zone) => ecrirePlan(magasin, lundi, facon, zone, null)),
    ...[...apres[facon]].filter(([zone, plan]) => !memePlan(avant[facon].get(zone), plan)).map(([zone, plan]) => ecrirePlan(magasin, lundi, facon, zone, plan)),
  ]);
}

function ecrireMarque(magasin: Magasin, lundi: string, marque: MarqueDeSemaine | null): Promise<void> {
  return marque === null ? magasin.effacer(COLLECTION_SEMAINES, lundi) : magasin.modifier(COLLECTION_SEMAINES, lundi, marque);
}

/** Enregistre une semaine en aperçu : son planning et sa marque (§ 4.5 bis). */
async function enregistrer(magasin: Magasin, semaine: SemaineAffichee): Promise<void> {
  if (semaine.apercuDe === null) return;
  const ecritures = remplacerLePlanning(magasin, semaine.lundi, planningGarde(magasin, semaine.lundi), semaine.planning);
  ecritures.push(ecrireMarque(magasin, semaine.lundi, { reprise: semaine.apercuDe }));
  await Promise.all(ecritures);
}

/**
 * Avant un geste sur une ligne d'une semaine (une case, un départ) : si la
 * semaine n'est qu'un aperçu, elle est d'abord enregistrée (§ 4.5 bis).
 */
export function avantUnGeste(magasin: Magasin, lundi: string, maintenant: number = Date.now()): Promise<void> {
  return enregistrer(magasin, semaineAffichee(magasin, lundi, maintenant));
}

/**
 * Avant de changer le planning d'une semaine : un aperçu est d'abord
 * enregistré ; une semaine sans marque reçoit la sienne (faite à la main),
 * pour ne plus jamais être reprise, même vidée ensuite.
 */
export function avantDeChangerLePlanning(magasin: Magasin, lundi: string, maintenant: number = Date.now()): Promise<void> {
  const semaine = semaineAffichee(magasin, lundi, maintenant);
  if (semaine.apercuDe !== null) return enregistrer(magasin, semaine);
  return semaine.marque === null ? ecrireMarque(magasin, lundi, { reprise: null }) : Promise.resolve();
}

/**
 * Le lundi à 0 h (§ 4.5 bis) : la semaine en cours, si elle n'est qu'un
 * aperçu, est enregistrée. À n'appeler qu'une fois les données de l'autre
 * appareil reçues (ou sans serveur). Rend vrai si elle l'a été.
 */
export async function enregistrerLaSemaineEnCours(magasin: Magasin, maintenant: number): Promise<boolean> {
  const semaine = semaineAffichee(magasin, lundiDe(jourEnChiffres(new Date(maintenant))), maintenant);
  if (semaine.apercuDe === null) return false;
  await enregistrer(magasin, semaine);
  return true;
}

/** « Vider cette semaine » (maquette) : l'aperçu est abandonné, la semaine reste vide. */
export function viderLaSemaine(magasin: Magasin, lundi: string): Promise<void> {
  return ecrireMarque(magasin, lundi, { reprise: null });
}

/** Ce qu'un « Annuler » remet : le planning gardé d'une semaine et sa marque, avant le geste. */
export type Annulation = { lundi: string; planning: PlanningDeLaSemaine; marque: MarqueDeSemaine | null };

/** La recopie d'une semaine sur la suivante, avant de l'écrire : ce qu'elle donne, et si la semaine suivante est déjà remplie. */
export type RecopiePreparee = { recopie: Recopie; vers: string; suivanteRemplie: boolean };

/** Prépare « Tout remettre pour la semaine suivante » (§ 4.5), depuis la semaine telle qu'elle s'affiche. */
export function preparerLaRecopie(magasin: Magasin, lundi: string, garderLesJours: boolean, maintenant: number): RecopiePreparee {
  const l = lecture(magasin, maintenant);
  const source = affichee(l, lundi);
  const vers = ajouterJours(lundi, JOURS_PAR_SEMAINE);
  const suivante = affichee(l, vers);
  return {
    recopie: recopier(source.planning, source.lignes, jourDeReference(lundi, l.aujourdHui), garderLesJours),
    vers,
    suivanteRemplie: suivante.apercuDe === null && aDesJours(suivante.planning),
  };
}

/** Écrit une semaine faite à la main (recopiée ou reprise d'un bouton) ; rend de quoi l'annuler. */
async function ecrireALaMain(magasin: Magasin, lundi: string, planning: PlanningDeLaSemaine): Promise<Annulation> {
  const avant = planningGarde(magasin, lundi);
  const annulation = { lundi, planning: avant, marque: marqueGardee(magasin, lundi) };
  const ecritures = remplacerLePlanning(magasin, lundi, avant, planning);
  ecritures.push(ecrireMarque(magasin, lundi, { reprise: null }));
  await Promise.all(ecritures);
  return annulation;
}

/**
 * « Tout remettre pour la semaine suivante » (§ 4.5) : « Remplacer » met la
 * recopie à la place de la semaine suivante ; « Ajouter » l'y ajoute, sans
 * doubler une zone déjà prévue le même jour.
 */
export function recopierSurLaSuivante(magasin: Magasin, preparee: RecopiePreparee, ajouter: boolean): Promise<Annulation> {
  const planning = ajouter && preparee.suivanteRemplie ? ajouterA(planningGarde(magasin, preparee.vers), preparee.recopie.planning) : preparee.recopie.planning;
  return ecrireALaMain(magasin, preparee.vers, planning);
}

/** « Reprendre la dernière semaine remplie » (§ 4.5) : sur une semaine vide, après une semaine sautée. `null` : aucune avant elle. */
export async function reprendreLaDerniereRemplie(magasin: Magasin, lundi: string, maintenant: number): Promise<{ depuis: string; lignes: number; annulation: Annulation } | null> {
  const l = lecture(magasin, maintenant);
  const source = derniereRemplie(l, lundi);
  if (!source) return null;
  const recopie = recopier(source.planning, source.lignes, jourDeReference(source.lundi, l.aujourdHui), false);
  return { depuis: source.lundi, lignes: recopie.lignes, annulation: await ecrireALaMain(magasin, lundi, recopie.planning) };
}

/** « Annuler » : la semaine retrouve son planning et sa marque d'avant. */
export async function annuler(magasin: Magasin, annulation: Annulation): Promise<void> {
  const ecritures = remplacerLePlanning(magasin, annulation.lundi, planningGarde(magasin, annulation.lundi), annulation.planning);
  ecritures.push(ecrireMarque(magasin, annulation.lundi, annulation.marque));
  await Promise.all(ecritures);
}

/**
 * Où est la ligne de chaque bloc aujourd'hui (§ 4.5, « Ligne au nord ») :
 * la dernière moitié arrosée, cette semaine ou les précédentes, sinon la
 * première prévue cette semaine. Un bloc absent : on ne sait pas.
 */
export function ouSontLesLignes(magasin: Magasin, maintenant: number): Map<string, Cote> {
  const l = lecture(magasin, maintenant);
  const courant = lundiDe(l.aujourdHui);
  const lignes = [...affichee(l, courant).lignes];
  for (let n = 1; n <= SEMAINES_EN_ARRIERE; n += 1) {
    const lundi = ajouterJours(courant, -n * JOURS_PAR_SEMAINE);
    if (l.remplies.has(lundi)) lignes.push(...affichee(l, lundi).lignes);
  }
  const cotes = new Map<string, Cote>();
  for (const bloc of BLOCS_B) {
    const cote = coteActuel(bloc, lignes, l.aujourdHui);
    if (cote) cotes.set(bloc, cote);
  }
  return cotes;
}
