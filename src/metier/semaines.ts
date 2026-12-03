/**
 * La semaine suivante et la reprise automatique (cahier des charges, § 4.5
 * et § 4.5 bis ; maquette version 17 ; D-010, D-027) : une semaine se
 * recopie sur la suivante avec les mêmes zones, les mêmes totaux de mm et
 * les mêmes jours, cases décochées ; seul le planning est repris, jamais
 * les arrosés.
 *
 * Un seul déplacement de ligne par bloc et par semaine : dans un bloc B
 * arrosé des deux côtés à l'aspersion, la semaine suivante commence là où
 * la ligne est restée. Si la semaine recopiée commençait de l'autre côté,
 * le nord et le sud échangent leurs jours, chacun gardant son total ; les
 * parts modifiées à la main sont alors abandonnées. Le côté où la ligne
 * est restée se lit sur les cases pour les jours passés, sur le plan pour
 * les jours à venir.
 *
 * Une semaine décidée porte une marque (collection `semaines`, une ligne
 * par lundi) : la reprise automatique ne la touche plus jamais. Ce fichier
 * est la seule source de ces règles : l'appli, le serveur et le fichier de
 * sauvegarde valident la marque par les mêmes fonctions.
 */
import { ajouterJours, estJour, JOURS_PAR_SEMAINE, lundiDe } from './calendrier.ts';
import type { LigneEtEtat } from './cases.ts';
import { partsDe, type JourDuPlan, type PlanDeZone, type PlanningDeLaSemaine } from './planning.ts';
import { DIXIEMES_PAR_MM } from './pluie.ts';
import { DOSE_MM_MAX, FACONS, type Facon } from './reglages.ts';
import { BLOCS_B, ZONES, type Cote } from './zones.ts';

/** Une ligne par semaine décidée ; son identifiant est le lundi de la semaine. */
export const COLLECTION_SEMAINES = 'semaines';

/**
 * Jusqu'où chercher la dernière semaine remplie, comme dans la maquette :
 * après une semaine sautée, la reprise part de la dernière semaine qui a
 * des jours.
 */
export const SEMAINES_EN_ARRIERE = 30;

/**
 * La marque d'une semaine décidée. `reprise` : le lundi de la semaine
 * reprise automatiquement, une fois la reprise enregistrée ; `null` : une
 * semaine faite à la main (changée, recopiée, reprise d'un bouton ou
 * vidée).
 */
export type MarqueDeSemaine = { reprise: string | null };

const estLundi = (x: unknown): x is string => estJour(x) && lundiDe(x) === x;

/** Vrai pour une marque bien formée : un lundi, et la semaine reprise avant lui. */
export function estMarqueValide(id: string, valeur: unknown): valeur is MarqueDeSemaine {
  if (!estLundi(id) || typeof valeur !== 'object' || valeur === null || Array.isArray(valeur)) return false;
  if (Object.keys(valeur).join() !== 'reprise') return false;
  const { reprise } = valeur as { reprise: unknown };
  return reprise === null || (estLundi(reprise) && reprise < id);
}

/** Vrai si la semaine a au moins une zone cochée, avec ou sans jour : elle a déjà été touchée. */
export function aDesZones(planning: PlanningDeLaSemaine): boolean {
  return FACONS.some((facon) => planning[facon].size > 0);
}

/** Le nombre de lignes de la semaine : une par zone et par jour. */
function nombreDeLignes(planning: PlanningDeLaSemaine): number {
  return FACONS.reduce((total, facon) => total + [...planning[facon].values()].reduce((n, plan) => n + plan.jours.filter((jour) => jour !== false).length, 0), 0);
}

const avecDesJours = (plan: PlanDeZone): boolean => plan.jours.some((jour) => jour !== false);

const RANG_DES_ZONES = new Map(ZONES.map((zone, rang) => [zone.id, rang]));

/** Le jour où une ligne a été arrosée : celui de sa case « fait un autre jour », sinon le sien. */
function jourArrose(l: LigneEtEtat): string {
  return l.etat.quoi === 'fait' && l.etat.le !== null ? l.etat.le : l.ligne.jour;
}

/** Du plus ancien au plus récent ; le même jour, le nord avant le sud (l'ordre des passages au programmateur). */
function chronologie(a: LigneEtEtat, b: LigneEtEtat): number {
  return jourArrose(a).localeCompare(jourArrose(b)) || (RANG_DES_ZONES.get(a.ligne.zone.id) ?? 0) - (RANG_DES_ZONES.get(b.ligne.zone.id) ?? 0);
}

