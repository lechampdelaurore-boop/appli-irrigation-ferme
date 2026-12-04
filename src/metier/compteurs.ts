/**
 * Les relevés des compteurs d'eau (cahier des charges, § 4.6 ; maquette
 * version 17 ; D-018) : deux compteurs, eau potable et forage. François note
 * l'index lu, en m³ à trois décimales ; l'appli en tire le volume depuis le
 * relevé précédent, le nombre de jours et la moyenne par jour. Un index
 * incohérent avec les relevés d'avant ou d'après est refusé, sauf compteur
 * remplacé.
 *
 * Ce fichier est la seule source de ces règles : l'écran, le serveur et le
 * futur export tableur (étape 9) prennent ici les mêmes chiffres.
 */
import { ecrireDateComplete, ecrireHeureDe, ecrireJourDuMois, minutesDeLaFerme } from './calendrier.ts';
import { capitale } from './dates.ts';
import { ecrireNombre, INCONNU, lireNombre } from './nombres.ts';
import { MINUTES_PAR_JOUR } from './temps.ts';

export type Compteur = 'eau-potable' | 'forage';

export const COMPTEURS: readonly { cle: Compteur; nom: string }[] = [
  { cle: 'eau-potable', nom: 'Eau potable' },
  { cle: 'forage', nom: 'Forage' },
];

/** La collection des relevés : une ligne par relevé (D-013), d'identifiant tiré au hasard. */
export const COLLECTION_RELEVES = 'releves';

/** Un relevé, tel qu'il est gardé. */
export type Releve = {
  compteur: Compteur;
  /** Date et heure du relevé, à la ferme, à la minute : « 2026-07-06T07:50 ». */
  dateHeure: string;
  /** Index lu, en m³, trois décimales au plus (le litre). */
  indexM3: number;
  /** Compteur remplacé depuis le relevé précédent : l'index est celui du nouveau compteur, compté depuis zéro. */
  remplace: boolean;
  /** Dernier index de l'ancien compteur, en m³ : facultatif, et seulement pour un compteur remplacé. */
  ancienIndexM3: number | null;
  /** Note facultative ; vide sans note. */
  note: string;
};

/** Un relevé et son identifiant de ligne. */
export type ReleveRange = { id: string; releve: Releve };

/** Un index se lit au litre près : trois décimales de m³. */
export const LITRES_PAR_M3 = 1000;
/** Écart toléré sur un index lu en m³ et ramené en litres (calcul en virgule flottante), bien sous le litre. */
const TOLERANCE_LITRES = 1e-3;
/** Huit chiffres avant la virgule au plus, au litre près (bon sens, pas agronomie, comme D-013). */
export const INDEX_M3_MAX = 99_999_999.999;
/** Une note tient en quelques mots. */
export const NOTE_LONGUEUR_MAX = 500;
/** Aucun relevé avant l'an 2000 ni après 2100 : ce serait une erreur de saisie. */
const PREMIERE_DATE_HEURE = '2000-01-01T00:00';
const DERNIERE_DATE_HEURE = '2100-12-31T23:59';
/** Décimales d'un index ou d'un volume à l'écran : le litre. */
const DECIMALES_M3 = 3;
/** Décimales d'un nombre de jours à l'écran. */
const DECIMALES_JOURS = 1;
/** En français, « 1,5 jour » mais « 2 jours » : le pluriel commence à deux. */
const PLURIEL_DES = 2;

const CLES_DU_RELEVE: readonly (keyof Releve)[] = ['compteur', 'dateHeure', 'indexM3', 'remplace', 'ancienIndexM3', 'note'];

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** Vrai pour un index acceptable : un nombre de m³ de 0 à 99 999 999,999, au litre près. */
export function estIndexValide(x: unknown): x is number {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > INDEX_M3_MAX) return false;
  const litres = x * LITRES_PAR_M3;
  return Math.abs(litres - Math.round(litres)) < TOLERANCE_LITRES;
}

/** Vrai pour une date-heure de relevé bien écrite, qui existe, entre 2000 et 2100. */
function estDateHeureValide(x: unknown): x is string {
  return typeof x === 'string' && minutesDeLaFerme(x) !== null && x >= PREMIERE_DATE_HEURE && x <= DERNIERE_DATE_HEURE;
}

