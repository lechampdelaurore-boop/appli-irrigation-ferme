/**
 * Le bilan de saison (cahier des charges, § 4.9 ; maquette version 17 ;
 * D-029) : ses trois périodes, les mm et les m³ estimés par zone et par
 * façon, les m³ lus aux deux compteurs, son tableur, et sa lecture dans les
 * données gardées de l'appareil.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bilanGarde } from '../src/donnees/bilan.ts';
import { tableurAExporter } from '../src/donnees/exports.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { ecrirePlan } from '../src/donnees/planning.ts';
import type { ArrosageFait } from '../src/metier/arrosages-faits.ts';
import { COLLECTION_ARROSAGES, type Arrosage } from '../src/metier/arrosages.ts';
import {
  compteursDuBilan,
  ecrireLeCompteurDuBilan,
  ecrireLesMmInconnus,
  ecrireLeTotalDuBilan,
  ecrireM3DeLaLigne,
  ecrireTotalM3,
  etendueDuBilan,
  lignesDuBilan,
  nomDeLaPeriodeDuBilan,
  PERIODES_DU_BILAN,
  totalDuBilan,
  type LigneDuBilan,
} from '../src/metier/bilan.ts';
import { COLLECTION_COCHES } from '../src/metier/cases.ts';
import { calculerReleves, COLLECTION_RELEVES, type Releve, type ReleveRange } from '../src/metier/compteurs.ts';
import { calculerGraphique, consommationDeLaPeriode, ecrireTotalAnnuel, totauxParAnnee } from '../src/metier/consommation.ts';
import { ecrireLeContenu, tableurDuBilan } from '../src/metier/exports.ts';
import { cleSurface, type Facon } from '../src/metier/reglages.ts';
import { ecrireTableur } from '../src/metier/tableur.ts';
import { zoneParId, type Zone } from '../src/metier/zones.ts';

/** Le jeudi 3 décembre 2026 à 14 h, heure de la ferme (13 h UTC). */
const MAINTENANT = Date.UTC(2026, 11, 3, 13, 0);
const AUJOURD_HUI = '2026-12-03';
const SAISON = { du: '2026-04-01', au: AUJOURD_HUI };
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';

const zone = (id: string): Zone => {
  const z = zoneParId(id);
  if (!z) throw new Error(id);
  return z;
};

/** Un arrosage fait, en peu de mots : seuls la zone, la façon et les mm comptent pour le bilan. */
const fait = (id: string, facon: Facon, mm: number | null): ArrosageFait => ({ zone: zone(id), facon, jour: '2026-07-06', debut: null, mm, dureeMinutes: null, comment: 'main' });

/** Les surfaces du plan 2026, sauf T4, laissée sans surface. */
const SURFACES: Record<string, number | null> = { B1n: 103.125, T1: 128, T4: null, BF3: 45 };
const surfaceDe = (z: Zone) => SURFACES[z.id] ?? null;

describe('les périodes du bilan', () => {
  it('la saison en cours, l’année précédente, les 12 derniers mois, comme la maquette', () => {
    assert.deepEqual(
      PERIODES_DU_BILAN.map((p) => nomDeLaPeriodeDuBilan(p, AUJOURD_HUI)),
      ['Saison 2026 (depuis le 1er avril)', 'Année 2025', '12 derniers mois'],
    );
    assert.deepEqual(etendueDuBilan('saison', AUJOURD_HUI), SAISON);
    assert.deepEqual(etendueDuBilan('annee-precedente', AUJOURD_HUI), { du: '2025-01-01', au: '2025-12-31' });
    assert.deepEqual(etendueDuBilan('12-mois', '2026-07-07'), { du: '2025-07-08', au: '2026-07-07' }, 'la maquette');
  });

  it('de janvier à mars, la saison est encore celle de l’année d’avant ; un 29 février', () => {
    assert.equal(nomDeLaPeriodeDuBilan('saison', '2027-02-10'), 'Saison 2026 (depuis le 1er avril)');
    assert.deepEqual(etendueDuBilan('saison', '2027-02-10'), { du: '2026-04-01', au: '2027-02-10' });
    assert.equal(nomDeLaPeriodeDuBilan('annee-precedente', '2027-02-10'), 'Année 2026');
    assert.deepEqual(etendueDuBilan('12-mois', '2028-02-29'), { du: '2027-03-01', au: '2028-02-29' });
    assert.deepEqual(etendueDuBilan('12-mois', '2028-03-01'), { du: '2027-03-02', au: '2028-03-01' });
  });
});

