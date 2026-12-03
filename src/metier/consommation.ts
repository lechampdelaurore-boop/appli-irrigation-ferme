/**
 * La consommation d'un compteur par période (cahier des charges, § 4.6 ;
 * maquette version 17 ; D-019) : les barres du graphique, ses deux tuiles,
 * son tableau et les totaux par année. Le volume entre deux relevés est
 * réparti sur le temps écoulé entre eux, à la minute, sur l'horloge de la
 * ferme (D-018). Rien n'est compté avant le premier relevé ni après le
 * dernier. Un intervalle au volume inconnu (compteur remplacé sans le
 * dernier index de l'ancien, relevé qui contredit le précédent) rend
 * inconnue toute période qu'il touche : « — », jamais un total trop petit
 * présenté comme juste.
 *
 * Ce fichier est la seule source de ces chiffres : l'écran, le bilan de
 * saison et son export tableur (D-029) les prennent ici.
 */
import {
  ajouterJours,
  ajouterMois,
  ecrireJourDuMois,
  ecrireJourEnChiffres,
  ecrireJourMoisAnnee,
  ecrireMoisAnnee,
  ecrireMoisCourt,
  estJour,
  lundiDe,
  minutesAMinuit,
  minutesDeLaFerme,
  premierDuMois,
  premierJourDeLAnnee,
} from './calendrier.ts';
import type { ReleveCalcule } from './compteurs.ts';
import { capitale } from './dates.ts';
import { ecrireNombre, INCONNU } from './nombres.ts';
import { MINUTES_PAR_JOUR } from './temps.ts';

export type CleDePeriode = '1-mois' | '3-mois' | '1-an' | 'tout' | 'choisie';

/** Les périodes du graphique, dans l'ordre de leurs boutons (maquette version 17). */
export const PERIODES: readonly { cle: CleDePeriode; nom: string }[] = [
  { cle: '1-mois', nom: '1 mois' },
  { cle: '3-mois', nom: '3 mois' },
  { cle: '1-an', nom: '1 an' },
  { cle: 'tout', nom: 'Tout' },
  { cle: 'choisie', nom: 'De… à…' },
];

/** Un an par défaut (§ 4.6). */
export const PERIODE_PAR_DEFAUT: CleDePeriode = '1-an';

const JOURS_PAR_SEMAINE = 7;
/** « 1 mois » : la semaine en cours et les 4 d'avant ; « 3 mois » : la semaine en cours et les 12 d'avant. */
const SEMAINES_AVANT = { '1-mois': 4, '3-mois': 12 } as const;
/** « 1 an » : le mois en cours et les 11 d'avant. */
const MOIS_AVANT_UN_AN = 11;
/** Jusqu'à 100 jours, une barre par semaine ; au-delà, une barre par mois (maquette version 17). */
const JOURS_MAX_EN_SEMAINES = 100;
/** Le premier jour d'une période choisie, comme pour un relevé (D-018). */
export const PREMIER_JOUR_POSSIBLE = '2000-01-01';
/** Une consommation s'écrit avec un chiffre après la virgule : la centaine de litres. */
const DECIMALES_CONSOMMATION = 1;
/** Une graduation de l'axe s'écrit au litre près au plus. */
const DECIMALES_AXE = 3;
/** Trois graduations au-dessus de zéro, comme la maquette. */
export const GRADUATIONS = 3;
/** Les pas « ronds » d'une graduation, à une puissance de dix près. */
const PAS_RONDS = [1, 2, 2.5, 5, 10] as const;
const BASE_DIX = 10;
/** Le plus petit pas de l'axe : un litre. */
const LITRE_EN_M3 = BASE_DIX ** -DECIMALES_AXE;

/** Une période : du premier au dernier jour, compris, « AAAA-MM-JJ ». */
export type Etendue = { du: string; au: string };

/** Toute une année : du 1er janvier au 31 décembre. */
export function etendueDeLAnnee(annee: number): Etendue {
  return { du: premierJourDeLAnnee(annee), au: ajouterJours(premierJourDeLAnnee(annee + 1), -1) };
}

/** Un jour gardé entre le 1er janvier 2000 et aujourd'hui. */
function borner(jour: string, aujourdhui: string): string {
  if (jour > aujourdhui) return aujourdhui;
  return jour < PREMIER_JOUR_POSSIBLE ? PREMIER_JOUR_POSSIBLE : jour;
}

