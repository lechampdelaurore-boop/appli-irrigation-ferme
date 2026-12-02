/**
 * Les cases « fait » du planning (cahier des charges, § 4.4, § 4.2 points 1
 * et 3, § 4.2 ter ; maquette version 17 ; D-025). Chaque ligne du planning
 * (une zone, une façon d'arroser, un jour) porte deux chiffres : le prévu,
 * sa part du total de la semaine (src/metier/planning.ts), et l'arrosé.
 *
 * L'arrosé se calcule à partir des arrosages au minuteur de cette zone, de
 * cette façon, commencés ce jour-là (src/metier/arrosages.ts) : rien n'est
 * écrit à la fin d'un minuteur. Allé au bout, il coche sa ligne tout seul,
 * même appli fermée ; arrêté plus tôt, la ligne est « en partie » et c'est
 * François qui la coche, ou qui démarre le reste. Ce qui n'est pas un
 * minuteur se coche à la main : la case cochée est une ligne de données
 * (collection `coches`), qui garde les mm notés à la main.
 *
 * - Cocher = « arrosé tel que prévu » : une ligne en partie garde les mm du
 *   minuteur et se complète jusqu'au prévu.
 * - Une zone arrosée hors planning un autre jour de la semaine peut cocher
 *   la ligne de son jour prévu (« fait mardi 1er, hors planning »).
 * - Décocher une ligne remplie par un minuteur efface ses arrosages, après
 *   confirmation (src/donnees/cases.ts).
 *
 * Ce fichier est la seule source de ces règles : l'appli, le serveur et le
 * fichier de sauvegarde valident les cases par les mêmes fonctions.
 */
import { doseProposee, etatDe, jourDeLArrosage, mmArroses, type Arrosage, type ArrosageRange, type ZoneSuivante } from './arrosages.ts';
import { estJour, lundiDe } from './calendrier.ts';
import { DIXIEMES_PAR_MM, estAuDixieme } from './pluie.ts';
import { estDeNuit, joursDeLaSemaine, lignesDuJour, type PlanningDeLaSemaine } from './planning.ts';
import { DOSE_MM_MAX, FACONS, type Facon } from './reglages.ts';
import { zoneParId, type Zone } from './zones.ts';

/** Une case cochée par ligne du planning ; son identifiant est celui de la ligne. */
export const COLLECTION_COCHES = 'coches';

/**
 * Une case cochée à la main. `fait` : arrosé tel que prévu ; `mm`, les mm
 * notés à la main, en plus de ceux du minuteur (le prévu entier sans
 * minuteur, le reste jusqu'au prévu pour une ligne en partie ; `null` si le
 * prévu n'était pas connu). `fait-un-autre-jour` : la zone a été arrosée
 * hors planning un autre jour de la même semaine, le jour `le`.
 */
export type Coche = { etat: 'fait'; mm: number | null } | { etat: 'fait-un-autre-jour'; le: string };

/** Une ligne du planning : une zone, une façon, un jour, et sa part prévue (`null` tant que le total de la semaine n'est pas noté). */
export type Ligne = { id: string; jour: string; facon: Facon; zone: Zone; prevu: number | null };

const enDixiemes = (mm: number) => Math.round(mm * DIXIEMES_PAR_MM);
const enMm = (dixiemes: number) => dixiemes / DIXIEMES_PAR_MM;

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** L'identifiant d'une ligne du planning, et de sa case : le jour, la façon et la zone (« 2026-12-02.aspersion.B1n »). */
export function idDeLaLigne(jour: string, facon: Facon, zone: string): string {
  return `${jour}.${facon}.${zone}`;
}

/** Relit l'identifiant d'une ligne ; `null` s'il est mal formé. */
export function lireIdDeLaLigne(id: string): { jour: string; facon: Facon; zone: Zone } | null {
  const [jour, facon, idZone, ...reste] = id.split('.');
  if (reste.length > 0 || !estJour(jour) || idZone === undefined || !(FACONS as readonly unknown[]).includes(facon)) return null;
  const zone = zoneParId(idZone);
  return zone ? { jour, facon: facon as Facon, zone } : null;
}

/** Vrai pour une case bien formée (la même règle pour l'appli, le serveur et le fichier de sauvegarde). */
export function estCocheValide(id: string, valeur: unknown): valeur is Coche {
  const cle = lireIdDeLaLigne(id);
  if (!cle || !estObjet(valeur)) return false;
  const cles = Object.keys(valeur).sort().join();
  if (valeur.etat === 'fait') return cles === 'etat,mm' && (valeur.mm === null || estAuDixieme(valeur.mm, DOSE_MM_MAX));
  if (valeur.etat !== 'fait-un-autre-jour' || cles !== 'etat,le') return false;
  return estJour(valeur.le) && valeur.le !== cle.jour && lundiDe(valeur.le) === lundiDe(cle.jour);
}

