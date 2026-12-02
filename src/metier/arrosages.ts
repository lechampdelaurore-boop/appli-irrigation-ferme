/**
 * Les arrosages au minuteur (cahier des charges, § 4.2 et § 4.2 ter ;
 * maquette version 17 ; D-022) : « Irriguer maintenant », plusieurs
 * minuteurs en même temps, l'arrêt plus tôt et la fin.
 *
 * Un arrosage est une ligne de données, écrite au départ, puis une seconde
 * fois seulement s'il est arrêté plus tôt. Tout le reste se calcule à partir
 * de l'heure de départ et de la durée : la fin, le temps qui reste, les mm
 * arrosés. Jamais un décompte qui s'arrête quand l'écran s'éteint (§ 4.2
 * point 4) ; un minuteur allé au bout est noté fait à son heure de fin, même
 * appli fermée (point 6), sans rien écrire. C'est la seule chose que l'appli
 * note d'elle-même (AGENTS.md, « Rien ne bouge tout seul »).
 *
 * Ce fichier est la seule source de ces règles : l'appli, le serveur et le
 * fichier de sauvegarde valident les arrosages par les mêmes fonctions.
 */
import { estJour, lundiDe } from './calendrier.ts';
import { jourEnChiffres } from './dates.ts';
import { dureeEnMinutes } from './duree.ts';
import { arrondir } from './meteo.ts';
import { lireDesMm } from './mm.ts';
import { ecrireNombre } from './nombres.ts';
import { estAuDixieme } from './pluie.ts';
import { cleDeuxLignes, DOSE_MM_MAX, doseHabituelleDe, FACONS, materielDe, MM_PAR_HEURE_MAX, mmParHeureDe, SONNERIES, valeurDuReglage, type Facon, type Sonnerie } from './reglages.ts';
import { MILLISECONDES_PAR_HEURE, MILLISECONDES_PAR_MINUTE, MILLISECONDES_PAR_SECONDE, MINUTES_PAR_HEURE, MINUTES_PAR_JOUR, SECONDES_PAR_MINUTE } from './temps.ts';
import { ZONES, zoneParId, type Zone } from './zones.ts';

/** Une ligne par arrosage au minuteur ; son identifiant est tiré au hasard au départ. */
export const COLLECTION_ARROSAGES = 'arrosages';

/**
 * Ce qui fait sonner la fin de cet arrosage (§ 4.2, étages B et D ; D-004,
 * D-012, D-023) : l'Horloge du téléphone réglée par la passerelle, la
 * passerelle elle-même, ou, sans passerelle, l'Horloge réglée à la main par
 * François (l'appli sonne aussi si elle est ouverte à la fin : un simple
 * confort). Les mêmes valeurs que le réglage de la sonnerie.
 */
export type Alarme = Sonnerie;
const ALARMES: readonly Alarme[] = SONNERIES;

export type Arrosage = {
  /** L'identifiant de la zone (« B1n », « T3 »). */
  zone: string;
  facon: Facon;
  /** Les mm demandés pour cet arrosage, au dixième. */
  mm: number;
  /** Le mm/h au départ : la durée reste celle du départ, même si le réglage change ensuite. */
  mmParHeure: number;
  /** L'heure du départ, en millisecondes depuis 1970. */
  debut: number;
  /** L'heure de « Arrêter plus tôt » ; `null` tant que le minuteur n'a pas été arrêté. */
  arreteLe: number | null;
  alarme: Alarme;
  /**
   * Le jour du planning pour lequel cet arrosage compte, quand ce n'est pas
   * celui du départ : une ligne d'un jour passé de la semaine, démarrée
   * depuis « zones d'hier restent à faire » (D-025). Absent : le jour du
   * départ, à la ferme.
   */
  jour?: string;
};

/** Un arrosage gardé dans l'appareil : son identifiant, sa valeur et l'appareil qui l'a écrit le dernier. */
export type ArrosageRange = { id: string; arrosage: Arrosage; appareil: string };