/**
 * Les jours d'une période, `aujourdhui` étant le jour à la ferme. `premier` :
 * le jour du premier relevé, pour « Tout » ; `choisie` : les deux dates de
 * « De… à… », dans un sens ou dans l'autre. `null` si l'une d'elles manque.
 */
export function etendueDeLaPeriode(cle: CleDePeriode, aujourdhui: string, premier: string | null, choisie: Etendue): Etendue | null {
  switch (cle) {
    case '1-mois':
    case '3-mois':
      return { du: lundiDe(ajouterJours(aujourdhui, -SEMAINES_AVANT[cle] * JOURS_PAR_SEMAINE)), au: aujourdhui };
    case '1-an':
      return { du: ajouterMois(aujourdhui, -MOIS_AVANT_UN_AN), au: aujourdhui };
    case 'tout':
      return { du: premier === null ? aujourdhui : borner(premier, aujourdhui), au: aujourdhui };
    case 'choisie': {
      if (!estJour(choisie.du) || !estJour(choisie.au)) return null;
      const du = borner(choisie.du, aujourdhui);
      const au = borner(choisie.au, aujourdhui);
      return du <= au ? { du, au } : { du: au, au: du };
    }
  }
}

/** Le temps entre deux relevés qui se suivent, en minutes de la ferme, et son volume (`null` : inconnu). */
type Intervalle = { debut: number; fin: number; m3: number | null };

function intervallesDe(calcules: readonly ReleveCalcule[]): Intervalle[] {
  const intervalles: Intervalle[] = [];
  calcules.forEach((courant, i) => {
    const precedent = calcules[i - 1];
    const debut = precedent ? minutesDeLaFerme(precedent.releve.dateHeure) : null;
    const fin = minutesDeLaFerme(courant.releve.dateHeure);
    if (debut === null || fin === null) return;
    const m3 = courant.etat === 'connu' ? courant.volumeM3 : null;
    // Deux relevés à la même minute : rien à répartir, sauf s'ils se contredisent.
    if (fin === debut && m3 !== null) return;
    intervalles.push({ debut, fin, m3 });
  });
  return intervalles;
}

/**
 * Ce que les relevés disent d'une période :
 * - `connue` : tout le temps compté a un volume connu ;
 * - `inconnue` : un intervalle au volume inconnu la touche ;
 * - `sans-releve` : aucun relevé avant et après, rien à compter.
 */
type EtatDeLaPeriode = 'connue' | 'inconnue' | 'sans-releve';

type Mesure = { etat: EtatDeLaPeriode; m3: number | null; minutesComptees: number };

/** Le volume compté entre `debut` et `fin` (minutes de la ferme), au prorata du temps de chaque intervalle. */
function mesurer(intervalles: readonly Intervalle[], debut: number, fin: number): Mesure {
  let m3 = 0;
  let minutesComptees = 0;
  let inconnue = false;
  for (const intervalle of intervalles) {
    const commun = Math.min(fin, intervalle.fin) - Math.max(debut, intervalle.debut);
    const touche = intervalle.fin === intervalle.debut ? debut <= intervalle.debut && intervalle.debut < fin : commun > 0;
    if (!touche) continue;
    if (intervalle.m3 === null) {
      inconnue = true;
    } else {
      m3 += (intervalle.m3 * commun) / (intervalle.fin - intervalle.debut);
      minutesComptees += commun;
    }
  }
  if (inconnue) return { etat: 'inconnue', m3: null, minutesComptees };
  if (minutesComptees === 0) return { etat: 'sans-releve', m3: null, minutesComptees };
  return { etat: 'connue', m3, minutesComptees };
}

export type Pas = 'semaine' | 'mois';

/** Une barre : du jour `debut` au jour `fin`, exclu. Sa consommation ne compte que les jours de la période. */
export type Barre = { debut: string; fin: string; etat: EtatDeLaPeriode; m3: number | null };

export type Graphique = {
  etendue: Etendue;
  pas: Pas;
  barres: Barre[];
  /** m³ sur la période ; `null` si elle est inconnue ou sans relevé. */
  totalM3: number | null;
  /** m³ par jour sur le temps compté de la période ; `null` sans total, ou sous un jour compté (§ 4.6). */
  moyenneM3ParJour: number | null;
};