describe('les mm et les m³ par zone', () => {
  const FAITS = [
    fait('T1', 'aspersion', 6),
    fait('BF3', 'goutte-a-goutte', 12),
    fait('B1n', 'aspersion', 10),
    fait('T1', 'aspersion', 4.5),
    fait('T4', 'aspersion', null),
    fait('T1', 'goutte-a-goutte', 0.1),
    fait('T1', 'goutte-a-goutte', 0.2),
  ];

  it('l’aspersion d’abord, puis le goutte-à-goutte, dans l’ordre des zones ; les mm additionnés au dixième', () => {
    const lignes = lignesDuBilan(FAITS, surfaceDe);
    assert.deepEqual(
      lignes.map((l) => `${l.facon} ${l.zone.id} ${l.mm} mm (${l.sansMm} sans mm) ${l.surfaceM2} m² ${l.m3} m³`),
      [
        'aspersion B1n 10 mm (0 sans mm) 103.125 m² 1.03125 m³',
        'aspersion T1 10.5 mm (0 sans mm) 128 m² 1.344 m³',
        'aspersion T4 0 mm (1 sans mm) null m² null m³',
        'goutte-a-goutte BF3 12 mm (0 sans mm) 45 m² 0.54 m³',
        'goutte-a-goutte T1 0.3 mm (0 sans mm) 128 m² 0.0384 m³',
      ],
    );
  });

  it('m³ estimés = mm × surface ; une zone sans surface compte « — » ; un arrosage aux mm inconnus est dit', () => {
    const lignes = lignesDuBilan(FAITS, surfaceDe);
    assert.deepEqual(lignes.map((l) => ecrireM3DeLaLigne(l.m3)), ['1 m³', '1,3 m³', '—', '0,5 m³', '0 m³']);
    assert.deepEqual(lignes.map(ecrireLesMmInconnus), [null, null, 'sans compter 1 arrosage aux mm inconnus', null, null]);
    const total = totalDuBilan(lignes);
    assert.deepEqual(total, { m3: 1.03125 + 1.344 + 0.54 + 0.0384, connues: 4, lignes: 5 });
    assert.equal(ecrireTotalM3(total.m3), '3 m³');
    assert.equal(ecrireLeTotalDuBilan(total), 'estimés (mm × surface), 4 lignes sur 5');
  });

  it('sans arrosage, zéro ; des arrosages sans aucune surface connue, « — », jamais zéro', () => {
    const rien = totalDuBilan([]);
    assert.deepEqual(rien, { m3: 0, connues: 0, lignes: 0 });
    assert.equal(ecrireTotalM3(rien.m3), '0 m³');
    assert.equal(ecrireLeTotalDuBilan(rien), 'estimés (mm × surface) : aucun arrosage fait sur cette période');
    const sansSurface = totalDuBilan(lignesDuBilan([fait('T4', 'aspersion', 8)], surfaceDe));
    assert.deepEqual(sansSurface, { m3: null, connues: 0, lignes: 1 });
    assert.equal(ecrireTotalM3(sansSurface.m3), '—');
    assert.equal(ecrireLeTotalDuBilan(sansSurface), 'estimés (mm × surface), 0 ligne sur 1');
  });
});

function releve(id: string, modifs: Partial<Releve>): ReleveRange {
  return { id, releve: { compteur: 'eau-potable', dateHeure: '2026-03-02T00:00', indexM3: 1000, remplace: false, ancienIndexM3: null, note: '', ...modifs } };
}

/**
 * L'eau potable : 60 m³ en 60 jours avant le 1er mai (1 m³ par jour, dont
 * 30 dans la saison), puis 210 m³ jusqu'au 28 novembre. Le forage : un seul
 * relevé, rien à compter.
 */
const RELEVES: ReleveRange[] = [
  releve('p1', {}),
  releve('p2', { dateHeure: '2026-05-01T00:00', indexM3: 1060 }),
  releve('p3', { dateHeure: '2026-11-28T00:00', indexM3: 1270 }),
  releve('f1', { compteur: 'forage', dateHeure: '2026-06-01T08:00', indexM3: 8790.64 }),
];