/** Au plus la plus grande dose habituelle d'une semaine : au-delà, c'est une erreur de frappe (bon sens, D-013). */
const MM_PAR_ARROSAGE_MAX = DOSE_MM_MAX;
/** Le plus long minuteur : 24 heures, la limite de l'Horloge d'Android et de la passerelle (passerelle-android/README.md). */
const DUREE_MAX_MINUTES = MINUTES_PAR_JOUR;
/** Une fin plus ancienne n'est plus montrée à l'ouverture de l'appli : la journée de travail est passée. */
const FIN_RECENTE_MS = 12 * MILLISECONDES_PAR_HEURE;
/**
 * Sans passerelle, l'appli sonne à la fin si elle est ouverte (étage B). Une
 * fin remarquée plus tard (l'appli fermée, rouverte longtemps après) ne
 * sonne pas : l'arrosage est fini depuis longtemps, la feuille le dit.
 */
const SONNERIE_EN_RETARD_MAX_MS = 2 * MILLISECONDES_PAR_MINUTE;

const CLES = ['alarme', 'arreteLe', 'debut', 'facon', 'mm', 'mmParHeure', 'zone'].join();
const CLES_AVEC_JOUR = ['alarme', 'arreteLe', 'debut', 'facon', 'jour', 'mm', 'mmParHeure', 'zone'].join();

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function estMmDArrosage(x: unknown): x is number {
  return typeof x === 'number' && x > 0 && estAuDixieme(x, MM_PAR_ARROSAGE_MAX);
}

/** La durée d'un arrosage, en minutes entières (§ 4.2 point 2 : mm ÷ mm/h, une minute au moins). */
export function dureeDe(arrosage: Pick<Arrosage, 'mm' | 'mmParHeure'>): number {
  const minutes = dureeEnMinutes(arrosage.mm, arrosage.mmParHeure);
  if (minutes === null) throw new Error('Arrosage sans durée');
  return minutes;
}

/** L'heure de la fin, en millisecondes depuis 1970. */
export function finDe(arrosage: Arrosage): number {
  return arrosage.debut + dureeDe(arrosage) * MILLISECONDES_PAR_MINUTE;
}

/** Le jour du planning pour lequel un arrosage compte : le sien s'il est noté, sinon celui de son départ, à la ferme. */
export function jourDeLArrosage(arrosage: Pick<Arrosage, 'debut' | 'jour'>): string {
  return arrosage.jour ?? jourEnChiffres(new Date(arrosage.debut));
}

/** Un jour noté sur un arrosage : un jour passé de la semaine de son départ (D-025). */
function estJourDuPlanning(jour: unknown, debut: number): jour is string {
  if (!estJour(jour)) return false;
  const jourDuDepart = jourEnChiffres(new Date(debut));
  return jour < jourDuDepart && lundiDe(jour) === lundiDe(jourDuDepart);
}

/**
 * Le jour du planning à noter sur un arrosage qui part à `debut` : seulement
 * un jour passé de sa semaine (D-025) ; sinon rien, et il compte pour le
 * jour de son départ (une ligne de dimanche démarrée le lundi, par exemple).
 */
export function jourANoter(jour: string | undefined, debut: number): string | undefined {
  return estJourDuPlanning(jour, debut) ? jour : undefined;
}

/** Vrai pour un arrosage bien formé (la même règle pour l'appli, le serveur et le fichier de sauvegarde). */
export function estArrosageValide(valeur: unknown): valeur is Arrosage {
  if (!estObjet(valeur)) return false;
  const cles = Object.keys(valeur).sort().join();
  if (cles !== CLES && cles !== CLES_AVEC_JOUR) return false;
  const { zone, facon, mm, mmParHeure, debut, arreteLe, alarme } = valeur;
  if (typeof zone !== 'string' || !zoneParId(zone)) return false;
  if (!(FACONS as readonly unknown[]).includes(facon) || !(ALARMES as readonly unknown[]).includes(alarme)) return false;
  if (!estMmDArrosage(mm)) return false;
  if (typeof mmParHeure !== 'number' || !Number.isFinite(mmParHeure) || mmParHeure <= 0 || mmParHeure > MM_PAR_HEURE_MAX) return false;
  const minutes = dureeEnMinutes(mm, mmParHeure);
  if (minutes === null || minutes > DUREE_MAX_MINUTES) return false;
  if (typeof debut !== 'number' || !Number.isSafeInteger(debut) || debut <= 0) return false;
  if (cles === CLES_AVEC_JOUR && !estJourDuPlanning(valeur.jour, debut)) return false;
  if (arreteLe === null) return true;
  return typeof arreteLe === 'number' && Number.isSafeInteger(arreteLe) && arreteLe >= debut && arreteLe < debut + minutes * MILLISECONDES_PAR_MINUTE;
}