/** Le graphique d'un compteur sur une période : une barre par semaine ou par mois. */
export function calculerGraphique(calcules: readonly ReleveCalcule[], etendue: Etendue): Graphique {
  const intervalles = intervallesDe(calcules);
  const debutPeriode = minutesAMinuit(etendue.du);
  const finPeriode = minutesAMinuit(ajouterJours(etendue.au, 1));
  const pas: Pas = (finPeriode - debutPeriode) / MINUTES_PAR_JOUR <= JOURS_MAX_EN_SEMAINES ? 'semaine' : 'mois';
  const barres: Barre[] = [];
  for (let debut = pas === 'semaine' ? lundiDe(etendue.du) : premierDuMois(etendue.du); debut <= etendue.au; ) {
    const fin = pas === 'semaine' ? ajouterJours(debut, JOURS_PAR_SEMAINE) : ajouterMois(debut, 1);
    const { etat, m3 } = mesurer(intervalles, Math.max(minutesAMinuit(debut), debutPeriode), Math.min(minutesAMinuit(fin), finPeriode));
    barres.push({ debut, fin, etat, m3 });
    debut = fin;
  }
  const periode = mesurer(intervalles, debutPeriode, finPeriode);
  const joursComptes = periode.minutesComptees / MINUTES_PAR_JOUR;
  const moyenneM3ParJour = periode.m3 !== null && joursComptes >= 1 ? periode.m3 / joursComptes : null;
  return { etendue, pas, barres, totalM3: periode.m3, moyenneM3ParJour };
}

/**
 * Les m³ lus à un compteur sur une période (le bilan de saison, D-029),
 * comptés comme le graphique, et les relevés qui la bornent quand ils
 * tombent dedans : le temps avant le premier et après le dernier n'est pas
 * compté.
 */
export type ConsommationDeLaPeriode = {
  etat: EtatDeLaPeriode;
  m3: number | null;
  /** Date-heure du premier relevé, s'il tombe dans la période après son premier jour à 0 h. */
  depuis: string | null;
  /** Date-heure du dernier relevé, s'il tombe dans la période avant la fin de son dernier jour. */
  jusquA: string | null;
};

export function consommationDeLaPeriode(calcules: readonly ReleveCalcule[], { du, au }: Etendue): ConsommationDeLaPeriode {
  const debut = minutesAMinuit(du);
  const fin = minutesAMinuit(ajouterJours(au, 1));
  const { etat, m3 } = mesurer(intervallesDe(calcules), debut, fin);
  if (etat === 'sans-releve') return { etat, m3, depuis: null, jusquA: null };
  const minutesDu = (r: ReleveCalcule | undefined) => (r ? minutesDeLaFerme(r.releve.dateHeure) : null);
  const premier = calcules[0];
  const dernier = calcules.at(-1);
  const minutesDuPremier = minutesDu(premier);
  const minutesDuDernier = minutesDu(dernier);
  return {
    etat,
    m3,
    depuis: premier && minutesDuPremier !== null && minutesDuPremier > debut && minutesDuPremier < fin ? premier.releve.dateHeure : null,
    jusquA: dernier && minutesDuDernier !== null && minutesDuDernier >= debut && minutesDuDernier < fin ? dernier.releve.dateHeure : null,
  };
}

/**
 * « du 2 avril au 28 novembre », « depuis le 2 avril », « jusqu'au
 * 28 novembre » : les relevés qui bornent un total, quand ils tombent dans
 * sa période ; `null` s'il la couvre toute.
 */
export function ecrireLesRelevesDuTotal(depuis: string | null, jusquA: string | null): string | null {
  if (depuis && jusquA) return `du ${ecrireJourDuMois(depuis)} au ${ecrireJourDuMois(jusquA)}`;
  if (depuis) return `depuis le ${ecrireJourDuMois(depuis)}`;
  if (jusquA) return `jusqu’au ${ecrireJourDuMois(jusquA)}`;
  return null;
}

/** Le total d'une année, compté comme toute période, avec les relevés qui la bornent quand ils tombent dedans. */
export type TotalAnnuel = ConsommationDeLaPeriode & { annee: number };

