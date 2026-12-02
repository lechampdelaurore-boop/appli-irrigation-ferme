/**
 * Le planning de la semaine (cahier des charges, § 4.3 ; maquette version
 * 17 ; D-010, D-024) : deux listes, « Aspersion » et « Goutte-à-goutte »,
 * sur les mêmes 31 zones. Dans chaque liste, une zone cochée (étape 1)
 * reçoit ses jours et le total de mm de la semaine (étape 2). L'appli
 * partage ce total entre les jours cochés, à parts égales arrondies au
 * dixième de mm, le reste au dernier jour. Une part modifiée à la main n'est
 * plus touchée quand un autre jour est coché ou décoché ; changer le total
 * remet les parts à égalité ; si tous les jours sont modifiés à la main, le
 * total devient leur somme.
 *
 * Une zone d'une liste, une semaine, est une ligne de données (D-024) :
 * deux modifications ne se départagent que si elles touchent la même zone,
 * la même liste et la même semaine (§ 7, règle b). Décocher une zone efface
 * sa ligne.
 *
 * Ce fichier est la seule source de ces règles : l'appli, le serveur et le
 * fichier de sauvegarde valident le planning par les mêmes fonctions.
 */
import { ecrireMmDArrosage } from './arrosages.ts';
import { ajouterJours, ecrireJourDuMois, estJour, JOURS_PAR_SEMAINE, lundiDe } from './calendrier.ts';
import { dureeEnMinutes, ecrireDuree } from './duree.ts';
import { chiffresDuJour, cumulDuDeficit, type Cumul, type LectureMeteo } from './meteo.ts';
import { lireDesMm, type LectureDeMm } from './mm.ts';
import { INCONNU } from './nombres.ts';
import { DIXIEMES_PAR_MM, estAuDixieme, pluieRetenue } from './pluie.ts';
import { DOSE_MM_MAX, FACONS, type Facon } from './reglages.ts';
import { BLOCS_B, ZONES, zoneParId, type Zone } from './zones.ts';

/** Une ligne par zone, par liste et par semaine ; son identifiant les dit (« 2026-11-30.aspersion.B1n »). */
export const COLLECTION_PLANNING = 'planning';

/** Un jour du plan d'une zone : `false`, pas arrosé ; `true`, sa part du total ; un nombre, sa part en mm, modifiée à la main. */
export type JourDuPlan = boolean | number;

/** Le plan d'une zone cochée dans une liste, une semaine. */
export type PlanDeZone = {
  /** Du lundi (0) au dimanche (6). */
  jours: JourDuPlan[];
  /** Le total de la semaine, en mm au dixième ; `null` tant qu'il n'est pas noté. */
  mm: number | null;
};

/** Le planning d'une semaine : pour chaque liste, le plan de chaque zone cochée, par identifiant de zone. */
export type PlanningDeLaSemaine = Readonly<Record<Facon, ReadonlyMap<string, PlanDeZone>>>;

/** Au plus la plus grande dose habituelle, pour un total comme pour une part : au-delà, c'est une erreur de frappe (bon sens, D-013). */
const MM_MAX = DOSE_MM_MAX;

const enDixiemes = (mm: number) => Math.round(mm * DIXIEMES_PAR_MM);
const enMm = (dixiemes: number) => dixiemes / DIXIEMES_PAR_MM;
const sommeEnDixiemes = (mm: readonly number[]) => mm.reduce((somme, x) => somme + enDixiemes(x), 0);

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function estFacon(x: unknown): x is Facon {
  return (FACONS as readonly unknown[]).includes(x);
}

/** Un total ou une part : plus de 0, au dixième, jusqu'à la borne. */
function estMm(x: unknown): x is number {
  return typeof x === 'number' && x > 0 && estAuDixieme(x, MM_MAX);
}

const estALaMain = (jour: JourDuPlan): jour is number => typeof jour === 'number';

/** L'identifiant de la ligne d'une zone : le lundi de la semaine, la liste et la zone. */
export function idDuPlan(lundi: string, facon: Facon, zone: string): string {
  return `${lundi}.${facon}.${zone}`;
}