/** En cours, allé au bout (« fini »), ou arrêté plus tôt. */
export type EtatDArrosage = 'en-cours' | 'fini' | 'arrete';

export function etatDe(arrosage: Arrosage, maintenant: number): EtatDArrosage {
  if (arrosage.arreteLe !== null) return 'arrete';
  return maintenant < finDe(arrosage) ? 'en-cours' : 'fini';
}

/**
 * Les mm arrosés (§ 4.2 point 5) : allé au bout, les mm demandés ; arrêté
 * plus tôt, les mm du temps écoulé, arrondis au dixième ; `null` en cours.
 */
export function mmArroses(arrosage: Arrosage, maintenant: number): number | null {
  const etat = etatDe(arrosage, maintenant);
  if (etat === 'en-cours') return null;
  if (etat === 'fini' || arrosage.arreteLe === null) return arrosage.mm;
  const duree = finDe(arrosage) - arrosage.debut;
  return arrondir((arrosage.mm * (arrosage.arreteLe - arrosage.debut)) / duree, 1);
}

/** Le temps qui reste, en millisecondes ; 0 une fois fini ou arrêté. */
export function resteMs(arrosage: Arrosage, maintenant: number): number {
  return etatDe(arrosage, maintenant) === 'en-cours' ? finDe(arrosage) - maintenant : 0;
}

/** La part du temps écoulée, de 0 à 1, pour la barre d'avancement. */
export function avancement(arrosage: Arrosage, maintenant: number): number {
  const duree = finDe(arrosage) - arrosage.debut;
  return Math.min(1, Math.max(0, (maintenant - arrosage.debut) / duree));
}

/** « 12:34 », « 1:40:00 » : le temps qui reste, à la seconde (arrondi au-dessus, 0:00 à la fin seulement). */
export function ecrireReste(ms: number): string {
  const secondes = Math.ceil(Math.max(0, ms) / MILLISECONDES_PAR_SECONDE);
  const minutesEnTout = Math.floor(secondes / SECONDES_PAR_MINUTE);
  const heures = Math.floor(minutesEnTout / MINUTES_PAR_HEURE);
  const deuxChiffres = (n: number) => String(n).padStart(2, '0');
  const reste = `${deuxChiffres(secondes % SECONDES_PAR_MINUTE)}`;
  return heures > 0 ? `${heures}:${deuxChiffres(minutesEnTout % MINUTES_PAR_HEURE)}:${reste}` : `${minutesEnTout}:${reste}`;
}

/** « 10 », « 6,5 » : des mm d'arrosage, sans zéro inutile. */
export function ecrireMmDArrosage(mm: number): string {
  return ecrireNombre(mm, 1);
}

/** « Aspersion », « Goutte-à-goutte » */
export function nomDeLaFacon(facon: Facon): string {
  return facon === 'aspersion' ? 'Aspersion' : 'Goutte-à-goutte';
}

/** L'autre moitié d'un bloc B (« B1 sud » pour « B1 nord ») ; `null` pour un bloc fleurs ou un tunnel. */
export function autreMoitie(zone: Zone): Zone | null {
  if (!zone.cote) return null;
  return ZONES.find((z) => z.bloc === zone.bloc && z.cote && z.cote !== zone.cote) ?? null;
}

/** Vrai si « Deux lignes dans ce bloc » est réglé pour ce bloc (D-008). */
export type DeuxLignes = (bloc: string) => boolean;

/** Lit « Deux lignes dans ce bloc » dans les réglages. */
export function lireDeuxLignes(lire: (cle: string) => unknown): DeuxLignes {
  return (bloc) => valeurDuReglage(cleDeuxLignes(bloc), lire) === true;
}

export type RefusDeDepart = { raison: 'tourne-deja'; zone: Zone } | { raison: 'autre-moitie'; zone: Zone };