/** Les lignes d'aspersion d'un bloc B, nord et sud. */
function lignesDuBloc(bloc: string, lignes: readonly LigneEtEtat[]): LigneEtEtat[] {
  return lignes.filter((l) => l.ligne.facon === 'aspersion' && l.ligne.zone.bloc === bloc && l.ligne.zone.cote !== undefined);
}

/** Une ligne commencée : faite, en partie ou en cours. */
const estArrosee = (l: LigneEtEtat): boolean => l.etat.quoi !== 'a-faire';

/**
 * Le jour qui sépare le passé de l'avenir dans une semaine (§ 4.5) :
 * aujourd'hui s'il en fait partie, son lundi si elle est à venir, son
 * dimanche si elle est passée (le dernier soir compte alors d'après son
 * plan, même si « Fait cette nuit ? » n'a pas encore eu de réponse).
 */
export function jourDeReference(lundi: string, aujourdHui: string): string {
  const dimanche = ajouterJours(lundi, JOURS_PAR_SEMAINE - 1);
  if (aujourdHui < lundi) return lundi;
  return aujourdHui > dimanche ? dimanche : aujourdHui;
}

/**
 * Le côté où la ligne d'un bloc finit la semaine (§ 4.5) : la dernière
 * moitié arrosée d'après les cases pour les jours avant `reference`, et
 * d'après le plan à partir de ce jour ; sans rien de tel, la dernière
 * moitié du plan. `null` : le bloc n'est pas arrosé à l'aspersion.
 */
export function coteDeFin(bloc: string, lignes: readonly LigneEtEtat[], reference: string): Cote | null {
  const duBloc = lignesDuBloc(bloc, lignes);
  const comptees = duBloc.filter((l) => l.ligne.jour >= reference || estArrosee(l));
  return [...(comptees.length > 0 ? comptees : duBloc)].sort(chronologie).at(-1)?.ligne.zone.cote ?? null;
}

/**
 * Où est la ligne d'un bloc aujourd'hui (§ 4.5, « Ligne au nord ») : la
 * dernière moitié arrosée jusqu'à aujourd'hui, d'après les cases, dans les
 * lignes données (cette semaine et les précédentes) ; sinon, la première
 * moitié prévue cette semaine. `null` : on ne sait pas.
 */
export function coteActuel(bloc: string, lignes: readonly LigneEtEtat[], aujourdHui: string): Cote | null {
  const duBloc = lignesDuBloc(bloc, lignes);
  const arrosee = duBloc
    .filter((l) => estArrosee(l) && jourArrose(l) <= aujourdHui)
    .sort(chronologie)
    .at(-1);
  if (arrosee) return arrosee.ligne.zone.cote ?? null;
  const cetteSemaine = lundiDe(aujourdHui);
  return duBloc.filter((l) => lundiDe(l.ligne.jour) === cetteSemaine).sort(chronologie)[0]?.ligne.zone.cote ?? null;
}

/** Ce que la recopie fait d'un bloc arrosé des deux côtés, en mots (« B1 : la ligne finit au sud : … »). */
type BlocRecopie = { bloc: string; texte: string };

/** Une semaine recopiée : son planning, ce qu'elle fait des blocs, et son nombre de lignes. */
export type Recopie = { planning: PlanningDeLaSemaine; blocs: BlocRecopie[]; lignes: number };

const copie = (plan: PlanDeZone): PlanDeZone => ({ jours: [...plan.jours], mm: plan.mm });
const aEgalite = (jours: readonly JourDuPlan[]): JourDuPlan[] => jours.map((jour) => jour !== false);
const premierJour = (plan: PlanDeZone): number => plan.jours.findIndex((jour) => jour !== false);
const memesJours = (a: PlanDeZone, b: PlanDeZone): boolean => a.jours.every((jour, i) => (jour !== false) === (b.jours[i] !== false));

function copieDuPlanning(planning: PlanningDeLaSemaine): Record<Facon, Map<string, PlanDeZone>> {
  return { aspersion: new Map([...planning.aspersion].map(([zone, plan]) => [zone, copie(plan)])), 'goutte-a-goutte': new Map([...planning['goutte-a-goutte']].map(([zone, plan]) => [zone, copie(plan)])) };
}

