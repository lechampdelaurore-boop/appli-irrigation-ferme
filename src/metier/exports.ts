/**
 * Les exports en tableur (cahier des charges, § 4.9 ; maquette version 17,
 * « Exporter : … » ; D-028) : un fichier par sorte de données, sur une
 * période au choix. Les arrosages faits et les relevés des compteurs pour la
 * traçabilité ; les précipitations, depuis leur historique ; le bilan de
 * saison (D-029). Chaque tableau prend ses chiffres là où l'écran les prend :
 * rien n'est recalculé ici.
 */
import type { ArrosageFait, CommentFait } from './arrosages-faits.ts';
import { ecrireLaNoteDuCompteur, ecrireLesMmInconnus, type CompteurDuBilan, type LigneDuBilan } from './bilan.ts';
import { jourDe } from './calendrier.ts';
import { calculerReleves, COMPTEURS, nomDuCompteur, type ReleveCalcule, type ReleveRange } from './compteurs.ts';
import type { Etendue } from './consommation.ts';
import { ecrireDuree } from './duree.ts';
import { INCONNU, pluriel } from './nombres.ts';
import { joursDeLaPeriode, type SourcesDePluie } from './pluie.ts';
import type { Facon } from './reglages.ts';
import { dateDuTableur, dateHeureDuTableur, heureDuTableur, nombreDuTableur, nomDuTableur, type Tableur } from './tableur.ts';

export type SorteDExport = 'arrosages' | 'releves' | 'pluies' | 'bilan';

/**
 * Ce que la feuille d'export dit d'un fichier : son titre, le début de son
 * nom, ce que compte chacune de ses lignes (un nom masculin : « aucun … »),
 * ce qu'il ajoute à ces lignes, et ce qu'il garde quand la période n'a rien.
 */
type Description = { titre: string; sujet: string; singulier: string; pluriel: string; enPlus: string; sinon: string };

const SEULEMENT_LES_TITRES = 'la ligne des titres';

export const EXPORTS: Readonly<Record<SorteDExport, Description>> = {
  arrosages: { titre: 'Arrosages faits', sujet: 'arrosages', singulier: 'arrosage', pluriel: 'arrosages', enPlus: '', sinon: SEULEMENT_LES_TITRES },
  releves: { titre: 'Relevés de compteurs', sujet: 'releves-compteurs', singulier: 'relevé', pluriel: 'relevés', enPlus: '', sinon: SEULEMENT_LES_TITRES },
  pluies: { titre: 'Précipitations', sujet: 'precipitations', singulier: 'jour', pluriel: 'jours', enPlus: '', sinon: SEULEMENT_LES_TITRES },
  bilan: {
    titre: 'Bilan de saison',
    sujet: 'bilan-saison',
    singulier: 'total par zone',
    pluriel: 'totaux par zone',
    enPlus: ', puis les m³ lus aux deux compteurs',
    sinon: 'les titres et les m³ lus aux deux compteurs',
  },
};

/** « Le fichier « … » compte 12 arrosages. », ou ce qu'il garde quand la période n'a rien. */
export function ecrireLeContenu(sorte: SorteDExport, tableur: Tableur): string {
  const { singulier, pluriel: plurielDuMot, enPlus, sinon } = EXPORTS[sorte];
  if (tableur.nombre === 0) return `Le fichier « ${tableur.nom} » ne compte aucun ${singulier} sur cette période : seulement ${sinon}.`;
  return `Le fichier « ${tableur.nom} » compte ${pluriel(tableur.nombre, singulier, plurielDuMot)}${enPlus}.`;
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

/** Une surface s'écrit comme dans les réglages, au millième de m² au plus (« 103,125 »). */
const DECIMALES_SURFACE = 3;
/** Les m³ du bilan, estimés ou lus, s'écrivent au dixième, comme sur les lignes de la page (ses tuiles arrondissent au m³). */
const DECIMALES_M3_DU_BILAN = 1;

const TITRES_DU_BILAN = ['Zone', 'Façon', 'mm', 'Surface (m²)', 'm³ estimés', 'Note'];
const TITRES_DES_COMPTEURS_DU_BILAN = ['Compteur', 'm³ lus', 'Note'];

/**
 * Le tableur du bilan de saison (D-029), comme la page : d'abord les mm et
 * les m³ estimés par zone et par façon, puis, après une ligne vide, les m³
 * lus aux deux compteurs, dans leur propre tableau : deux suivis séparés,
 * jamais rapprochés.
 */
export function tableurDuBilan(lignes: readonly LigneDuBilan[], compteurs: readonly CompteurDuBilan[], etendue: Etendue): Tableur {
  const parZone = lignes.map((l) => [
    l.zone.nom,
    FACONS_DU_TABLEUR[l.facon],
    nombreDuTableur(l.mm, DECIMALES_MM),
    nombreDuTableur(l.surfaceM2, DECIMALES_SURFACE),
    nombreDuTableur(l.m3, DECIMALES_M3_DU_BILAN),
    ecrireLesMmInconnus(l) ?? '',
  ]);
  const parCompteur = compteurs.map((c) => [nomDuCompteur(c.compteur), nombreDuTableur(c.m3, DECIMALES_M3_DU_BILAN), ecrireLaNoteDuCompteur(c) ?? '']);
  return {
    nom: nomDuTableur(EXPORTS.bilan.sujet, etendue),
    lignes: [TITRES_DU_BILAN, ...parZone, [], TITRES_DES_COMPTEURS_DU_BILAN, ...parCompteur],
    nombre: lignes.length,
  };
}