/**
 * Pourquoi une zone ne peut pas démarrer, ou `null` : elle tourne déjà
 * (quelle que soit la façon) ; ou, à l'aspersion, l'autre moitié de son bloc
 * tourne à l'aspersion : c'est le même matériel, déplacé (§ 3, § 4.2 point 3,
 * D-008), sauf « Deux lignes dans ce bloc ». En goutte-à-goutte, nord et sud
 * tournent ensemble.
 */
export function refusDeDepart(zone: Zone, facon: Facon, enCours: readonly Arrosage[], deuxLignes: DeuxLignes): RefusDeDepart | null {
  if (enCours.some((a) => a.zone === zone.id)) return { raison: 'tourne-deja', zone };
  // Un bloc fleurs ou un tunnel n'a pas d'autre moitié : « Deux lignes dans un bloc » ne le concerne pas.
  const autre = autreMoitie(zone);
  if (facon !== 'aspersion' || !autre || deuxLignes(zone.bloc)) return null;
  if (enCours.some((a) => a.zone === autre.id && a.facon === 'aspersion')) return { raison: 'autre-moitie', zone: autre };
  return null;
}

/** Ce que l'écran dit d'un refus de départ. */
export function messageDuRefus(refus: RefusDeDepart): string {
  if (refus.raison === 'tourne-deja') return `${refus.zone.nom} tourne déjà.`;
  return `${refus.zone.nom} tourne encore à l’aspersion. Le même matériel arrose le nord puis le sud du bloc : jamais les deux ensemble. Attendez la fin de ${refus.zone.nom}, ou cochez ${refus.zone.bloc} dans « Deux lignes dans un bloc », dans les réglages.`;
}

/** La dose proposée dans « Irriguer maintenant », et d'où elle vient (§ 4.2 point 1). */
export type DoseProposee = { mm: number | null; origine: string };

/**
 * Pour une zone qui n'est pas au planning de la semaine, la seule dose connue
 * est la dose habituelle du matériel, un total de la semaine, à corriger si
 * besoin, comme dans la maquette (la dose du planning : src/metier/cases.ts).
 * Sans dose habituelle, rien n'est proposé.
 */
export function doseProposee(zone: Zone, facon: Facon, lire: (cle: string) => unknown): DoseProposee {
  const dose = doseHabituelleDe(zone, facon, lire);
  return dose !== null ? { mm: dose, origine: 'dose habituelle de la semaine, à corriger si besoin' } : { mm: null, origine: 'aucune dose habituelle notée dans les réglages' };
}

export type LectureDesMm = { ok: true; mm: number } | { ok: false; message: string };

/** Lit les mm tapés pour un arrosage (la règle commune des mm tapés, src/metier/mm.ts). */
export function lireLesMm(texte: string): LectureDesMm {
  const lecture = lireDesMm(texte, MM_PAR_ARROSAGE_MAX, `Plus de ${MM_PAR_ARROSAGE_MAX} mm en un arrosage ? Vérifiez le chiffre.`);
  if (!lecture.ok) return lecture;
  if (lecture.mm === null) return { ok: false, message: 'Écrivez les mm de cet arrosage, par exemple 8.' };
  return { ok: true, mm: lecture.mm };
}

/** Un départ prêt (mm lus, mm/h connu, durée possible, zone libre), ou ce qui l'empêche. */
export type Depart =
  | { ok: true; zone: Zone; facon: Facon; mm: number; mmParHeure: number; dureeMinutes: number }
  | { ok: false; zone: Zone; message: string; manque: 'mm' | 'mm-par-heure' | 'duree' | 'zone' };