/** Les lignes d'un jour de la semaine (`lundi`), dans l'ordre du planning : l'aspersion, puis le goutte-à-goutte, dans l'ordre des zones. */
export function lignesDe(planning: PlanningDeLaSemaine, lundi: string, jour: string): Ligne[] {
  const index = joursDeLaSemaine(lundi).indexOf(jour);
  if (index < 0) return [];
  return lignesDuJour(planning, index).map((l) => ({ id: idDeLaLigne(jour, l.facon, l.zone.id), jour, facon: l.facon, zone: l.zone, prevu: l.mm }));
}

/** Les arrosages au minuteur rangés par ligne : leur jour (celui du départ, sauf jour noté, D-025), leur façon et leur zone. */
export function arrosagesParLigne(tous: readonly ArrosageRange[]): Map<string, ArrosageRange[]> {
  const parLigne = new Map<string, ArrosageRange[]>();
  for (const r of [...tous].sort((a, b) => a.arrosage.debut - b.arrosage.debut)) {
    const id = idDeLaLigne(jourDeLArrosage(r.arrosage), r.arrosage.facon, r.arrosage.zone);
    parLigne.set(id, [...(parLigne.get(id) ?? []), r]);
  }
  return parLigne;
}

/** Comment une ligne a été faite : au minuteur, cochée à la main, les deux (une ligne en partie complétée), ou un autre jour. */
type CommentFait = 'minuteur' | 'main' | 'minuteur-et-main' | 'un-autre-jour';

/** Où en est une ligne. `arroseMm` : les mm arrosés, minuteur et main ; `null` s'ils ne sont pas connus. */
export type EtatDeLaLigne =
  | { quoi: 'a-faire' }
  | { quoi: 'en-cours'; arrosage: ArrosageRange }
  | { quoi: 'en-partie'; arroseMm: number; resteMm: number | null }
  | { quoi: 'fait'; comment: CommentFait; arroseMm: number | null; le: string | null };

/** Une ligne et où elle en est. */
export type LigneEtEtat = { ligne: Ligne; etat: EtatDeLaLigne };

/**
 * Où en est une ligne, d'après ses arrosages au minuteur et sa case (§ 4.4) :
 * un minuteur en cours la montre « en cours » ; une case cochée la dit
 * faite ; un minuteur allé au bout aussi ; arrêtés plus tôt, la ligne est
 * « en partie », avec ce qui reste jusqu'au prévu.
 */
export function etatDeLaLigne(ligne: Ligne, arrosages: readonly ArrosageRange[], coche: Coche | undefined, maintenant: number): EtatDeLaLigne {
  const enCours = arrosages.find((r) => etatDe(r.arrosage, maintenant) === 'en-cours');
  if (enCours) return { quoi: 'en-cours', arrosage: enCours };
  if (coche?.etat === 'fait-un-autre-jour') return { quoi: 'fait', comment: 'un-autre-jour', arroseMm: null, le: coche.le };
  const auMinuteur = enMm(arrosages.reduce((somme, r) => somme + enDixiemes(mmArroses(r.arrosage, maintenant) ?? 0), 0));
  if (coche?.etat === 'fait') {
    if (arrosages.length === 0) return { quoi: 'fait', comment: 'main', arroseMm: coche.mm, le: null };
    return { quoi: 'fait', comment: 'minuteur-et-main', arroseMm: enMm(enDixiemes(auMinuteur) + enDixiemes(coche.mm ?? 0)), le: null };
  }
  if (arrosages.some((r) => etatDe(r.arrosage, maintenant) === 'fini')) return { quoi: 'fait', comment: 'minuteur', arroseMm: auMinuteur, le: null };
  if (arrosages.length > 0) {
    const resteMm = ligne.prevu === null ? null : enMm(Math.max(0, enDixiemes(ligne.prevu) - enDixiemes(auMinuteur)));
    return { quoi: 'en-partie', arroseMm: auMinuteur, resteMm };
  }
  return { quoi: 'a-faire' };
}

/** Les lignes de toute une semaine et où elles en sont. */
export function etatsDeLaSemaine(
  planning: PlanningDeLaSemaine,
  lundi: string,
  parLigne: ReadonlyMap<string, readonly ArrosageRange[]>,
  coches: ReadonlyMap<string, Coche>,
  maintenant: number,
): LigneEtEtat[] {
  return joursDeLaSemaine(lundi).flatMap((jour) =>
    lignesDe(planning, lundi, jour).map((ligne) => ({ ligne, etat: etatDeLaLigne(ligne, parLigne.get(ligne.id) ?? [], coches.get(ligne.id), maintenant) })),
  );
}