describe('les m³ lus aux compteurs', () => {
  it('comptés comme le graphique de l’onglet Compteurs, au prorata du temps, avec les relevés qui bornent la période', () => {
    const [potable, forage] = compteursDuBilan(RELEVES, SAISON);
    assert.equal(potable?.compteur, 'eau-potable');
    assert.equal(potable?.etat, 'connue');
    assert.ok(Math.abs((potable?.m3 ?? 0) - 240) < 1e-9, `${potable?.m3}`);
    assert.equal(potable?.depuis, null, 'un relevé avant la période : elle est comptée dès son début');
    assert.equal(potable?.jusquA, '2026-11-28T00:00');
    const memeRegle = calculerGraphique(calculerReleves(RELEVES.filter((r) => r.releve.compteur === 'eau-potable')), SAISON).totalM3;
    assert.ok(Math.abs((memeRegle ?? 0) - (potable?.m3 ?? 0)) < 1e-9, 'le même total que le graphique');
    assert.deepEqual(forage, { compteur: 'forage', releves: 1, etat: 'sans-releve', m3: null, depuis: null, jusquA: null });
  });

  it('ce que dit chaque tuile : le chiffre au m³, les bornes, ou pourquoi « — »', () => {
    const [potable, forage] = compteursDuBilan(RELEVES, SAISON);
    assert.ok(potable && forage);
    assert.equal(ecrireTotalM3(potable.m3), '240 m³');
    assert.equal(ecrireLeCompteurDuBilan(potable), 'Eau potable, lus (jusqu’au 28 novembre)');
    assert.equal(ecrireTotalM3(forage.m3), '—');
    assert.equal(ecrireLeCompteurDuBilan(forage), 'Forage, lus (il faut au moins deux relevés)');
    const depuisMai = consommationDeLaPeriode(calculerReleves(RELEVES.slice(1, 3)), SAISON);
    assert.equal(depuisMai.depuis, '2026-05-01T00:00');
    assert.equal(ecrireLeCompteurDuBilan({ compteur: 'eau-potable', releves: 2, ...depuisMai }), 'Eau potable, lus (du 1er mai au 28 novembre)');
    const remplaceSansAncien = [...RELEVES, releve('p4', { dateHeure: '2026-12-01T08:00', indexM3: 2, remplace: true })];
    const [inconnu] = compteursDuBilan(remplaceSansAncien, SAISON);
    assert.ok(inconnu);
    assert.equal(inconnu.etat, 'inconnue');
    assert.equal(ecrireTotalM3(inconnu.m3), '—');
    assert.equal(ecrireLeCompteurDuBilan(inconnu), 'Eau potable, lus (volume inconnu : un relevé sans volume connu, voir l’historique)');
  });

  it('les totaux par année de l’onglet Compteurs s’écrivent comme avant', () => {
    const totaux = totauxParAnnee(calculerReleves(RELEVES.slice(0, 3)));
    assert.deepEqual(totaux.map(ecrireTotalAnnuel), ['2026 : 270,0 m³ (du 2 mars au 28 novembre)']);
  });
});

describe('le tableur du bilan', () => {
  const lignes: LigneDuBilan[] = lignesDuBilan([fait('B1n', 'aspersion', 10), fait('T1', 'aspersion', 10.5), fait('T4', 'aspersion', null), fait('BF3', 'goutte-a-goutte', 12)], surfaceDe);

  it('les zones, puis, après une ligne vide, les compteurs dans leur propre tableau', () => {
    const tableur = tableurDuBilan(lignes, compteursDuBilan(RELEVES, SAISON), SAISON);
    assert.equal(tableur.nom, 'bilan-saison-2026-04-01-au-2026-12-03.csv');
    assert.equal(tableur.nombre, 4);
    assert.equal(
      ecrireTableur(tableur.lignes),
      [
        '﻿Zone;Façon;mm;Surface (m²);m³ estimés;Note',
        'B1 nord;aspersion;10;103,125;1;',
        'T1;aspersion;10,5;128;1,3;',
        'T4;aspersion;0;—;—;sans compter 1 arrosage aux mm inconnus',
        'BF3;goutte-à-goutte;12;45;0,5;',
        '',
        'Compteur;m³ lus;Note',
        'Eau potable;240;jusqu’au 28 novembre',
        'Forage;—;il faut au moins deux relevés',
        '',
      ].join('\r\n'),
    );
  });

  it('ce que la feuille dit du fichier', () => {
    const compteurs = compteursDuBilan(RELEVES, SAISON);
    assert.equal(
      ecrireLeContenu('bilan', tableurDuBilan(lignes, compteurs, SAISON)),
      'Le fichier « bilan-saison-2026-04-01-au-2026-12-03.csv » compte 4 totaux par zone, puis les m³ lus aux deux compteurs.',
    );
    assert.equal(
      ecrireLeContenu('bilan', tableurDuBilan([], compteurs, SAISON)),
      'Le fichier « bilan-saison-2026-04-01-au-2026-12-03.csv » ne compte aucun total par zone sur cette période : seulement les titres et les m³ lus aux deux compteurs.',
    );
  });
});

