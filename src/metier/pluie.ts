/**
 * La pluie (cahier des charges, § 4.8) : celle que François lit sur son
 * pluviomètre et note (« mesurée »), celle que l'appli garde chaque jour pour
 * le lendemain (« prévue », annoncée la veille), et l'historique qui met côte
 * à côte la prévue, l'estimée (par le modèle météo, après coup) et la
 * mesurée. Ce sont trois natures distinctes (AGENTS.md) : l'historique les
 * garde séparées ; seul le déficit prend la mesurée à la place de l'estimée
 * du jour.
 */
import { ajouterJours, ecrireJourDuMois, ecrireJourEtDate, estJour, lundiDe } from './calendrier.ts';
import { NOTE_LONGUEUR_MAX } from './compteurs.ts';
import type { Etendue } from './consommation.ts';
import { capitale, jourEnChiffres } from './dates.ts';
import { arrondir, chiffresDuJour, ecrireMm, JOURS_D_HISTORIQUE, PLUIE_MM_MAX, type LectureMeteo } from './meteo.ts';
import { INCONNU, lireNombre } from './nombres.ts';

/** La pluie notée au pluviomètre : une ligne par jour, dont l'identifiant est le jour (« 2026-12-01 »). */
export const COLLECTION_PLUIES = 'pluies';
/** La pluie prévue, gardée la veille : une ligne par jour, dont l'identifiant est le jour. L'appli l'écrit seule. */
export const COLLECTION_PREVISIONS = 'previsions';

/** Une pluie notée : les mm lus au pluviomètre et une note facultative (vide sans note). */
export type PluieNotee = { mm: number; note: string };
/** La pluie prévue d'un jour, telle qu'annoncée la veille. */
export type PluiePrevue = { mm: number };

/** Au-delà, c'est une erreur de lecture ou de frappe (bon sens, pas agronomie, comme D-013). */
export const PLUIE_NOTEE_MM_MAX = 500;
/** Un pluviomètre se lit au dixième de mm au mieux. */
const DECIMALES_DE_PLUIE = 1;
export const DIXIEMES_PAR_MM = 10;
/** Écart toléré sur des mm ramenés en dixièmes (calcul en virgule flottante), bien sous le dixième. */
const TOLERANCE = 1e-6;
/** Aucune pluie avant l'an 2000 ni après 2100 : ce serait une erreur de saisie. */
export const PREMIER_JOUR_DE_PLUIE = '2000-01-01';
const DERNIER_JOUR_DE_PLUIE = '2100-12-31';

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** Des mm de 0 à `max`, au dixième près (la même règle pour les mm d'un arrosage, src/metier/arrosages.ts). */
export function estAuDixieme(x: unknown, max: number): x is number {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > max) return false;
  const dixiemes = x * DIXIEMES_PAR_MM;
  return Math.abs(dixiemes - Math.round(dixiemes)) < TOLERANCE;
}

/** Un jour de pluie bien écrit, qui existe, entre 2000 et 2100. */
function estJourDePluie(x: unknown): x is string {
  return estJour(x) && x >= PREMIER_JOUR_DE_PLUIE && x <= DERNIER_JOUR_DE_PLUIE;
}

/** Vrai pour une pluie notée bien formée (la même règle pour l'appli, le serveur et le fichier de sauvegarde). */
export function estPluieNoteeValide(jour: string, valeur: unknown): valeur is PluieNotee {
  if (!estJourDePluie(jour) || !estObjet(valeur) || Object.keys(valeur).sort().join() !== 'mm,note') return false;
  return estAuDixieme(valeur.mm, PLUIE_NOTEE_MM_MAX) && typeof valeur.note === 'string' && valeur.note.length <= NOTE_LONGUEUR_MAX;
}

/** Vrai pour une pluie prévue bien formée, aux mêmes bornes que la lecture d'Open-Meteo. */
export function estPluiePrevueValide(jour: string, valeur: unknown): valeur is PluiePrevue {
  return estJourDePluie(jour) && estObjet(valeur) && Object.keys(valeur).join() === 'mm' && estAuDixieme(valeur.mm, PLUIE_MM_MAX);
}

/** Ce que François tape dans « Noter la pluie », tel quel. */
export type SaisieDePluie = { jour: string; mm: string; note: string };

export type LectureDeLaPluie = { ok: true; jour: string; pluie: PluieNotee } | { ok: false; message: string };

const refus = (message: string): LectureDeLaPluie => ({ ok: false, message });

/**
 * Lit et vérifie une pluie tapée par François ; `aujourdHui` : le jour à la
 * ferme. Rien n'est arrondi en douce : des mm à plus d'une décimale sont
 * refusés, avec ce qu'il faut écrire.
 */