export const estFaite = (etat: EtatDeLaLigne): boolean => etat.quoi === 'fait';

/** « 14 faites sur 22 » : les lignes faites de la semaine, sur toutes ses lignes (§ 4.4). */
export function compteDeLaSemaine(lignes: readonly LigneEtEtat[]): { faites: number; total: number } {
  return { faites: lignes.filter((l) => estFaite(l.etat)).length, total: lignes.length };
}

/** Une ligne de nuit : l'aspersion des blocs B et BF, au programmateur (§ 4.2 bis). */
export const estLigneDeNuit = (ligne: Ligne): boolean => estDeNuit(ligne.zone, ligne.facon);

/**
 * « 2 zones d'hier restent à faire » (§ 4.4) : les lignes de jour des jours
 * déjà passés de la semaine, pas encore faites ; démarrées aujourd'hui,
 * elles y restent jusqu'à la fin de leur minuteur (maquette). Les lignes de
 * nuit ont leur propre question, le lendemain matin (§ 4.2 bis).
 */
export function lignesEnRetard(lignes: readonly LigneEtEtat[], aujourdHui: string): LigneEtEtat[] {
  return lignes.filter((l) => l.ligne.jour < aujourdHui && !estLigneDeNuit(l.ligne) && !estFaite(l.etat));
}

/** Les arrosages d'un jour qui n'ont pas de ligne ce jour-là : « hors planning » (§ 4.4). */
export function horsPlanning(jour: string, lignes: readonly Ligne[], tous: readonly ArrosageRange[]): ArrosageRange[] {
  const ids = new Set(lignes.map((l) => l.id));
  return tous
    .filter((r) => jourDeLArrosage(r.arrosage) === jour && !ids.has(idDeLaLigne(jour, r.arrosage.facon, r.arrosage.zone)))
    .sort((a, b) => a.arrosage.debut - b.arrosage.debut);
}

/** La case à écrire quand François coche une ligne : arrosé tel que prévu, en gardant les mm du minuteur (§ 4.4). */
export function cocheDeLaLigne(ligne: Ligne, etat: EtatDeLaLigne): Coche {
  if (ligne.prevu === null) return { etat: 'fait', mm: null };
  const auMinuteur = etat.quoi === 'en-partie' ? etat.arroseMm : 0;
  return { etat: 'fait', mm: enMm(Math.max(0, enDixiemes(ligne.prevu) - enDixiemes(auMinuteur))) };
}

/** Ce que les mm à arroser d'une ligne de jour deviennent au départ : la part du jour, ou le reste d'une ligne en partie. */
export function mmADemarrer(l: LigneEtEtat): number | null {
  if (l.etat.quoi === 'en-partie') return l.etat.resteMm !== null && l.etat.resteMm > 0 ? l.etat.resteMm : null;
  return l.etat.quoi === 'a-faire' ? l.ligne.prevu : null;
}

/** La dose proposée dans « Irriguer maintenant », d'où elle vient, la ligne du jour de la zone et sa ligne prévue un autre jour (§ 4.2 point 1). */
export type DoseAProposer = { mm: number | null; origine: string; ligneDuJour: LigneEtEtat | null; autreJour: Ligne | null };

/** Le total de la semaine d'une zone n'est pas noté : sa part ne se calcule pas, rien n'est proposé. */
const TOTAL_PAS_NOTE = 'le total de la semaine de cette zone n’est pas encore noté';

/**
 * Les autres jours prévus pour une zone dans la semaine d'un jour, pas
 * encore commencés : d'abord les jours à venir, du plus proche au plus
 * lointain, puis les jours passés (maquette).
 */
function autresJours(semaine: readonly LigneEtEtat[], zone: string, facon: Facon, jour: string): Ligne[] {
  const distance = (l: Ligne) => Math.abs(Date.parse(l.jour) - Date.parse(jour));
  return semaine
    .filter((l) => l.ligne.zone.id === zone && l.ligne.facon === facon && l.ligne.jour !== jour && lundiDe(l.ligne.jour) === lundiDe(jour) && l.etat.quoi === 'a-faire')
    .map((l) => l.ligne)
    .sort((a, b) => Number(a.jour < jour) - Number(b.jour < jour) || distance(a) - distance(b));
}

/**
 * La dose que le planning propose pour arroser une zone aujourd'hui (§ 4.2
 * point 1) : prévue aujourd'hui, sa part du jour (ou ce qui reste d'une
 * ligne en partie) ; prévue un autre jour, la part d'un jour de la zone ;
 * pas prévue cette semaine : `null`, la dose habituelle prend le relais
 * (`doseAProposer`).
 */