export type CleDuPlan = { lundi: string; facon: Facon; zone: Zone };

/** Relit l'identifiant d'une ligne du planning ; `null` s'il est mal formé. */
export function lireIdDuPlan(id: string): CleDuPlan | null {
  const [lundi, facon, idZone, ...reste] = id.split('.');
  if (reste.length > 0 || lundi === undefined || idZone === undefined || !estFacon(facon)) return null;
  const zone = zoneParId(idZone);
  if (!zone || !estJour(lundi) || lundiDe(lundi) !== lundi) return null;
  return { lundi, facon, zone };
}

/**
 * Vrai pour une ligne du planning bien formée (la même règle pour l'appli,
 * le serveur et le fichier de sauvegarde) : sept jours, des mm au dixième,
 * et des parts à la main qui tiennent avec le total.
 */
export function estPlanValide(id: string, valeur: unknown): valeur is PlanDeZone {
  if (!lireIdDuPlan(id) || !estObjet(valeur) || Object.keys(valeur).sort().join() !== 'jours,mm') return false;
  const { jours, mm } = valeur;
  if (!Array.isArray(jours) || jours.length !== JOURS_PAR_SEMAINE || !jours.every((j) => typeof j === 'boolean' || estMm(j))) return false;
  if (mm !== null && !estMm(mm)) return false;
  const aLaMain = (jours as JourDuPlan[]).filter(estALaMain);
  if (aLaMain.length === 0) return true;
  if (mm === null) return false;
  const somme = sommeEnDixiemes(aLaMain);
  return jours.includes(true) ? somme < enDixiemes(mm) : somme === enDixiemes(mm);
}

/**
 * Partage des dixièmes de mm en `combien` parts égales au dixième près, le
 * reste à la dernière (D-010) : la somme des parts fait toujours le total.
 * Si l'arrondi au plus près ne laissait rien à la dernière part (un total
 * de quelques dixièmes sur beaucoup de jours), les parts sont arrondies au
 * dixième inférieur (D-024).
 */
function partager(dixiemes: number, combien: number): number[] {
  let part = Math.round(dixiemes / combien);
  if (combien > 1 && part * (combien - 1) >= dixiemes) part = Math.floor(dixiemes / combien);
  return Array.from({ length: combien }, (_, i) => (i < combien - 1 ? part : dixiemes - part * (combien - 1)));
}

/**
 * La part de chaque jour, en mm (§ 4.3) : une part modifiée à la main reste
 * la sienne ; les autres jours cochés se partagent le reste du total.
 * `null` : jour non coché, ou part inconnue tant que le total ne l'est pas.
 */
export function partsDe(plan: PlanDeZone): (number | null)[] {
  const libres = plan.jours.flatMap((jour, i) => (jour === true ? [i] : []));
  const reste = plan.mm === null ? null : Math.max(0, enDixiemes(plan.mm) - sommeEnDixiemes(plan.jours.filter(estALaMain)));
  const partage = reste === null || libres.length === 0 ? [] : partager(reste, libres.length);
  return plan.jours.map((jour, i) => {
    if (estALaMain(jour)) return jour;
    const dixiemes = jour ? partage[libres.indexOf(i)] : undefined;
    return dixiemes === undefined ? null : enMm(dixiemes);
  });
}

/** Ce que devient le plan d'une zone après un geste, et ce que l'écran en dit. */
export type Changement = { plan: PlanDeZone; note: string | null };

/** Une zone cochée à l'étape 1 : aucun jour encore ; son total part de la dose habituelle, si elle est notée (§ 4.3). */
export function nouveauPlan(doseHabituelle: number | null): PlanDeZone {
  const mm = doseHabituelle === null ? null : enMm(enDixiemes(doseHabituelle));
  return { jours: Array.from({ length: JOURS_PAR_SEMAINE }, () => false), mm: estMm(mm) ? mm : null };
}