export function lireLaPluie(saisie: SaisieDePluie, aujourdHui: string): LectureDeLaPluie {
  const jour = saisie.jour.trim();
  if (!estJour(jour)) return refus('Indiquez le jour de la pluie.');
  if (jour < PREMIER_JOUR_DE_PLUIE) return refus('Indiquez un jour à partir du 1er janvier 2000.');
  if (jour > aujourdHui) return refus('Ce jour n’est pas encore passé : vérifiez le jour de la pluie.');

  const mm = lireNombre(saisie.mm);
  if (mm.ok && mm.valeur === null) return refus('Écrivez les mm lus sur votre pluviomètre, par exemple 4,5.');
  if (!mm.ok || mm.valeur === null || mm.valeur < 0) return refus('Ces mm ne se lisent pas : écrivez un nombre, par exemple 4,5.');
  if (mm.valeur > PLUIE_NOTEE_MM_MAX) return refus(`Plus de ${PLUIE_NOTEE_MM_MAX} mm en un jour ? Vérifiez la lecture.`);
  if (!estAuDixieme(mm.valeur, PLUIE_NOTEE_MM_MAX)) return refus('Écrivez les mm avec une décimale au plus, par exemple 4,5.');

  const note = saisie.note.trim();
  if (note.length > NOTE_LONGUEUR_MAX) return refus(`La note est trop longue : ${NOTE_LONGUEUR_MAX} caractères au plus.`);
  return { ok: true, jour, pluie: { mm: mm.valeur, note } };
}

/** Le formulaire d'une pluie déjà notée, pour la modifier. */
export function saisieDeLaPluie(jour: string, pluie: PluieNotee): SaisieDePluie {
  return { jour, mm: ecrireMm(pluie.mm), note: pluie.note };
}

/** La pluie d'un jour dans le déficit : celle notée au pluviomètre si elle l'est, sinon celle du modèle (§ 4.8). */
export function pluieRetenue(modeleMm: number | null, noteeMm: number | null): { mm: number | null; mesuree: boolean } {
  return noteeMm === null ? { mm: modeleMm, mesuree: false } : { mm: noteeMm, mesuree: true };
}

/**
 * Ce qu'une lecture permet de garder pour l'historique : la pluie prévue pour
 * le lendemain du jour de la lecture, à la ferme ; `null` si elle est
 * inconnue. Une lecture plus tardive du même jour la remplace : l'historique
 * garde la dernière annonce de la veille.
 */
export function previsionAGarder(lecture: LectureMeteo): { jour: string; prevue: PluiePrevue } | null {
  const demain = ajouterJours(jourEnChiffres(new Date(lecture.luLe)), 1);
  const mm = lecture.jours.find((j) => j.jour === demain)?.pluieMm ?? null;
  return mm === null ? null : { jour: demain, prevue: { mm } };
}

/** Les périodes de l'historique : les 7, 30 ou 90 derniers jours, aujourd'hui compris ; 30 par défaut (§ 4.8). */
export const PERIODES_DE_PLUIE = [7, 30, JOURS_D_HISTORIQUE] as const;
export type PeriodeDePluie = (typeof PERIODES_DE_PLUIE)[number];
export const PERIODE_DE_PLUIE_PAR_DEFAUT: PeriodeDePluie = 30;
/** Au-delà, une barre par semaine (du lundi au dimanche) : celles d'un jour seraient trop fines. */
const JOURS_MAX_EN_BARRES_D_UN_JOUR = 31;

export type Nature = 'prevue' | 'estimee' | 'mesuree';
const NATURES: readonly Nature[] = ['prevue', 'estimee', 'mesuree'];

/** Un jour de l'historique : ses trois chiffres, chacun `null` s'il est inconnu. */
export type JourDePluie = { jour: string } & Record<Nature, number | null>;

/** Ce que l'appli sait de chaque nature : la dernière lecture (l'estimée), les prévisions gardées et les pluies notées. */
export type SourcesDePluie = {
  lecture: LectureMeteo | null;
  prevues: ReadonlyMap<string, number>;
  mesurees: ReadonlyMap<string, number>;
};

/**
 * Les jours d'une période, bornes comprises, du plus ancien au plus récent
 * (l'historique, et le tableur des précipitations, D-028). Aujourd'hui n'est
 * pas fini : sa pluie n'est pas encore estimée (celle de la lecture n'est
 * qu'une prévision), elle reste inconnue jusqu'au lendemain ; un jour sorti
 * de la dernière lecture n'a plus d'estimée.
 */
export function joursDeLaPeriode({ du, au }: Etendue, aujourdHui: string, sources: SourcesDePluie): JourDePluie[] {
  const jours: JourDePluie[] = [];
  for (let jour = du; jour <= au; jour = ajouterJours(jour, 1)) {
    jours.push({
      jour,
      prevue: sources.prevues.get(jour) ?? null,
      estimee: jour < aujourdHui ? (chiffresDuJour(sources.lecture, jour, aujourdHui)?.pluieMm ?? null) : null,
      mesuree: sources.mesurees.get(jour) ?? null,
    });
  }
  return jours;
}

/** Les `nombre` derniers jours, aujourd'hui compris (comme la maquette), du plus ancien au plus récent. */
export function joursDeLHistorique(nombre: number, aujourdHui: string, sources: SourcesDePluie): JourDePluie[] {
  return joursDeLaPeriode({ du: ajouterJours(aujourdHui, 1 - nombre), au: aujourdHui }, aujourdHui, sources);
}