export function doseDuPlanning(zone: Zone, facon: Facon, semaine: readonly LigneEtEtat[], aujourdHui: string): DoseAProposer | null {
  const duJour = semaine.find((l) => l.ligne.jour === aujourdHui && l.ligne.zone.id === zone.id && l.ligne.facon === facon) ?? null;
  if (duJour && (duJour.etat.quoi === 'a-faire' || duJour.etat.quoi === 'en-partie')) {
    const mm = mmADemarrer(duJour);
    const origine = estLigneDeNuit(duJour.ligne) ? 'prévu ce soir au programmateur' : duJour.etat.quoi === 'en-partie' ? 'le reste de la part du jour' : 'la part du jour';
    return { mm, origine: mm === null ? TOTAL_PAS_NOTE : origine, ligneDuJour: duJour, autreJour: null };
  }
  const deLaZone = semaine.filter((l) => l.ligne.zone.id === zone.id && l.ligne.facon === facon && l.ligne.prevu !== null);
  if (!duJour && !semaine.some((l) => l.ligne.zone.id === zone.id && l.ligne.facon === facon)) return null;
  const part = (deLaZone.find((l) => !estFaite(l.etat)) ?? deLaZone[0])?.ligne.prevu ?? null;
  const autreJour = duJour ? null : (autresJours(semaine, zone.id, facon, aujourdHui)[0] ?? null);
  return { mm: part, origine: part === null ? TOTAL_PAS_NOTE : 'la part d’un jour de cette zone', ligneDuJour: duJour, autreJour };
}

/** La dose proposée dans « Irriguer maintenant » : celle du planning, sinon la dose habituelle (§ 4.2 point 1). */
export function doseAProposer(zone: Zone, facon: Facon, semaine: readonly LigneEtEtat[], aujourdHui: string, lire: (cle: string) => unknown): DoseAProposer {
  return doseDuPlanning(zone, facon, semaine, aujourdHui) ?? { ...doseProposee(zone, facon, lire), ligneDuJour: null, autreJour: null };
}

/**
 * Après un arrosage hors planning, la ligne de la même zone prévue un autre
 * jour de sa semaine, pas encore commencée : l'appli propose de la cocher,
 * pour ne pas arroser deux fois (§ 4.2 point 1, § 4.4). `null` si
 * l'arrosage a sa ligne ce jour-là.
 */
export function ligneDUnAutreJour(fini: Arrosage, semaine: readonly LigneEtEtat[]): Ligne | null {
  const jour = jourDeLArrosage(fini);
  if (semaine.some((l) => l.ligne.id === idDeLaLigne(jour, fini.facon, fini.zone))) return null;
  return autresJours(semaine, fini.zone, fini.facon, jour)[0] ?? null;
}

/**
 * La zone proposée à la fin d'un minuteur. `duJour` : la zone suivante du
 * planning du jour, avec sa dose prévue ; sinon l'autre moitié du bloc, avec
 * la même dose.
 */
export type Suivante = ZoneSuivante & { duJour: boolean };

/**
 * La zone suivante à la fin d'un minuteur d'aspersion (§ 4.2 point 3) : pour
 * un arrosage hors planning, l'autre moitié du bloc avec la même dose (la
 * règle de D-022, `moitie`) ; sinon, la zone suivante du planning du jour à
 * l'aspersion de jour, pas encore faite, avec sa dose prévue (D-025). Les
 * blocs sont arrosés de nuit, au programmateur : la zone suivante du jour
 * est un tunnel.
 */
export function zoneSuivanteDuPlanning(
  fini: Arrosage,
  moitie: ZoneSuivante | null,
  semaine: readonly LigneEtEtat[],
  enCours: readonly Arrosage[],
  aujourdHui: string,
): Suivante | null {
  if (fini.facon !== 'aspersion') return null;
  const aSaLigne = semaine.some((l) => l.ligne.id === idDeLaLigne(jourDeLArrosage(fini), fini.facon, fini.zone));
  if (!aSaLigne && moitie) return { ...moitie, duJour: false };
  const libre = (l: LigneEtEtat) =>
    l.ligne.jour === aujourdHui && l.ligne.facon === 'aspersion' && !estLigneDeNuit(l.ligne) && l.ligne.zone.id !== fini.zone && !enCours.some((a) => a.zone === l.ligne.zone.id);
  const suivante = semaine.find((l) => libre(l) && mmADemarrer(l) !== null);
  const mm = suivante ? mmADemarrer(suivante) : null;
  return suivante && mm !== null ? { zone: suivante.ligne.zone, mm, deplacer: false, duJour: true } : null;
}
