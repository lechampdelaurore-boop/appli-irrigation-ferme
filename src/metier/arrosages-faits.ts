/**
 * Les arrosages faits (cahier des charges, § 4.9 ; maquette version 17 ;
 * D-028) : ce que le tableur des arrosages écrit, une ligne par arrosage.
 *
 * - Un minuteur allé au bout ou arrêté plus tôt (src/metier/arrosages.ts) :
 *   au jour et à l'heure de son départ, à la ferme, avec ses mm arrosés et sa
 *   vraie durée. Un minuteur qui tourne n'est pas encore fait.
 * - Une ligne du planning cochée à la main (src/metier/cases.ts) : au jour
 *   de la ligne, heure inconnue (« — »), avec les mm notés sur sa case ; au
 *   programmateur pour l'aspersion de nuit, à la main sinon ; le complément
 *   coché à la main d'une ligne que des minuteurs ont commencée. Sa durée se
 *   calcule avec le mm/h des réglages (mm ÷ mm/h), « — » sans lui.
 *
 * Une ligne « faite un autre jour » n'ajoute rien : l'arrosage hors planning
 * qui l'a faite est déjà compté, à son jour. Les autres réponses (« Pas
 * fait », « Faire de jour cette fois ») ne sont pas des arrosages. Seules
 * comptent les cases des lignes que le planning montre : la même chose qu'à
 * l'écran.
 */
import { etatDe, finDe, mmArroses, type ArrosageRange } from './arrosages.ts';
import { arrosagesParLigne, estLigneDeNuit, type Coche, type LigneEtEtat } from './cases.ts';
import type { Etendue } from './consommation.ts';
import { jourEnChiffres } from './dates.ts';
import { dureeEnMinutes } from './duree.ts';
import { FACONS, mmParHeureDe, type Facon } from './reglages.ts';
import { MILLISECONDES_PAR_MINUTE } from './temps.ts';
import { ZONES, zoneParId, type Zone } from './zones.ts';

/**
 * Comment un arrosage a été fait : au minuteur, allé au bout ou arrêté plus
 * tôt ; une ligne de nuit cochée (le programmateur) ; une ligne de jour
 * cochée à la main ; le reste d'une ligne en partie, coché à la main.
 */
export type CommentFait = 'minuteur' | 'minuteur-arrete' | 'programmateur' | 'main' | 'complement';

export type ArrosageFait = {
  zone: Zone;
  facon: Facon;
  /** Le jour de l'arrosage, « AAAA-MM-JJ » : celui du départ du minuteur, ou celui de la ligne cochée. */
  jour: string;
  /** L'heure du départ, en millisecondes depuis 1970 ; `null` pour une ligne cochée, dont l'heure n'est pas connue. */
  debut: number | null;
  /** Les mm arrosés ; `null` s'ils ne sont pas connus (une ligne cochée avant que le total de la semaine soit noté). */
  mm: number | null;
  /** La durée, en minutes : la vraie pour un minuteur, mm ÷ mm/h pour une ligne cochée ; `null` si elle ne se calcule pas. */
  dureeMinutes: number | null;
  comment: CommentFait;
};

/** Vrai si le jour est dans la période, bornes comprises. */
const dansLaPeriode = (jour: string, { du, au }: Etendue) => jour >= du && jour <= au;

/** Les minutes entières entre le départ et l'arrêt d'un minuteur arrêté plus tôt. */
const minutesEntre = (debut: number, fin: number) => Math.round((fin - debut) / MILLISECONDES_PAR_MINUTE);

/** Un minuteur fini ou arrêté, s'il est fait ; `null` tant qu'il tourne. */
function minuteurFait({ arrosage }: ArrosageRange, maintenant: number): ArrosageFait | null {
  const zone = zoneParId(arrosage.zone);
  if (etatDe(arrosage, maintenant) === 'en-cours' || !zone) return null;
  // Arrêté plus tôt, il a tourné jusqu'à l'arrêt ; allé au bout, jusqu'à sa fin.
  return {
    zone,
    facon: arrosage.facon,
    jour: jourEnChiffres(new Date(arrosage.debut)),
    debut: arrosage.debut,
    mm: mmArroses(arrosage, maintenant),
    dureeMinutes: minutesEntre(arrosage.debut, arrosage.arreteLe ?? finDe(arrosage)),
    comment: arrosage.arreteLe === null ? 'minuteur' : 'minuteur-arrete',
  };
}

/**
 * La part cochée à la main d'une ligne, si sa case dit « fait » : tout,
 * sans minuteur ; le complément, avec. Rien quand la case ne garde aucun mm
 * de plus (des minuteurs ont déjà tout arrosé).
 */
function partALaMain(l: LigneEtEtat, coche: Coche | undefined, avecMinuteur: boolean, lire: (cle: string) => unknown): ArrosageFait | null {
  if (coche?.etat !== 'fait' || coche.mm === 0) return null;
  const { zone, facon, jour } = l.ligne;
  const comment: CommentFait = avecMinuteur ? 'complement' : estLigneDeNuit(l.ligne) ? 'programmateur' : 'main';
  return { zone, facon, jour, debut: null, mm: coche.mm, dureeMinutes: dureeEnMinutes(coche.mm, mmParHeureDe(zone, facon, lire)), comment };
}

const RANG_DES_ZONES = new Map(ZONES.map((zone, rang) => [zone.id, rang]));
const rangDeLaZone = (a: ArrosageFait) => RANG_DES_ZONES.get(a.zone.id) ?? ZONES.length;

/**
 * Du plus ancien au plus récent : par jour, puis par heure de départ (les
 * lignes cochées, sans heure, après les minuteurs du jour), puis dans
 * l'ordre des zones et des façons.
 */
function comparer(a: ArrosageFait, b: ArrosageFait): number {
  if (a.jour !== b.jour) return a.jour < b.jour ? -1 : 1;
  const heureA = a.debut ?? Number.POSITIVE_INFINITY;
  const heureB = b.debut ?? Number.POSITIVE_INFINITY;
  if (heureA !== heureB) return heureA < heureB ? -1 : 1;
  return rangDeLaZone(a) - rangDeLaZone(b) || FACONS.indexOf(a.facon) - FACONS.indexOf(b.facon);
}

/**
 * Les arrosages faits d'une période (D-028). `lignes` : les lignes des
 * semaines de la période, telles que le planning les montre ; `coches` : les
 * cases gardées ; `lire` : les réglages, pour le mm/h des lignes cochées.
 */
export function arrosagesFaits(
  arrosages: readonly ArrosageRange[],
  lignes: readonly LigneEtEtat[],
  coches: ReadonlyMap<string, Coche>,
  etendue: Etendue,
  maintenant: number,
  lire: (cle: string) => unknown,
): ArrosageFait[] {
  const parLigne = arrosagesParLigne(arrosages);
  const auMinuteur = arrosages.flatMap((r) => {
    const fait = minuteurFait(r, maintenant);
    return fait && dansLaPeriode(fait.jour, etendue) ? [fait] : [];
  });
  const aLaMain = lignes.flatMap((l) => {
    if (!dansLaPeriode(l.ligne.jour, etendue)) return [];
    const fait = partALaMain(l, coches.get(l.ligne.id), (parLigne.get(l.ligne.id)?.length ?? 0) > 0, lire);
    return fait ? [fait] : [];
  });
  return [...auMinuteur, ...aLaMain].sort(comparer);
}