/**
 * Une somme de mm sur des jours : celle des jours où le chiffre est connu,
 * avec leur nombre, pour le dire à l'écran ; `null` si aucun ne l'est. Une
 * pluie non notée n'est pas un zéro : elle n'est pas comptée.
 */
export type Somme = { mm: number | null; joursConnus: number; jours: number };

export function sommeDe(jours: readonly JourDePluie[], nature: Nature): Somme {
  const connus = jours.map((j) => j[nature]).filter((mm): mm is number => mm !== null);
  const total = connus.reduce((somme, mm) => somme + mm, 0);
  return { mm: connus.length === 0 ? null : arrondir(total, DECIMALES_DE_PLUIE), joursConnus: connus.length, jours: jours.length };
}

/** Une barre du graphique : un jour, ou une semaine (tronquée aux bords de la période), et ses trois sommes. */
export type BarreDePluie = { debut: string; fin: string } & Record<Nature, Somme>;

/** Les barres d'une période : une par jour, ou une par semaine au-delà de 31 jours. */
export function barresDeLHistorique(jours: readonly JourDePluie[]): { parSemaine: boolean; barres: BarreDePluie[] } {
  const parSemaine = jours.length > JOURS_MAX_EN_BARRES_D_UN_JOUR;
  const groupes = new Map<string, JourDePluie[]>();
  for (const jour of jours) {
    const cle = parSemaine ? lundiDe(jour.jour) : jour.jour;
    groupes.set(cle, [...(groupes.get(cle) ?? []), jour]);
  }
  const barres = [...groupes.values()].map((groupe) => ({
    debut: groupe[0]?.jour ?? '',
    fin: groupe.at(-1)?.jour ?? '',
    prevue: sommeDe(groupe, 'prevue'),
    estimee: sommeDe(groupe, 'estimee'),
    mesuree: sommeDe(groupe, 'mesuree'),
  }));
  return { parSemaine, barres };
}

/** « 4,5 mm », « — » */
export function ecrireSomme(somme: Somme): string {
  return somme.mm === null ? INCONNU : `${ecrireMm(somme.mm)} mm`;
}

/** « 12 jours sur 30 », « aucun jour sur 7 » ; vide quand tous les jours sont connus. */
export function ecrireJoursConnus(somme: Somme): string {
  if (somme.joursConnus === somme.jours) return '';
  if (somme.joursConnus === 0) return `aucun jour sur ${somme.jours}`;
  return `${somme.joursConnus} ${somme.joursConnus > 1 ? 'jours' : 'jour'} sur ${somme.jours}`;
}

/** « du 2 au 8 novembre », « du 30 novembre au 6 décembre » */
export function ecrireDuAu(debut: string, fin: string): string {
  const finEcrite = ecrireJourDuMois(`${fin}T00:00`);
  const debutEcrit = ecrireJourDuMois(`${debut}T00:00`);
  const memeMois = debut.slice(0, 7) === fin.slice(0, 7);
  return `du ${memeMois ? (debutEcrit.split(' ')[0] ?? debutEcrit) : debutEcrit} au ${finEcrite}`;
}

/**
 * Le jour qui nomme une barre : le sien, ou le lundi de sa semaine, même
 * avant le début de la période (comme la maquette et le graphique de
 * consommation).
 */
export function jourDeLaBarre(barre: BarreDePluie, parSemaine: boolean): string {
  return parSemaine ? lundiDe(barre.debut) : barre.debut;
}

/** « Mardi 1er décembre » pour une barre d'un jour, « Semaine du 30 novembre » pour une semaine. */
export function nomDeLaBarreDePluie(barre: BarreDePluie, parSemaine: boolean): string {
  const jour = jourDeLaBarre(barre, parSemaine);
  return parSemaine ? `Semaine du ${ecrireJourDuMois(`${jour}T00:00`)}` : capitale(ecrireJourEtDate(jour));
}

const NOMS_DES_NATURES: Readonly<Record<Nature, string>> = { prevue: 'prévue', estimee: 'estimée', mesuree: 'mesurée' };

/** « prévue 4,2 mm · estimée — · mesurée 4,5 mm (2 jours sur 7) » : les trois chiffres d'une barre. */
export function ecrireLaBarreDePluie(barre: BarreDePluie): string {
  return NATURES.map((nature) => {
    const somme = barre[nature];
    const joursConnus = somme.jours > 1 && somme.mm !== null ? ecrireJoursConnus(somme) : '';
    return `${NOMS_DES_NATURES[nature]} ${ecrireSomme(somme)}${joursConnus ? ` (${joursConnus})` : ''}`;
  }).join(' · ');
}

/** Le premier jour dont la prévision est gardée, ou `null` : avant lui, rien de « prévu ». */
export function premierJourPrevu(prevues: ReadonlyMap<string, number>): string | null {
  const jours = [...prevues.keys()].sort();
  return jours[0] ?? null;
}