describe('le bilan d’après les données de l’appareil', () => {
  /** Le minuteur de T1, parti le mardi 1er décembre à 14 h 05 : 6 mm à 9 mm/h, allé au bout. */
  const MINUTEUR: Arrosage = { zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 9, debut: Date.parse('2026-12-01T14:05:00+01:00'), arreteLe: null, alarme: 'horloge' };

  async function magasinDeLaSaison(): Promise<Magasin> {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ICI });
    // La semaine du 30 novembre : B1 nord lundi (de nuit), BF3 au goutte-à-goutte mercredi, T4 jeudi sans total noté.
    await ecrirePlan(magasin, '2026-11-30', 'aspersion', 'B1n', { jours: [true, false, false, false, false, false, false], mm: 10 });
    await ecrirePlan(magasin, '2026-11-30', 'aspersion', 'T4', { jours: [false, false, false, true, false, false, false], mm: null });
    await ecrirePlan(magasin, '2026-11-30', 'goutte-a-goutte', 'BF3', { jours: [false, false, true, false, false, false, false], mm: 12 });
    await magasin.modifier(COLLECTION_COCHES, '2026-11-30.aspersion.B1n', { etat: 'fait', mm: 10 });
    await magasin.modifier(COLLECTION_COCHES, '2026-12-03.aspersion.T4', { etat: 'fait', mm: null });
    await magasin.modifier(COLLECTION_COCHES, '2026-12-02.goutte-a-goutte.BF3', { etat: 'fait', mm: 12 });
    await magasin.modifier(COLLECTION_ARROSAGES, 'arrosage-t1', MINUTEUR);
    // Un premier arrosage de T1 en juillet, avant toute semaine au planning : 4,5 mm.
    await magasin.modifier(COLLECTION_ARROSAGES, 'arrosage-t1-juillet', { ...MINUTEUR, mm: 4.5, debut: Date.parse('2026-07-06T08:00:00+02:00') });
    await magasin.modifier('reglages', cleSurface(zone('T4')), null);
    for (const r of RELEVES) await magasin.modifier(COLLECTION_RELEVES, r.id, r.releve);
    return magasin;
  }

  it('les arrosages faits, les surfaces des réglages (celles du plan 2026 au départ) et les relevés gardés', async () => {
    const magasin = await magasinDeLaSaison();
    const bilan = bilanGarde(magasin, SAISON, MAINTENANT);
    assert.deepEqual(
      bilan.lignes.map((l) => `${l.zone.nom} ${l.facon} ${l.mm} mm ${l.sansMm} ${l.surfaceM2} ${l.m3}`),
      ['B1 nord aspersion 10 mm 0 103.125 1.03125', 'T1 aspersion 10.5 mm 0 128 1.344', 'T4 aspersion 0 mm 1 null null', 'BF3 goutte-a-goutte 12 mm 0 45 0.54'],
    );
    assert.equal(bilan.total.connues, 3);
    assert.equal(bilan.compteurs[0]?.jusquA, '2026-11-28T00:00');
    // Le tableur du bilan est celui de la page.
    assert.deepEqual(tableurAExporter(magasin, 'bilan', SAISON, MAINTENANT, null), tableurDuBilan(bilan.lignes, bilan.compteurs, SAISON));
  });

  it('l’année précédente n’a rien : zéro arrosage, et les compteurs le disent', async () => {
    const magasin = await magasinDeLaSaison();
    const bilan = bilanGarde(magasin, etendueDuBilan('annee-precedente', AUJOURD_HUI), MAINTENANT);
    assert.deepEqual(bilan.lignes, []);
    assert.equal(ecrireTotalM3(bilan.total.m3), '0 m³');
    assert.deepEqual(
      bilan.compteurs.map((c) => c.etat),
      ['sans-releve', 'sans-releve'],
    );
    // L'eau potable a trois relevés, tous en 2026 ; le forage n'en a qu'un.
    assert.deepEqual(bilan.compteurs.map(ecrireLeCompteurDuBilan), ['Eau potable, lus (pas de relevé sur cette période)', 'Forage, lus (il faut au moins deux relevés)']);
  });
});