/** Vrai si `valeur` est un relevé bien formé (la même règle pour l'appli, le serveur et le fichier de sauvegarde). */
export function estReleveValide(valeur: unknown): valeur is Releve {
  if (!estObjet(valeur)) return false;
  const cles = Object.keys(valeur);
  if (cles.length !== CLES_DU_RELEVE.length || !CLES_DU_RELEVE.every((cle) => Object.hasOwn(valeur, cle))) return false;
  const { compteur, dateHeure, indexM3, remplace, ancienIndexM3, note } = valeur;
  return (
    COMPTEURS.some((c) => c.cle === compteur) &&
    estDateHeureValide(dateHeure) &&
    estIndexValide(indexM3) &&
    typeof remplace === 'boolean' &&
    (ancienIndexM3 === null || (remplace && estIndexValide(ancienIndexM3))) &&
    typeof note === 'string' &&
    note.length <= NOTE_LONGUEUR_MAX
  );
}

export function nomDuCompteur(compteur: Compteur): string {
  return COMPTEURS.find((c) => c.cle === compteur)?.nom ?? compteur;
}

/** Arrondi au litre : retire les poussières du calcul en virgule flottante (5,131999… devient 5,132). */
function auLitre(m3: number): number {
  return Math.round(m3 * LITRES_PAR_M3) / LITRES_PAR_M3;
}

/** Du plus ancien au plus récent ; deux relevés à la même minute (venus de deux appareils) se rangent par identifiant. */
export function trierReleves<T extends ReleveRange>(releves: readonly T[]): T[] {
  return [...releves].sort((a, b) => (a.releve.dateHeure === b.releve.dateHeure ? (a.id < b.id ? -1 : 1) : a.releve.dateHeure < b.releve.dateHeure ? -1 : 1));
}

/**
 * Ce que l'appli sait du volume depuis le relevé précédent :
 * - `premier` : premier relevé du compteur, rien avant ;
 * - `connu` : le volume est calculé ;
 * - `ancien-index-inconnu` : compteur remplacé sans le dernier index de l'ancien ;
 * - `incoherent` : un relevé contredit le précédent (deux appareils, une
 *   suppression) ; le volume est inconnu et le relevé est à vérifier.
 */
type EtatDuVolume = 'premier' | 'connu' | 'ancien-index-inconnu' | 'incoherent';

export type ReleveCalcule = ReleveRange & {
  etat: EtatDuVolume;
  /** m³ depuis le relevé précédent, au litre près ; `null` s'il n'est pas connu. */
  volumeM3: number | null;
  /** Jours écoulés depuis le relevé précédent, sur l'horloge de la ferme ; `null` pour le premier. */
  jours: number | null;
  /** m³ par jour ; `null` sous un jour d'écart, ou sans volume. */
  moyenneM3ParJour: number | null;
};

/** Le volume entre deux relevés qui se suivent, et ce que l'appli en sait. */
function volumeEntre(precedent: Releve, releve: Releve, jours: number): Pick<ReleveCalcule, 'etat' | 'volumeM3'> {
  let volume: number;
  if (releve.remplace) {
    if (releve.ancienIndexM3 === null) return { etat: 'ancien-index-inconnu', volumeM3: null };
    // L'ancien compteur jusqu'à son dernier index, puis le nouveau depuis zéro.
    if (releve.ancienIndexM3 < precedent.indexM3) return { etat: 'incoherent', volumeM3: null };
    volume = releve.ancienIndexM3 - precedent.indexM3 + releve.indexM3;
  } else {
    if (releve.indexM3 < precedent.indexM3) return { etat: 'incoherent', volumeM3: null };
    volume = releve.indexM3 - precedent.indexM3;
  }
  // De l'eau passée en zéro minute : deux relevés à la même minute qui se contredisent.
  if (jours === 0 && volume > 0) return { etat: 'incoherent', volumeM3: null };
  return { etat: 'connu', volumeM3: auLitre(volume) };
}

/**
 * Les relevés d'un compteur, du plus ancien au plus récent, chacun avec son
 * volume depuis le précédent, le nombre de jours écoulés et la moyenne par
 * jour (« — » sous un jour d'écart, § 4.6).
 */
export function calculerReleves(releves: readonly ReleveRange[]): ReleveCalcule[] {
  const tries = trierReleves(releves);
  return tries.map((courant, i): ReleveCalcule => {
    const precedent = tries[i - 1];
    if (!precedent) return { ...courant, etat: 'premier', volumeM3: null, jours: null, moyenneM3ParJour: null };
    const jours = ((minutesDeLaFerme(courant.releve.dateHeure) ?? 0) - (minutesDeLaFerme(precedent.releve.dateHeure) ?? 0)) / MINUTES_PAR_JOUR;
    const { etat, volumeM3 } = volumeEntre(precedent.releve, courant.releve, jours);
    const moyenneM3ParJour = volumeM3 !== null && jours >= 1 ? volumeM3 / jours : null;
    return { ...courant, etat, volumeM3, jours, moyenneM3ParJour };
  });
}