const aEgalite = (jours: readonly JourDuPlan[]): JourDuPlan[] => jours.map((jour) => jour !== false);

/**
 * Après un changement de jours ou de parts : si tous les jours cochés ont
 * une part à la main, le total devient leur somme ; s'ils ne laissent rien
 * aux autres jours, les parts reviennent à égalité (maquette version 17).
 * L'écran le dit.
 */
function ajuster(plan: PlanDeZone): Changement {
  const aLaMain = plan.jours.filter(estALaMain);
  if (aLaMain.length === 0) return { plan, note: null };
  const somme = sommeEnDixiemes(aLaMain);
  if (!plan.jours.includes(true)) {
    if (plan.mm !== null && enDixiemes(plan.mm) === somme) return { plan, note: null };
    return { plan: { ...plan, mm: enMm(somme) }, note: `Tous les jours ont une part modifiée à la main : le total de la semaine devient leur somme, ${ecrireMmDArrosage(enMm(somme))} mm.` };
  }
  if (plan.mm === null || somme >= enDixiemes(plan.mm)) {
    return { plan: { ...plan, jours: aEgalite(plan.jours) }, note: 'Les parts modifiées à la main ne laissaient rien aux autres jours : parts remises à égalité.' };
  }
  return { plan, note: null };
}

/** Toucher la pastille d'un jour (§ 4.3) : la zone est arrosée ce jour-là, ou ne l'est plus ; les autres jours se re-partagent le total. */
export function basculerJour(plan: PlanDeZone, jour: number): Changement {
  return ajuster({ ...plan, jours: plan.jours.map((j, i) => (i === jour ? j === false : j)) });
}

/** Changer le total de la semaine (§ 4.3) : les parts reviennent à égalité, et l'écran le dit. */
export function changerTotal(plan: PlanDeZone, mm: number | null): Changement {
  const avaitDesParts = plan.jours.some(estALaMain);
  return { plan: { jours: aEgalite(plan.jours), mm }, note: avaitDesParts ? 'Total changé : les parts sont remises à égalité.' : null };
}

export type ChangementDeParts = ({ ok: true } & Changement) | { ok: false; message: string };

/**
 * Changer la part de certains jours (§ 4.3, feuille « la part de chaque
 * jour ») : ces jours ne bougent plus quand un autre jour est coché ou
 * décoché, et le total de la semaine se recalcule. Une part égale à
 * l'actuelle ne compte pas comme modifiée.
 */
export function changerParts(plan: PlanDeZone, nouvelles: ReadonlyMap<number, number>): ChangementDeParts {
  if (plan.mm === null) return { ok: false, message: 'Notez d’abord le total de la semaine.' };
  const parts = partsDe(plan);
  const jours = plan.jours.map((jour, i) => {
    const nouvelle = nouvelles.get(i);
    const actuelle = parts[i];
    return jour === false || nouvelle === undefined || actuelle == null || enDixiemes(nouvelle) === enDixiemes(actuelle) ? jour : nouvelle;
  });
  if (jours.every((jour, i) => jour === plan.jours[i])) return { ok: true, plan, note: 'Rien de changé.' };
  const total = jours.reduce<number>((somme, jour, i) => somme + (jour === false ? 0 : enDixiemes(estALaMain(jour) ? jour : (parts[i] ?? 0))), 0);
  if (total > enDixiemes(MM_MAX)) return { ok: false, message: `Plus de ${MM_MAX} mm dans la semaine ? Vérifiez les parts.` };
  const ajuste = ajuster({ jours, mm: enMm(total) });
  return { ok: true, plan: ajuste.plan, note: ajuste.note ?? `Total de la semaine : ${ecrireMmDArrosage(enMm(total))} mm.` };
}

/** « Remettre des parts égales » (§ 4.3) : le total de la semaine ne change pas. */
export function remettreAEgalite(plan: PlanDeZone): Changement {
  return { plan: { ...plan, jours: aEgalite(plan.jours) }, note: 'Parts remises à égalité.' };
}