/** Les totaux par année, d'après tous les relevés (montrés sous le graphique, § 4.6). */
export function totauxParAnnee(calcules: readonly ReleveCalcule[]): TotalAnnuel[] {
  const premier = calcules[0]?.releve.dateHeure;
  const dernier = calcules.at(-1)?.releve.dateHeure;
  if (calcules.length < 2 || premier === undefined || dernier === undefined) return [];
  const totaux: TotalAnnuel[] = [];
  for (let annee = Number(premier.slice(0, 4)); annee <= Number(dernier.slice(0, 4)); annee += 1) {
    const total = consommationDeLaPeriode(calcules, etendueDeLAnnee(annee));
    if (total.etat !== 'sans-releve') totaux.push({ annee, ...total });
  }
  return totaux;
}

/** « 123,4 » ou « — » : une consommation en m³, à la centaine de litres. */
export function ecrireConsommation(m3: number | null): string {
  return ecrireNombre(m3, DECIMALES_CONSOMMATION, DECIMALES_CONSOMMATION);
}

/** « Novembre 2026 », « Semaine du 30 novembre » : le nom d'une barre, dans le tableau et au toucher. */
export function nomDeLaBarre(barre: Barre, pas: Pas): string {
  return pas === 'semaine' ? `Semaine du ${ecrireJourDuMois(`${barre.debut}T00:00`)}` : capitale(ecrireMoisAnnee(barre.debut));
}

/** « 12,3 m³ », « — (volume inconnu : voir l'historique) », « pas de relevé » : ce que vaut une barre. */
export function ecrireLaBarre(barre: Barre): string {
  if (barre.etat === 'sans-releve') return 'pas de relevé';
  if (barre.etat === 'inconnue') return `${INCONNU} (volume inconnu : voir l’historique)`;
  return `${ecrireConsommation(barre.m3)} m³`;
}

/** Sous une barre : « 30/11 » pour une semaine ; « nov » pour un mois, ou « N » quand les mois sont nombreux. */
export function etiquetteDeLaBarre(barre: Barre, pas: Pas, initiale: boolean): string {
  return pas === 'semaine' ? ecrireJourEnChiffres(barre.debut) : ecrireMoisCourt(barre.debut, initiale);
}

/** « du 1er décembre 2025 au 2 décembre 2026 » */
function ecrireLesBornes({ du, au }: Etendue): string {
  return `du ${ecrireJourMoisAnnee(du)} au ${ecrireJourMoisAnnee(au)}`;
}

/** « Du 1er décembre 2025 au 2 décembre 2026, en m³ par mois. » */
export function ecrireLaPeriode(graphique: Graphique): string {
  return `${capitale(ecrireLesBornes(graphique.etendue))}, en m³ par ${graphique.pas}.`;
}

/** Une période qu'aucun relevé n'encadre : avant le premier, ou après le dernier. */
export function ecrireSansReleve(etendue: Etendue): string {
  return `${INCONNU} : pas de relevé sur la période ${ecrireLesBornes(etendue)}.`;
}

/** « 2026 : 123,4 m³ (depuis le 17 novembre) » : un total par année, et ce qu'il compte. */
export function ecrireTotalAnnuel(total: TotalAnnuel): string {
  const chiffre = total.etat === 'connue' ? `${ecrireConsommation(total.m3)} m³` : `${INCONNU} (un relevé sans volume connu : voir l’historique)`;
  const bornes = ecrireLesRelevesDuTotal(total.depuis, total.jusquA);
  return `${total.annee} : ${chiffre}${bornes ? ` (${bornes})` : ''}`;
}

/**
 * Le pas des graduations de l'axe : le plus petit pas « rond » (1, 2, 2,5 ou
 * 5 à une puissance de dix près) qui loge la plus haute barre sous trois
 * graduations.
 */
export function pasDeLAxe(plusHaute: number): number {
  const brut = plusHaute > 0 ? plusHaute / GRADUATIONS : 1;
  const puissance = BASE_DIX ** Math.floor(Math.log10(brut));
  const rond = PAS_RONDS.find((p) => p * puissance >= brut) ?? BASE_DIX;
  // Au litre près, sans poussière de calcul (3 × 0,1 vaut 0,3), et jamais sous le litre.
  return Math.max(Number((rond * puissance).toFixed(DECIMALES_AXE)), LITRE_EN_M3);
}

/** « 0 », « 2,5 », « 0,25 » : une graduation de l'axe. */
export function ecrireGraduation(valeur: number): string {
  return ecrireNombre(Number(valeur.toFixed(DECIMALES_AXE)), DECIMALES_AXE);
}