/** « 1 219,004 » : un index ou un volume, en m³, toujours au litre (trois décimales). */
export function ecrireM3(m3: number | null): string {
  return ecrireNombre(m3, DECIMALES_M3, DECIMALES_M3);
}

/**
 * « 7 jours », « 1 jour », « 3,5 jours », « 0,5 jour » ; « moins d’un jour »
 * quand l'écart s'arrondit à zéro (deux relevés à quelques minutes), jamais
 * « 0 jour » (recette du 4 décembre 2026).
 */
export function ecrireJours(jours: number): string {
  const arrondi = Math.round(jours * 10 ** DECIMALES_JOURS) / 10 ** DECIMALES_JOURS;
  if (arrondi === 0) return 'moins d’un jour';
  return `${ecrireNombre(arrondi, DECIMALES_JOURS)} ${arrondi >= PLURIEL_DES ? 'jours' : 'jour'}`;
}

/** La ligne de l'historique qui dit le volume (maquette version 17). */
export function ecrireLeVolume(calcule: ReleveCalcule): string {
  const { etat, volumeM3, jours, moyenneM3ParJour } = calcule;
  if (etat === 'premier') return 'Premier relevé';
  if (etat === 'ancien-index-inconnu') return `Volume : ${INCONNU} (dernier index de l’ancien compteur non noté)`;
  if (etat === 'incoherent' || volumeM3 === null || jours === null) return `Volume : ${INCONNU} (ce relevé contredit le relevé d’avant : vérifiez-le)`;
  const moyenne = moyenneM3ParJour === null ? `${INCONNU} par jour` : `${ecrireM3(moyenneM3ParJour)} m³ par jour`;
  return `${ecrireM3(volumeM3)} m³ en ${ecrireJours(jours)} · ${moyenne}`;
}

/** Ce que François tape dans « Nouveau relevé » ou « Modifier le relevé », tel quel. */
export type Saisie = { dateHeure: string; index: string; remplace: boolean; ancienIndex: string; note: string };

export type LectureDuReleve = { ok: true; releve: Releve } | { ok: false; message: string };

const refus = (message: string): LectureDuReleve => ({ ok: false, message });

/** « 6 juillet (1 219,004 m³) » */
function dateEtIndex(releve: Releve): string {
  return `${ecrireJourDuMois(releve.dateHeure)} (${ecrireM3(releve.indexM3)} m³)`;
}

/** Un champ « date et heure » peut donner les secondes : la minute suffit. */
function aLaMinute(saisie: string): string {
  const texte = saisie.trim();
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(texte) ? texte.slice(0, 16) : texte;
}

/**
 * Le contrôle par date, dans les deux sens (§ 4.6) : face au relevé
 * précédent et au suivant du même compteur, y compris pour un relevé ancien
 * ajouté ou corrigé. `autres` : les relevés de ce compteur, sans celui qu'on
 * modifie.
 */
function controlerParDate(releve: Releve, autres: readonly Releve[]): string | null {
  const memeMinute = autres.find((r) => r.dateHeure === releve.dateHeure);
  if (memeMinute) {
    return `Un relevé de ce compteur est déjà noté le ${ecrireJourDuMois(memeMinute.dateHeure)} à ${ecrireHeureDe(memeMinute.dateHeure)} : modifiez-le plutôt, ou changez l’heure.`;
  }
  const tries = [...autres].sort((a, b) => (a.dateHeure < b.dateHeure ? -1 : 1));
  const precedent = tries.filter((r) => r.dateHeure < releve.dateHeure).at(-1);
  const suivant = tries.find((r) => r.dateHeure > releve.dateHeure);
  if (precedent) {
    if (!releve.remplace && releve.indexM3 < precedent.indexM3) {
      return `Cet index est plus petit que celui du ${dateEtIndex(precedent)}. Vérifiez la lecture, ou cochez « Compteur remplacé ».`;
    }
    if (releve.remplace && releve.ancienIndexM3 !== null && releve.ancienIndexM3 < precedent.indexM3) {
      return `Le dernier index de l’ancien compteur est plus petit que celui du ${dateEtIndex(precedent)}. Vérifiez la lecture.`;
    }
  }
  if (suivant) {
    if (!suivant.remplace && releve.indexM3 > suivant.indexM3) {
      return `Cet index est plus grand que celui du relevé suivant, le ${dateEtIndex(suivant)}. Vérifiez la date et l’index.`;
    }
    if (suivant.remplace && suivant.ancienIndexM3 !== null && releve.indexM3 > suivant.ancienIndexM3) {
      return `Cet index est plus grand que le dernier index de l’ancien compteur, noté le ${ecrireJourDuMois(suivant.dateHeure)} (${ecrireM3(suivant.ancienIndexM3)} m³). Vérifiez la date et l’index.`;
    }
  }
  return null;
}