/** Le total après « − » ou « + » (maquette) : `ecartMm` de plus ou de moins ; `null` s'il sortirait des bornes. */
export function totalApres(total: number | null, ecartMm: number): number | null {
  const mm = enMm(enDixiemes(total ?? 0) + enDixiemes(ecartMm));
  return estMm(mm) ? mm : null;
}

/** Lit le total de la semaine tapé pour une zone ; vide : pas de total. */
export function lireLeTotal(texte: string): LectureDeMm {
  return lireDesMm(texte, MM_MAX, `Plus de ${MM_MAX} mm dans la semaine ? Vérifiez le chiffre.`);
}

/** Lit la part d'un jour tapée dans la feuille des parts. */
export function lireLaPart(texte: string): { ok: true; mm: number } | { ok: false; message: string } {
  const lecture = lireDesMm(texte, MM_MAX, `Plus de ${MM_MAX} mm en un jour ? Vérifiez le chiffre.`);
  if (!lecture.ok) return lecture;
  return lecture.mm === null ? { ok: false, message: 'Écrivez la part de ce jour, par exemple 6,5.' } : { ok: true, mm: lecture.mm };
}

/** Un groupe de « Régler d'un coup » (§ 4.3). */
export type Groupe = { nom: string; contient: (zone: Zone) => boolean };

/** « Régler d'un coup » : toutes les zones cochées de la liste, une famille, ou un bloc, nord et sud (§ 4.3, maquette). */
export const GROUPES: readonly Groupe[] = [
  { nom: 'Toutes les zones cochées ici', contient: () => true },
  { nom: 'Tous les B', contient: (zone) => zone.famille === 'B' },
  { nom: 'Tous les BF', contient: (zone) => zone.famille === 'BF' },
  { nom: 'Tous les T', contient: (zone) => zone.famille === 'T' },
  ...BLOCS_B.map((bloc): Groupe => ({ nom: `${bloc} (nord et sud)`, contient: (zone) => zone.bloc === bloc })),
];

/** Les sept jours d'une semaine, du lundi au dimanche. */
export function joursDeLaSemaine(lundi: string): string[] {
  return Array.from({ length: JOURS_PAR_SEMAINE }, (_, i) => ajouterJours(lundi, i));
}

/** « semaine du 30 novembre » */
export function ecrireLaSemaine(lundi: string): string {
  return `semaine du ${ecrireJourDuMois(`${lundi}T00:00`)}`;
}

/** Vrai pour l'aspersion des blocs B et BF : de nuit, au programmateur (§ 4.2 bis). Les tunnels et le goutte-à-goutte se font de jour. */
export function estDeNuit(zone: Zone, facon: Facon): boolean {
  return facon === 'aspersion' && zone.famille !== 'T';
}

/** Le déficit de la semaine du planning, et s'il compte une pluie notée au pluviomètre. */
export type DeficitDeLaSemaine = { cumul: Cumul; avecPluieMesuree: boolean };

/**
 * Le déficit de la semaine du planning (§ 4.3, D-007) : les jours passés
 * lus après coup, avec la pluie notée au pluviomètre à la place de celle du
 * modèle (§ 4.8), puis la prévision. « — » tant qu'un seul jour manque, en
 * particulier tant que la prévision ne couvre pas toute la semaine.
 */
export function deficitDeLaSemaine(lundi: string, lecture: LectureMeteo | null, aujourdHui: string, pluiesNotees: ReadonlyMap<string, number>): DeficitDeLaSemaine {
  let avecPluieMesuree = false;
  const jours = joursDeLaSemaine(lundi).map((jour) => {
    const chiffres = chiffresDuJour(lecture, jour, aujourdHui);
    const pluie = pluieRetenue(chiffres?.pluieMm ?? null, pluiesNotees.get(jour) ?? null);
    avecPluieMesuree ||= pluie.mesuree;
    return { et0Mm: chiffres?.et0Mm ?? null, pluieMm: pluie.mm };
  });
  return { cumul: cumulDuDeficit(jours), avecPluieMesuree };
}

