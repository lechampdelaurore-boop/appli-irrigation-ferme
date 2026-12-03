/**
 * Les exports en tableur (cahier des charges, § 4.9 ; maquette version 17,
 * « Exporter : … » ; D-028) : un fichier par sorte de données, sur une
 * période au choix. Les arrosages faits et les relevés des compteurs pour la
 * traçabilité ; les précipitations, depuis leur historique. Chaque tableau
 * prend ses chiffres là où l'écran les prend : rien n'est recalculé ici.
 */
import type { ArrosageFait, CommentFait } from './arrosages-faits.ts';
import { jourDe } from './calendrier.ts';
import { calculerReleves, COMPTEURS, nomDuCompteur, type ReleveCalcule, type ReleveRange } from './compteurs.ts';
import type { Etendue } from './consommation.ts';
import { ecrireDuree } from './duree.ts';
import { INCONNU, pluriel } from './nombres.ts';
import { joursDeLaPeriode, type SourcesDePluie } from './pluie.ts';
import type { Facon } from './reglages.ts';
import { dateDuTableur, dateHeureDuTableur, heureDuTableur, nombreDuTableur, nomDuTableur, type Tableur } from './tableur.ts';

export type SorteDExport = 'arrosages' | 'releves' | 'pluies';

/** Ce que la feuille d'export dit d'un fichier : son titre, le début de son nom, et ce que compte chacune de ses lignes. */
type Description = { titre: string; sujet: string; singulier: string; pluriel: string };

export const EXPORTS: Readonly<Record<SorteDExport, Description>> = {
  arrosages: { titre: 'Arrosages faits', sujet: 'arrosages', singulier: 'arrosage', pluriel: 'arrosages' },
  releves: { titre: 'Relevés de compteurs', sujet: 'releves-compteurs', singulier: 'relevé', pluriel: 'relevés' },
  pluies: { titre: 'Précipitations', sujet: 'precipitations', singulier: 'jour', pluriel: 'jours' },
};

/** « Le fichier « … » compte 12 arrosages. », ou qu'il n'a que la ligne des titres. */
export function ecrireLeContenu(sorte: SorteDExport, tableur: Tableur): string {
  const { singulier, pluriel: plurielDuMot } = EXPORTS[sorte];
  if (tableur.nombre === 0) return `Le fichier « ${tableur.nom} » ne compte aucun ${singulier} sur cette période : seulement la ligne des titres.`;
  return `Le fichier « ${tableur.nom} » compte ${pluriel(tableur.nombre, singulier, plurielDuMot)}.`;
}

/** Les mm s'écrivent au dixième, comme à l'écran. */
const DECIMALES_MM = 1;
/** Un index ou un volume s'écrit au litre : trois décimales de m³, gardées. */
const DECIMALES_M3 = 3;

const FACONS_DU_TABLEUR: Readonly<Record<Facon, string>> = { aspersion: 'aspersion', 'goutte-a-goutte': 'goutte-à-goutte' };

const COMMENTS: Readonly<Record<CommentFait, string>> = {
  minuteur: 'minuteur',
  'minuteur-arrete': 'minuteur arrêté plus tôt',
  programmateur: 'programmateur (coché à la main)',
  main: 'fait à la main',
  complement: 'complément coché à la main',
};

const TITRES_DES_ARROSAGES = ['Zone', 'Façon', 'Date', 'Heure', 'mm', 'Durée', 'Comment'];

/** Le tableur des arrosages faits d'une période (src/metier/arrosages-faits.ts). */
export function tableurDesArrosages(faits: readonly ArrosageFait[], etendue: Etendue): Tableur {
  const lignes = faits.map((a) => [
    a.zone.nom,
    FACONS_DU_TABLEUR[a.facon],
    dateDuTableur(a.jour),
    a.debut === null ? INCONNU : heureDuTableur(a.debut),
    nombreDuTableur(a.mm, DECIMALES_MM),
    ecrireDuree(a.dureeMinutes),
    COMMENTS[a.comment],
  ]);
  return { nom: nomDuTableur(EXPORTS.arrosages.sujet, etendue), lignes: [TITRES_DES_ARROSAGES, ...lignes], nombre: faits.length };
}

const TITRES_DES_RELEVES = [
  'Compteur',
  'Date',
  'Index (m³)',
  'Volume depuis le précédent (m³)',
  'Compteur remplacé',
  'Dernier index de l’ancien compteur (m³)',
  'Note',
];

const m3DuTableur = (m3: number | null) => nombreDuTableur(m3, DECIMALES_M3, DECIMALES_M3);

function ligneDuReleve({ releve, volumeM3 }: ReleveCalcule): string[] {
  return [
    nomDuCompteur(releve.compteur),
    dateHeureDuTableur(releve.dateHeure),
    m3DuTableur(releve.indexM3),
    m3DuTableur(volumeM3),
    releve.remplace ? 'oui' : 'non',
    // Sans compteur remplacé, il n'y a pas d'ancien compteur : la case reste vide.
    releve.remplace ? m3DuTableur(releve.ancienIndexM3) : '',
    releve.note,
  ];
}

const RANG_DU_COMPTEUR = new Map(COMPTEURS.map((c, rang) => [c.cle, rang]));

/**
 * Le tableur des relevés des deux compteurs, faits pendant la période, par
 * date et heure. Le volume de chacun est celui depuis le relevé précédent du
 * même compteur, même s'il a été fait avant la période (src/metier/compteurs.ts).
 */
export function tableurDesReleves(releves: readonly ReleveRange[], etendue: Etendue): Tableur {
  const calcules = COMPTEURS.flatMap((c) => calculerReleves(releves.filter((r) => r.releve.compteur === c.cle)))
    .filter((c) => jourDe(c.releve.dateHeure) >= etendue.du && jourDe(c.releve.dateHeure) <= etendue.au)
    .sort(
      (a, b) =>
        a.releve.dateHeure.localeCompare(b.releve.dateHeure) ||
        (RANG_DU_COMPTEUR.get(a.releve.compteur) ?? 0) - (RANG_DU_COMPTEUR.get(b.releve.compteur) ?? 0) ||
        a.id.localeCompare(b.id),
    );
  return { nom: nomDuTableur(EXPORTS.releves.sujet, etendue), lignes: [TITRES_DES_RELEVES, ...calcules.map(ligneDuReleve)], nombre: calcules.length };
}

const TITRES_DES_PLUIES = ['Date', 'Prévue (mm)', 'Estimée (mm)', 'Mesurée (mm)', 'Note'];

/**
 * Le tableur des précipitations, un jour par ligne, comme le tableau de
 * l'historique (src/metier/pluie.ts) : prévue, estimée et mesurée restent
 * trois colonnes séparées, « — » pour un chiffre inconnu. `notes` : la note
 * de chaque pluie notée qui en a une.
 */
export function tableurDesPluies(sources: SourcesDePluie, notes: ReadonlyMap<string, string>, etendue: Etendue, aujourdHui: string): Tableur {
  const jours = joursDeLaPeriode(etendue, aujourdHui, sources);
  const lignes = jours.map((j) => [
    dateDuTableur(j.jour),
    nombreDuTableur(j.prevue, DECIMALES_MM),
    nombreDuTableur(j.estimee, DECIMALES_MM),
    nombreDuTableur(j.mesuree, DECIMALES_MM),
    notes.get(j.jour) ?? '',
  ]);
  return { nom: nomDuTableur(EXPORTS.pluies.sujet, etendue), lignes: [TITRES_DES_PLUIES, ...lignes], nombre: jours.length };
}