/**
 * Lit et vérifie un relevé tapé par François. `autres` : les relevés déjà
 * notés de ce compteur, sans celui qu'on modifie ; `maintenant` : la
 * date-heure à la ferme. Rien n'est arrondi en douce : un index à plus de
 * trois décimales est refusé, avec ce qu'il faut écrire.
 */
export function lireLeReleve(compteur: Compteur, saisie: Saisie, autres: readonly Releve[], maintenant: string): LectureDuReleve {
  const dateHeure = aLaMinute(saisie.dateHeure);
  if (minutesDeLaFerme(dateHeure) === null) return refus('Indiquez la date et l’heure du relevé.');
  if (dateHeure < PREMIERE_DATE_HEURE) return refus('Indiquez une date à partir du 1er janvier 2000.');
  if (dateHeure > maintenant) return refus('Cette date n’est pas encore passée. Vérifiez le jour et l’heure du relevé.');

  const index = lireNombre(saisie.index);
  if (index.ok && index.valeur === null) return refus('Écrivez l’index lu sur le compteur, par exemple 1234,567.');
  if (!index.ok || !estIndexValide(index.valeur)) {
    return refus('Cet index ne se lit pas : écrivez les m³, avec trois décimales au plus (les litres), par exemple 1234,567.');
  }

  let ancienIndexM3: number | null = null;
  if (saisie.remplace) {
    const ancien = lireNombre(saisie.ancienIndex);
    if (!ancien.ok || (ancien.valeur !== null && !estIndexValide(ancien.valeur))) {
      return refus('Le dernier index de l’ancien compteur ne se lit pas : écrivez les m³, avec trois décimales au plus, par exemple 1234,567, ou laissez le champ vide.');
    }
    ancienIndexM3 = ancien.valeur;
  }

  const note = saisie.note.trim();
  if (note.length > NOTE_LONGUEUR_MAX) return refus(`La note est trop longue : ${NOTE_LONGUEUR_MAX} caractères au plus.`);

  const releve: Releve = { compteur, dateHeure, indexM3: index.valeur, remplace: saisie.remplace, ancienIndexM3, note };
  const message = controlerParDate(releve, autres.filter((r) => r.compteur === compteur));
  return message ? refus(message) : { ok: true, releve };
}

/** Le formulaire d'un relevé déjà noté, pour le modifier. */
export function saisieDuReleve(releve: Releve): Saisie {
  return {
    dateHeure: releve.dateHeure,
    index: ecrireM3(releve.indexM3),
    remplace: releve.remplace,
    ancienIndex: releve.ancienIndexM3 === null ? '' : ecrireM3(releve.ancienIndexM3),
    note: releve.note,
  };
}

/**
 * Avant de supprimer un relevé : dire si, sans lui, le relevé suivant
 * contredirait le précédent (le relevé d'un compteur remplacé, surtout).
 * `null` si la suppression ne rend rien incohérent.
 */
export function avertissementAvantSuppression(releves: readonly ReleveRange[], id: string): string | null {
  const avant = calculerReleves(releves);
  const rang = avant.findIndex((r) => r.id === id);
  const suivant = avant[rang + 1];
  const precedent = avant[rang - 1];
  if (rang < 0 || !suivant || !precedent || suivant.etat === 'incoherent') return null;
  const apres = calculerReleves(releves.filter((r) => r.id !== id)).find((r) => r.id === suivant.id);
  if (apres?.etat !== 'incoherent') return null;
  return `Sans lui, le relevé du ${dateEtIndex(suivant.releve)} contredira celui du ${dateEtIndex(precedent.releve)} : le volume entre les deux s’écrira « ${INCONNU} ».`;
}

/** « Lundi 6 juillet 2026 » : le titre d'un relevé dans l'historique. */
export function titreDuReleve(releve: Releve): string {
  return capitale(ecrireDateComplete(releve.dateHeure));
}
