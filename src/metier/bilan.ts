/**
 * Le bilan de saison (cahier des charges, § 4.9 ; maquette version 17,
 * « Bilan de saison » ; D-029). Sur la période choisie, la saison en cours,
 * l'année précédente ou les 12 derniers mois :
 * - les mm apportés par zone et par façon d'arroser : ceux des arrosages
 *   faits, comptés comme le tableur des arrosages
 *   (src/metier/arrosages-faits.ts) ; et leur volume estimé, mm × surface de
 *   la zone (réglages), « — » sans surface ;
 * - à côté, sans rapprochement, les m³ lus aux deux compteurs, comptés comme
 *   le graphique de l'onglet Compteurs (src/metier/consommation.ts).
 */
import type { ArrosageFait } from './arrosages-faits.ts';
import { ajouterJours, estJour } from './calendrier.ts';
import { calculerReleves, COMPTEURS, LITRES_PAR_M3, nomDuCompteur, type Compteur, type ReleveRange } from './compteurs.ts';
import { consommationDeLaPeriode, ecrireLesRelevesDuTotal, etendueDeLAnnee, type ConsommationDeLaPeriode, type Etendue } from './consommation.ts';
import { ecrireNombre, INCONNU, pluriel } from './nombres.ts';
import { DIXIEMES_PAR_MM } from './pluie.ts';
import { FACONS, type Facon } from './reglages.ts';
import { nomDeLaSaisonEnCours, saisonEnCours } from './saison.ts';
import { ZONES, type Zone } from './zones.ts';

/** Les périodes du bilan, dans l'ordre de leurs boutons (maquette). */
export type PeriodeDuBilan = 'saison' | 'annee-precedente' | '12-mois';
export const PERIODES_DU_BILAN: readonly PeriodeDuBilan[] = ['saison', 'annee-precedente', '12-mois'];

/** Un mm d'eau tombé sur un m², c'est un litre. */
const LITRES_PAR_MM_ET_PAR_M2 = 1;
/** Les totaux des tuiles s'écrivent au m³ près (maquette) ; les m³ d'une zone, au dixième. */
const DECIMALES_TOTAL_M3 = 0;
const DECIMALES_M3_D_UNE_ZONE = 1;

const anneeDe = (jour: string) => Number(jour.slice(0, 4));

/** Le même jour, un an plus tôt ; un 29 février devient le 28, seul jour qui peut manquer. */
function memeJourLAnPasse(jour: string): string {
  const annee = String(anneeDe(jour) - 1).padStart(4, '0');
  const memeJour = `${annee}${jour.slice(4)}`;
  return estJour(memeJour) ? memeJour : `${annee}-02-28`;
}

/** La période d'un bilan, aujourd'hui étant `aujourdHui` (« AAAA-MM-JJ »). */
export function etendueDuBilan(periode: PeriodeDuBilan, aujourdHui: string): Etendue {
  switch (periode) {
    case 'saison':
      return saisonEnCours(aujourdHui);
    case 'annee-precedente':
      return etendueDeLAnnee(anneeDe(aujourdHui) - 1);
    case '12-mois':
      // Du lendemain du même jour l'an passé à aujourd'hui : du 8 juillet 2025 au 7 juillet 2026 (maquette).
      return { du: ajouterJours(memeJourLAnPasse(aujourdHui), 1), au: aujourdHui };
  }
}

/** Le nom d'une période, sur son bouton : « Saison 2026 (depuis le 1er avril) », « Année 2025 », « 12 derniers mois ». */
export function nomDeLaPeriodeDuBilan(periode: PeriodeDuBilan, aujourdHui: string): string {
  switch (periode) {
    case 'saison':
      return nomDeLaSaisonEnCours(aujourdHui);
    case 'annee-precedente':
      return `Année ${anneeDe(aujourdHui) - 1}`;
    case '12-mois':
      return '12 derniers mois';
  }
}

/** Une ligne « Par zone » : une zone, une façon d'arroser. */
export type LigneDuBilan = {
  zone: Zone;
  facon: Facon;
  /** Les mm des arrosages faits sur la période, ceux qui sont connus. */
  mm: number;
  /** Les arrosages faits dont les mm ne sont pas connus (une ligne cochée avant que le total de sa semaine soit noté) : ils ne comptent pas dans `mm`. */
  sansMm: number;
  /** La surface de la zone (réglages), en m² ; `null` si elle n'est pas renseignée. */
  surfaceM2: number | null;
  /** Le volume estimé, mm × surface, en m³ ; `null` sans surface. */
  m3: number | null;
};

/**
 * Les lignes « Par zone » : une par zone et par façon arrosées sur la
 * période ; comme la maquette, l'aspersion d'abord, puis le goutte-à-goutte,
 * chacun dans l'ordre des zones. Les mm s'additionnent au dixième.
 */