/** Prépare le départ d'une zone, d'après les mm tapés, les réglages et les minuteurs en cours. */
export function preparerDepart(zone: Zone, facon: Facon, texteMm: string, lire: (cle: string) => unknown, enCours: readonly Arrosage[]): Depart {
  const refus = refusDeDepart(zone, facon, enCours, lireDeuxLignes(lire));
  if (refus) return { ok: false, zone, message: messageDuRefus(refus), manque: 'zone' };
  const mmParHeure = mmParHeureDe(zone, facon, lire);
  if (mmParHeure === null) {
    const materiel = materielDe(zone, facon).libelle;
    return { ok: false, zone, message: `Le mm/h n’est pas encore noté pour « ${materiel} » : sans lui, la durée ne se calcule pas. Notez-le dans les réglages.`, manque: 'mm-par-heure' };
  }
  const mm = lireLesMm(texteMm);
  if (!mm.ok) return { ok: false, zone, message: mm.message, manque: 'mm' };
  const dureeMinutes = dureeDe({ mm: mm.mm, mmParHeure });
  if (dureeMinutes > DUREE_MAX_MINUTES) {
    return { ok: false, zone, message: 'Plus de 24 heures d’arrosage : vérifiez les mm de cet arrosage et le mm/h dans les réglages.', manque: 'duree' };
  }
  return { ok: true, zone, facon, mm: mm.mm, mmParHeure, dureeMinutes };
}

/** Les arrosages en cours. */
export function arrosagesEnCours(tous: readonly ArrosageRange[], maintenant: number): ArrosageRange[] {
  return tous.filter((r) => etatDe(r.arrosage, maintenant) === 'en-cours').sort((a, b) => finDe(a.arrosage) - finDe(b.arrosage));
}


/**
 * Les fins à montrer sur cet appareil : les minuteurs qu'il a démarrés, allés
 * au bout depuis moins de 12 heures, et pas encore vus. Les autres appareils
 * ne disent rien : la fin regarde celui qui arrose.
 */
export function finsAMontrer(tous: readonly ArrosageRange[], appareil: string, vus: ReadonlySet<string>, maintenant: number): ArrosageRange[] {
  return tous
    .filter((r) => r.appareil === appareil && !vus.has(r.id) && etatDe(r.arrosage, maintenant) === 'fini' && maintenant - finDe(r.arrosage) < FIN_RECENTE_MS)
    .sort((a, b) => finDe(a.arrosage) - finDe(b.arrosage));
}

/** Les fins déjà vues qu'il faut encore retenir : les autres ne seraient plus montrées de toute façon. */
export function vusAGarder(tous: readonly ArrosageRange[], vus: ReadonlySet<string>, maintenant: number): string[] {
  return tous.filter((r) => vus.has(r.id) && maintenant - finDe(r.arrosage) < FIN_RECENTE_MS).map((r) => r.id);
}

/** Sans passerelle, l'appli ouverte sonne à la fin, jusqu'à « Arrêt » (étage B) ; jamais pour une fin ancienne. */
export function doitSonner(arrosage: Arrosage, maintenant: number): boolean {
  return arrosage.alarme === 'sans-passerelle' && etatDe(arrosage, maintenant) === 'fini' && maintenant - finDe(arrosage) < SONNERIE_EN_RETARD_MAX_MS;
}

/** La zone proposée en une touche à la fin d'un minuteur (§ 4.2 point 3). */
export type ZoneSuivante = { zone: Zone; mm: number; deplacer: boolean };

/**
 * À la fin d'un minuteur d'aspersion sur une moitié de bloc, l'autre moitié,
 * avec la même dose, si elle ne tourne pas et n'a pas déjà été arrosée à
 * l'aspersion le même jour (D-022). Pour une ligne du planning, c'est le
 * planning du jour qui décide (src/metier/cases.ts, D-025). `deplacer` : le
 * matériel est à déplacer, sauf « Deux lignes dans ce bloc ».
 */
export function zoneSuivante(fini: Arrosage, tous: readonly Arrosage[], deuxLignes: DeuxLignes, maintenant: number): ZoneSuivante | null {
  const zone = zoneParId(fini.zone);
  if (fini.facon !== 'aspersion' || !zone) return null;
  const autre = autreMoitie(zone);
  if (!autre) return null;
  const jour = jourEnChiffres(new Date(fini.debut));
  const tourne = (a: Arrosage) => etatDe(a, maintenant) === 'en-cours';
  const dejaArrosee = (a: Arrosage) => a.facon === 'aspersion' && jourEnChiffres(new Date(a.debut)) === jour;
  if (tous.some((a) => a.zone === autre.id && (tourne(a) || dejaArrosee(a)))) return null;
  return { zone: autre, mm: fini.mm, deplacer: !deuxLignes(zone.bloc) };
}