/**
 * Recopie une semaine (§ 4.5) : mêmes zones (cochées sans jour comprises),
 * mêmes totaux, mêmes jours, une part modifiée à la main recopiée telle
 * quelle ; pour chaque bloc arrosé des deux côtés, l'échange nord/sud,
 * sauf `garderLesJours`. `lignes` : les lignes de la semaine recopiée et
 * où elles en sont ; `reference` : son jour de référence.
 */
export function recopier(planning: PlanningDeLaSemaine, lignes: readonly LigneEtEtat[], reference: string, garderLesJours: boolean): Recopie {
  const resultat = copieDuPlanning(planning);
  const blocs: BlocRecopie[] = [];
  for (const bloc of BLOCS_B) {
    const nord = planning.aspersion.get(`${bloc}n`);
    const sud = planning.aspersion.get(`${bloc}s`);
    if (!nord || !sud || !avecDesJours(nord) || !avecDesJours(sud)) continue;
    const premier: Cote = premierJour(nord) <= premierJour(sud) ? 'nord' : 'sud';
    if (garderLesJours) {
      blocs.push({ bloc, texte: `mêmes jours, commence au ${premier}` });
      continue;
    }
    if (memesJours(nord, sud)) {
      blocs.push({ bloc, texte: 'le nord et le sud ont les mêmes jours : jours gardés' });
      continue;
    }
    const fin = coteDeFin(bloc, lignes, reference) ?? premier;
    if (fin === premier) {
      blocs.push({ bloc, texte: `la ligne finit au ${fin} : la semaine suivante commence déjà au ${fin}, jours gardés` });
      continue;
    }
    resultat.aspersion.set(`${bloc}n`, { jours: aEgalite(sud.jours), mm: nord.mm });
    resultat.aspersion.set(`${bloc}s`, { jours: aEgalite(nord.jours), mm: sud.mm });
    blocs.push({ bloc, texte: `la ligne finit au ${fin} : la semaine suivante commence au ${fin}, nord et sud échangent leurs jours (chacun garde ses mm)` });
  }
  return { planning: resultat, blocs, lignes: nombreDeLignes(resultat) };
}

const enDixiemes = (mm: number) => Math.round(mm * DIXIEMES_PAR_MM);

/**
 * Une zone déjà prévue dans la semaine d'arrivée, à qui « Ajouter » donne
 * des jours de plus : chaque jour garde sa part (celle de la semaine
 * d'arrivée pour ses jours, celle de la recopie pour les jours ajoutés),
 * écrite à la main, et le total devient leur somme. Sans total connu, les
 * jours s'ajoutent et le total ne change pas.
 */
function fusionner(actuel: PlanDeZone, ajout: PlanDeZone): PlanDeZone {
  const nouveaux = ajout.jours.map((jour, i) => jour !== false && actuel.jours[i] === false);
  if (!nouveaux.includes(true)) return actuel;
  const partsActuelles = partsDe(actuel);
  const partsAjoutees = partsDe(ajout);
  const parts = actuel.jours.map((jour, i) => (nouveaux[i] ? (partsAjoutees[i] ?? null) : jour === false ? false : (partsActuelles[i] ?? null)));
  const total = parts.reduce<number>((somme, part) => somme + (typeof part === 'number' ? enDixiemes(part) : 0), 0);
  const toutesConnues = parts.every((part) => part === false || (typeof part === 'number' && part > 0));
  if (!toutesConnues || total > enDixiemes(DOSE_MM_MAX)) return { jours: actuel.jours.map((jour, i) => jour !== false || (nouveaux[i] ?? false)), mm: actuel.mm };
  return { jours: parts.map((part) => (part === null ? false : part)), mm: total / DIXIEMES_PAR_MM };
}

/**
 * « Ajouter » (§ 4.5) : la recopie s'ajoute à une semaine déjà remplie ;
 * une zone déjà prévue un jour n'est pas doublée ce jour-là.
 */
export function ajouterA(cible: PlanningDeLaSemaine, ajout: PlanningDeLaSemaine): PlanningDeLaSemaine {
  const resultat = copieDuPlanning(cible);
  for (const facon of FACONS) {
    for (const [zone, plan] of ajout[facon]) {
      const actuel = resultat[facon].get(zone);
      resultat[facon].set(zone, actuel ? fusionner(actuel, plan) : copie(plan));
    }
  }
  return resultat;
}