export function lignesDuBilan(faits: readonly ArrosageFait[], surfaceDe: (zone: Zone) => number | null): LigneDuBilan[] {
  const sommes = new Map<string, { dixiemes: number; sansMm: number }>();
  for (const fait of faits) {
    const cle = `${fait.facon}.${fait.zone.id}`;
    const somme = sommes.get(cle) ?? { dixiemes: 0, sansMm: 0 };
    if (fait.mm === null) somme.sansMm += 1;
    else somme.dixiemes += Math.round(fait.mm * DIXIEMES_PAR_MM);
    sommes.set(cle, somme);
  }
  return FACONS.flatMap((facon) =>
    ZONES.flatMap((zone) => {
      const somme = sommes.get(`${facon}.${zone.id}`);
      if (!somme) return [];
      const mm = somme.dixiemes / DIXIEMES_PAR_MM;
      const surfaceM2 = surfaceDe(zone);
      const m3 = surfaceM2 === null ? null : (mm * surfaceM2 * LITRES_PAR_MM_ET_PAR_M2) / LITRES_PAR_M3;
      return [{ zone, facon, mm, sansMm: somme.sansMm, surfaceM2, m3 }];
    }),
  );
}

/**
 * La tuile « Arrosages » : les m³ estimés des lignes dont la surface est
 * connue, et combien elles sont ; `m3` est `null` quand aucune ne l'est
 * (zéro serait faux), zéro quand rien n'a été arrosé.
 */
export type TotalDuBilan = { m3: number | null; connues: number; lignes: number };

export function totalDuBilan(lignes: readonly LigneDuBilan[]): TotalDuBilan {
  const connues = lignes.flatMap((l) => (l.m3 === null ? [] : [l.m3]));
  const m3 = lignes.length > 0 && connues.length === 0 ? null : connues.reduce((somme, x) => somme + x, 0);
  return { m3, connues: connues.length, lignes: lignes.length };
}

/** Sous le chiffre de la tuile : « estimés (mm × surface), 12 lignes sur 14 », ou qu'il n'y a rien. */
export function ecrireLeTotalDuBilan(total: TotalDuBilan): string {
  if (total.lignes === 0) return 'estimés (mm × surface) : aucun arrosage fait sur cette période';
  return `estimés (mm × surface), ${pluriel(total.connues, 'ligne', 'lignes')} sur ${total.lignes}`;
}

/** « 123 m³ » dans une tuile, ou « — ». */
export function ecrireTotalM3(m3: number | null): string {
  return m3 === null ? INCONNU : `${ecrireNombre(m3, DECIMALES_TOTAL_M3)} m³`;
}

/** « 21,7 m³ » sur la ligne d'une zone, ou « — » sans surface. */
export function ecrireM3DeLaLigne(m3: number | null): string {
  return m3 === null ? INCONNU : `${ecrireNombre(m3, DECIMALES_M3_D_UNE_ZONE)} m³`;
}

/** « sans compter 1 arrosage aux mm inconnus » ; `null` quand tous les mm sont connus. */
export function ecrireLesMmInconnus(ligne: LigneDuBilan): string | null {
  return ligne.sansMm === 0 ? null : `sans compter ${pluriel(ligne.sansMm, 'arrosage', 'arrosages')} aux mm inconnus`;
}

/** Un compteur dans le bilan : les m³ lus sur la période, et combien il a de relevés en tout. */
export type CompteurDuBilan = ConsommationDeLaPeriode & { compteur: Compteur; releves: number };

/** Un volume se lit entre deux relevés (comme le graphique de l'onglet Compteurs). */
const RELEVES_POUR_UN_VOLUME = 2;

/** Les deux compteurs, dans leur ordre, sur la période. */
export function compteursDuBilan(releves: readonly ReleveRange[], etendue: Etendue): CompteurDuBilan[] {
  return COMPTEURS.map(({ cle }) => {
    const calcules = calculerReleves(releves.filter((r) => r.releve.compteur === cle));
    return { compteur: cle, releves: calcules.length, ...consommationDeLaPeriode(calcules, etendue) };
  });
}

/**
 * Ce qu'un compteur dit de la période, sans son chiffre, avec les mots du
 * graphique de l'onglet Compteurs : « du 2 avril au 28 novembre » (les
 * relevés qui la bornent), « volume inconnu : … », « il faut au moins deux
 * relevés », « pas de relevé sur cette période » ; `null` quand tout est
 * compté.
 */
export function ecrireLaNoteDuCompteur(compteur: CompteurDuBilan): string | null {
  switch (compteur.etat) {
    case 'connue':
      return ecrireLesRelevesDuTotal(compteur.depuis, compteur.jusquA);
    case 'inconnue':
      return 'volume inconnu : un relevé sans volume connu, voir l’historique';
    case 'sans-releve':
      return compteur.releves < RELEVES_POUR_UN_VOLUME ? 'il faut au moins deux relevés' : 'pas de relevé sur cette période';
  }
}

/** « Eau potable, lus », sous le chiffre d'une tuile, avec sa note : « Eau potable, lus (du 2 avril au 28 novembre) ». */
export function ecrireLeCompteurDuBilan(compteur: CompteurDuBilan): string {
  const note = ecrireLaNoteDuCompteur(compteur);
  return `${nomDuCompteur(compteur.compteur)}, lus${note ? ` (${note})` : ''}`;
}
