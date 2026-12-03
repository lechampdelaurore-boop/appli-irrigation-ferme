/**
 * Les cases « fait » du planning (cahier des charges, § 4.4, § 4.2 points 1
 * et 3, § 4.2 bis et ter ; maquette version 17 ; D-025, D-026). Chaque ligne du planning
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
 * L'aspersion des blocs se fait de nuit, au programmateur (§ 4.2 bis,
 * D-026) : chaque soir, sa liste ; le lendemain matin, « Fait cette nuit ? ».
 * Les réponses qui ne sont pas « fait » sont aussi des cases : « Pas fait »
 * renvoie la ligne au soir suivant, « Faire de jour cette fois » la passe au
 * minuteur, avec son alarme.
 *
 * Ce fichier est la seule source de ces règles : l'appli, le serveur et le
 * fichier de sauvegarde valident les cases par les mêmes fonctions.
 */
import { autreMoitie, doseProposee, etatDe, jourDeLArrosage, mmArroses, type Arrosage, type ArrosageRange, type DeuxLignes, type ZoneSuivante } from './arrosages.ts';
import { ajouterJours, estJour, lundiDe } from './calendrier.ts';
import { DIXIEMES_PAR_MM, estAuDixieme } from './pluie.ts';
import { estDeNuit, joursDeLaSemaine, lignesDuJour, type PlanningDeLaSemaine } from './planning.ts';
import { dureeEnMinutes } from './duree.ts';
import { DOSE_MM_MAX, FACONS, mmParHeureDe, type Facon } from './reglages.ts';
import { BLOCS_B, ZONES, zoneParId, type Zone } from './zones.ts';

/** Une case cochée par ligne du planning ; son identifiant est celui de la ligne. */
export const COLLECTION_COCHES = 'coches';

/**
 * Une case cochée à la main. `fait` : arrosé tel que prévu ; `mm`, les mm
 * notés à la main, en plus de ceux du minuteur (le prévu entier sans
 * minuteur, le reste jusqu'au prévu pour une ligne en partie ; `null` si le
 * prévu n'était pas connu). `fait-un-autre-jour` : la zone a été arrosée
 * hors planning un autre jour de la même semaine, le jour `le`.
 *
 * Sur une ligne de nuit seulement (§ 4.2 bis, D-026), les deux autres
 * réponses : `pas-fait`, la ligne n'a pas été arrosée la nuit où elle était
 * programmée et revient dans la liste du soir `au` (le jour de la réponse) ;
 * `de-jour`, « Faire de jour cette fois » : le jour `le`, elle se fait au
 * minuteur, avec son alarme.
 */
export type Coche =
  | { etat: 'fait'; mm: number | null }
  | { etat: 'fait-un-autre-jour'; le: string }
  | { etat: 'pas-fait'; au: string }
  | { etat: 'de-jour'; le: string };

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

/**
 * Vrai pour une case bien formée (la même règle pour l'appli, le serveur et
 * le fichier de sauvegarde). « Pas fait » et « de jour » ne valent que pour
 * une ligne de nuit : reportée à un soir après le sien, passée de jour son
 * jour ou plus tard (une ligne reportée).
 */