/**
 * Le total de la semaine proposé par la météo pour une zone (§ 4.3, option
 * « Proposer les mm d'après la météo ») : ET0 − pluie, pas moins de 0 ; sous
 * tunnel, ET0 × 0,80 sans retirer la pluie. `null` : « — ».
 */
export function mmProposesParLaMeteo(zone: Zone, cumul: Cumul): number | null {
  return zone.famille === 'T' ? cumul.sousTunnelMm : cumul.pleinChampMm;
}

/** Ce que la ligne d'une zone dit de ses parts et de leur durée. */
export type ResumeDesParts = { chiffre: string; detail: string };

/**
 * « 3 × 6 mm » et « 1 h 00 chaque fois » ; « 3,3 + 3,3 + 3,4 mm » et « de 33
 * min à 34 min » ; sans jour, la durée du total « si un seul jour »
 * (maquette version 17).
 */
export function resumeDesParts(plan: PlanDeZone, mmParHeure: number | null): ResumeDesParts {
  const duree = (mm: number | null) => ecrireDuree(dureeEnMinutes(mm, mmParHeure));
  const parts = partsDe(plan).filter((_, i) => plan.jours[i] !== false);
  const aLaMain = plan.jours.some(estALaMain) ? ' · part modifiée à la main' : '';
  const [premiere] = parts;
  if (premiere === undefined) return { chiffre: duree(plan.mm), detail: 'si un seul jour' };
  const plusieurs = parts.length > 1;
  if (premiere === null) return { chiffre: `${INCONNU} mm`, detail: 'total de la semaine à noter' };
  const connues = parts.filter((p): p is number => p !== null);
  if (connues.every((p) => enDixiemes(p) === enDixiemes(premiere))) {
    return { chiffre: `${plusieurs ? `${parts.length} × ` : ''}${ecrireMmDArrosage(premiere)} mm`, detail: `${duree(premiere)} ${plusieurs ? 'chaque fois' : 'en une fois'}${aLaMain}` };
  }
  const durees = connues.map((p) => dureeEnMinutes(p, mmParHeure));
  const [courte, longue] = durees.includes(null) ? [null, null] : [Math.min(...(durees as number[])), Math.max(...(durees as number[]))];
  const detail = courte === longue ? `${ecrireDuree(courte)} chaque fois` : `de ${ecrireDuree(courte)} à ${ecrireDuree(longue)}`;
  return { chiffre: `${connues.map(ecrireMmDArrosage).join(' + ')} mm`, detail: `${detail}${aLaMain}` };
}

/** Une ligne de « Toute la semaine » : une zone, une liste, un jour, et sa part. */
export type LigneDuPlan = { zone: Zone; facon: Facon; jour: number; mm: number | null };

/** Les lignes d'un jour (0 : lundi) : l'aspersion puis le goutte-à-goutte, chacun dans l'ordre des zones (maquette). */
export function lignesDuJour(planning: PlanningDeLaSemaine, jour: number): LigneDuPlan[] {
  return FACONS.flatMap((facon) =>
    ZONES.flatMap((zone) => {
      const plan = planning[facon].get(zone.id);
      if (!plan || plan.jours[jour] === false) return [];
      return [{ zone, facon, jour, mm: partsDe(plan)[jour] ?? null }];
    }),
  );
}

/** Les zones cochées à l'étape 1 sans aucun jour : elles ne sont pas arrosées (§ 4.3). */
export function zonesSansJour(planning: PlanningDeLaSemaine): { zone: Zone; facon: Facon }[] {
  return FACONS.flatMap((facon) => ZONES.filter((zone) => planning[facon].get(zone.id)?.jours.every((jour) => jour === false)).map((zone) => ({ zone, facon })));
}

/** Vrai si au moins une zone a un jour, dans l'une des deux listes. */
export function aDesJours(planning: PlanningDeLaSemaine): boolean {
  return FACONS.some((facon) => [...planning[facon].values()].some((plan) => plan.jours.some((jour) => jour !== false)));
}