export function estCocheValide(id: string, valeur: unknown): valeur is Coche {
  const cle = lireIdDeLaLigne(id);
  if (!cle || !estObjet(valeur)) return false;
  const cles = Object.keys(valeur).sort().join();
  if (valeur.etat === 'fait') return cles === 'etat,mm' && (valeur.mm === null || estAuDixieme(valeur.mm, DOSE_MM_MAX));
  if (valeur.etat === 'fait-un-autre-jour') return cles === 'etat,le' && estJour(valeur.le) && valeur.le !== cle.jour && lundiDe(valeur.le) === lundiDe(cle.jour);
  if (!estDeNuit(cle.zone, cle.facon)) return false;
  if (valeur.etat === 'pas-fait') return cles === 'au,etat' && estJour(valeur.au) && valeur.au > cle.jour;
  return valeur.etat === 'de-jour' && cles === 'etat,le' && estJour(valeur.le) && valeur.le >= cle.jour;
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

/**
 * Quand une ligne s'arrose (§ 4.2 bis, D-026) : de jour, le jour `le`, au
 * minuteur ou à la main ; ou de nuit, au programmateur, le soir `soir` (son
 * jour, ou le soir où « Pas fait » l'a renvoyée).
 */
export type Quand = { de: 'jour'; le: string } | { de: 'nuit'; soir: string };

/** Une ligne, où elle en est, et quand elle s'arrose. */
export type LigneEtEtat = { ligne: Ligne; etat: EtatDeLaLigne; quand: Quand };

/** Une ligne de nuit : l'aspersion des blocs B et BF, au programmateur (§ 4.2 bis). */
export const estLigneDeNuit = (ligne: Ligne): boolean => estDeNuit(ligne.zone, ligne.facon);

/** Quand une ligne s'arrose, d'après sa case : une ligne de nuit le reste, sauf « Faire de jour cette fois » ; « Pas fait » la renvoie au soir suivant. */
export function quandDeLaLigne(ligne: Ligne, coche: Coche | undefined): Quand {
  if (!estLigneDeNuit(ligne)) return { de: 'jour', le: ligne.jour };
  if (coche?.etat === 'de-jour') return { de: 'jour', le: coche.le };
  return { de: 'nuit', soir: coche?.etat === 'pas-fait' ? coche.au : ligne.jour };
}

/**
 * Où en est une ligne, d'après ses arrosages au minuteur et sa case (§ 4.4) :
 * un minuteur en cours la montre « en cours » ; une case cochée la dit
 * faite ; un minuteur allé au bout aussi ; arrêtés plus tôt, la ligne est
 * « en partie », avec ce qui reste jusqu'au prévu. « Pas fait » et « de
 * jour » ne cochent rien.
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
    lignesDe(planning, lundi, jour).map((ligne) => {
      const coche = coches.get(ligne.id);
      return { ligne, etat: etatDeLaLigne(ligne, parLigne.get(ligne.id) ?? [], coche, maintenant), quand: quandDeLaLigne(ligne, coche) };
    }),
  );
}

export const estFaite = (etat: EtatDeLaLigne): boolean => etat.quoi === 'fait';

/** « 14 faites sur 22 » : les lignes faites de la semaine, sur toutes ses lignes (§ 4.4). */
export function compteDeLaSemaine(lignes: readonly LigneEtEtat[]): { faites: number; total: number } {
  return { faites: lignes.filter((l) => estFaite(l.etat)).length, total: lignes.length };
}

/**
 * « 2 zones d'hier restent à faire » (§ 4.4) : les lignes de jour des jours
 * déjà passés de la semaine, pas encore faites ; démarrées aujourd'hui,
 * elles y restent jusqu'à la fin de leur minuteur (maquette). Une ligne
 * passée « de jour cette fois » en est, après son jour. Les lignes de nuit
 * ont leur propre question, le lendemain matin (§ 4.2 bis).
 */
export function lignesEnRetard(lignes: readonly LigneEtEtat[], aujourdHui: string): LigneEtEtat[] {
  return lignes.filter((l) => l.quand.de === 'jour' && l.quand.le < aujourdHui && lundiDe(l.quand.le) === lundiDe(aujourdHui) && !estFaite(l.etat));
}

/** Une ligne qui reste à arroser : ni faite, ni en cours ; en partie, il en reste. */
const resteAArroser = (l: LigneEtEtat) => l.etat.quoi === 'a-faire' || l.etat.quoi === 'en-partie';

const RANG_DES_ZONES = new Map(ZONES.map((zone, rang) => [zone.id, rang]));
const rangDe = (l: LigneEtEtat) => RANG_DES_ZONES.get(l.ligne.zone.id) ?? ZONES.length;

/**
 * « Ce soir, au programmateur » (§ 4.2 bis) : les lignes de nuit de ce soir
 * qui restent à arroser, celles du jour et celles que « Pas fait » a
 * renvoyées, dans l'ordre des zones (B1 nord, B1 sud, … BF3), une ligne
 * renvoyée avant celle du jour de la même zone. Une ligne dont le minuteur
 * tourne n'y est pas.
 */
export function lignesDuSoir(lignes: readonly LigneEtEtat[], soir: string): LigneEtEtat[] {
  return lignes
    .filter((l) => l.quand.de === 'nuit' && l.quand.soir === soir && resteAArroser(l))
    .sort((a, b) => rangDe(a) - rangDe(b) || a.ligne.jour.localeCompare(b.ligne.jour));
}

/** Une ligne renvoyée par « Pas fait » au soir où elle est (« reportée d'hier »). */
export const estReportee = (l: LigneEtEtat): boolean => l.quand.de === 'nuit' && l.quand.soir > l.ligne.jour;

/** Le total de la nuit, en minutes : les vannes l'une après l'autre (§ 4.2 bis) ; `null` si une durée manque. */
export function totalDeLaNuit(soir: readonly LigneEtEtat[], duree: (l: LigneEtEtat) => number | null): number | null {
  let total = 0;
  for (const l of soir) {
    const minutes = duree(l);
    if (minutes === null) return null;
    total += minutes;
  }
  return total;
}

/**
 * Les blocs dont le nord et le sud sont dans la même liste du soir, sans
 * « Deux lignes dans ce bloc » : la seule ligne d'aspersion du bloc ne peut
 * pas arroser les deux la même nuit (§ 4.2 bis, avertissement doux).
 */
export function blocsNordEtSud(soir: readonly LigneEtEtat[], deuxLignes: DeuxLignes): string[] {
  const cote = (bloc: string, c: 'nord' | 'sud') => soir.some((l) => l.ligne.zone.bloc === bloc && l.ligne.zone.cote === c);
  return BLOCS_B.filter((bloc) => !deuxLignes(bloc) && cote(bloc, 'nord') && cote(bloc, 'sud'));
}

/** Aujourd'hui, carte par carte (§ 4.2 bis, § 4.2 ter, § 4.4 ; maquette). */
export type Journee = {
  /** « Cette nuit : fait ? » : la liste d'hier soir, sans réponse. */
  aConfirmer: LigneEtEtat[];
  /** « 2 zones d'hier restent à faire ». */
  enRetard: LigneEtEtat[];
  /** « Ce soir, au programmateur ». */
  soir: LigneEtEtat[];
  /** L'aspersion de jour : les tunnels, et les blocs passés « de jour cette fois ». */
  aspersionDeJour: LigneEtEtat[];
  /** Le goutte-à-goutte du jour. */
  goutteAGoutte: LigneEtEtat[];
};

/** Les cartes d'aujourd'hui, d'après les lignes de la semaine d'aujourd'hui et de la veille (une autre semaine le lundi). */
export function journee(lignes: readonly LigneEtEtat[], aujourdHui: string): Journee {
  return {
    aConfirmer: lignesDuSoir(lignes, ajouterJours(aujourdHui, -1)),
    enRetard: lignesEnRetard(lignes, aujourdHui),
    soir: lignesDuSoir(lignes, aujourdHui),
    aspersionDeJour: lignes.filter((l) => l.ligne.facon === 'aspersion' && l.quand.de === 'jour' && l.quand.le === aujourdHui),
    goutteAGoutte: lignes.filter((l) => l.ligne.facon === 'goutte-a-goutte' && l.ligne.jour === aujourdHui),
  };
}

/** Ce que la page Météo dit d'aujourd'hui (maquette) : « 5 zones à arroser », « dont 3 ce soir au programmateur », « Nuit dernière à confirmer ». */
export type ResumeDuJour = { aArroser: number; ceSoir: number; nuitAConfirmer: boolean };

export function resumeDuJour(j: Journee): ResumeDuJour {
  const aArroser = new Set([...j.enRetard, ...j.soir, ...j.aspersionDeJour, ...j.goutteAGoutte].filter((l) => !estFaite(l.etat)).map((l) => l.ligne.id));
  return { aArroser: aArroser.size, ceSoir: j.soir.length, nuitAConfirmer: j.aConfirmer.length > 0 };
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

/** Les mm à arroser d'une ligne, au départ du minuteur ou au programmateur : la part du jour, ou le reste d'une ligne en partie. */
export function mmADemarrer(l: Pick<LigneEtEtat, 'ligne' | 'etat'>): number | null {
  if (l.etat.quoi === 'en-partie') return l.etat.resteMm !== null && l.etat.resteMm > 0 ? l.etat.resteMm : null;
  return l.etat.quoi === 'a-faire' ? l.ligne.prevu : null;
}

/**
 * La durée à régler au programmateur pour une ligne de nuit (§ 4.2 bis) :
 * ses mm à arroser au mm/h des réglages ; `null` sans l'un ou l'autre. La
 * liste du soir et le rappel du soir (D-039) la calculent ainsi.
 */
export function dureeAuProgrammateur(l: Pick<LigneEtEtat, 'ligne' | 'etat'>, lire: (cle: string) => unknown): number | null {
  return dureeEnMinutes(mmADemarrer(l), mmParHeureDe(l.ligne.zone, l.ligne.facon, lire));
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
    const origine = duJour.quand.de === 'nuit' ? 'prévu ce soir au programmateur' : duJour.etat.quoi === 'en-partie' ? 'le reste de la part du jour' : 'la part du jour';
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
 * planning du jour, avec sa dose prévue, et le jour de sa ligne (`jour`) ;
 * sinon l'autre moitié du bloc, avec la même dose.
 */
export type Suivante = ZoneSuivante & { duJour: boolean; jour?: string };

/**
 * La zone suivante à la fin d'un minuteur d'aspersion (§ 4.2 point 3) : pour
 * un arrosage hors planning, l'autre moitié du bloc avec la même dose (la
 * règle de D-022, `moitie`) ; sinon, la zone suivante du planning du jour à
 * l'aspersion de jour, pas encore faite, avec sa dose prévue (D-025) : un
 * tunnel, ou un bloc passé « de jour cette fois » (D-026). L'autre moitié du
 * même bloc demande de déplacer le matériel, sauf « Deux lignes dans ce
 * bloc ».
 */
export function zoneSuivanteDuPlanning(
  fini: Arrosage,
  moitie: ZoneSuivante | null,
  semaine: readonly LigneEtEtat[],
  enCours: readonly Arrosage[],
  aujourdHui: string,
  deuxLignes: DeuxLignes,
): Suivante | null {
  if (fini.facon !== 'aspersion') return null;
  const aSaLigne = semaine.some((l) => l.ligne.id === idDeLaLigne(jourDeLArrosage(fini), fini.facon, fini.zone));
  if (!aSaLigne && moitie) return { ...moitie, duJour: false };
  const libre = (l: LigneEtEtat) =>
    l.ligne.facon === 'aspersion' && l.quand.de === 'jour' && l.quand.le === aujourdHui && l.ligne.zone.id !== fini.zone && !enCours.some((a) => a.zone === l.ligne.zone.id);
  const suivante = semaine.find((l) => libre(l) && mmADemarrer(l) !== null);
  const mm = suivante ? mmADemarrer(suivante) : null;
  if (!suivante || mm === null) return null;
  const { zone, jour } = suivante.ligne;
  const finie = zoneParId(fini.zone);
  const deplacer = finie !== undefined && autreMoitie(finie)?.id === zone.id && !deuxLignes(zone.bloc);
  return { zone, mm, deplacer, duJour: true, jour };
}
