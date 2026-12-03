/**
 * Les exports en tableur (cahier des charges, § 4.9 ; maquette version 17 ;
 * D-028) : l'écriture du fichier (point-virgule, virgule décimale, dates et
 * heures françaises, « — », guillemets, marque UTF-8, fins de ligne), la
 * saison, les arrosages faits (minuteurs et cases), les trois tableurs, et
 * leur lecture dans les données gardées de l'appareil.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { demarrerArrosages } from '../src/donnees/arrosages.ts';
import { tableurAExporter } from '../src/donnees/exports.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { ecrirePlan } from '../src/donnees/planning.ts';
import { arrosagesFaits, type ArrosageFait } from '../src/metier/arrosages-faits.ts';
import { COLLECTION_ARROSAGES, type Arrosage, type ArrosageRange } from '../src/metier/arrosages.ts';
import { arrosagesParLigne, COLLECTION_COCHES, etatsDeLaSemaine, idDeLaLigne, type Coche } from '../src/metier/cases.ts';
import { COLLECTION_RELEVES, type Releve, type ReleveRange } from '../src/metier/compteurs.ts';
import { ecrireLeContenu, tableurDesArrosages, tableurDesPluies, tableurDesReleves } from '../src/metier/exports.ts';
import type { JourMeteo, LectureMeteo } from '../src/metier/meteo.ts';
import type { PlanDeZone, PlanningDeLaSemaine } from '../src/metier/planning.ts';
import { COLLECTION_PLUIES, COLLECTION_PREVISIONS, joursDeLaPeriode, joursDeLHistorique, type SourcesDePluie } from '../src/metier/pluie.ts';
import { cleMmParHeure, MATERIELS, type Facon } from '../src/metier/reglages.ts';
import { saisonEnCours } from '../src/metier/saison.ts';
import { dateDuTableur, dateHeureDuTableur, debutDuTableur, ecrireTableur, heureDuTableur, nombreDuTableur, nomDuTableur } from '../src/metier/tableur.ts';

const MINUTE = 60_000;
const LUNDI = '2026-11-30';
const MARDI = '2026-12-01';
const MERCREDI = '2026-12-02';
const JEUDI = '2026-12-03';
/** Le mercredi 2 décembre 2026 à 14 h 02, heure de la ferme (13 h 02 UTC). */
const MAINTENANT = Date.UTC(2026, 11, 2, 13, 2);
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const SEMAINE = { du: LUNDI, au: '2026-12-06' };

/** Une heure de la ferme en décembre (UTC + 1 h). */
const aLaFerme = (jour: string, heure: string) => Date.parse(`${jour}T${heure}:00+01:00`);

/** Les réglages : mm/h des blocs à 6, du tunnel T2 à 8, du goutte-à-goutte à 4. */
const MM_PAR_HEURE: Record<string, number> = { 'aspersion.blocs': 6, 'aspersion.T2': 8, 'goutte-a-goutte': 4 };
const lire = (cle: string) => MATERIELS.map((m) => [cleMmParHeure(m), MM_PAR_HEURE[m.cle]] as const).find(([c]) => c === cle)?.[1];

/** Un plan d'après ses jours, écrits « L M M J V S D » : `x` coché, `.` non coché. */
function plan(jours: string, mm: number | null): PlanDeZone {
  return { jours: [...jours].map((j) => j === 'x'), mm };
}

function planning(aspersion: Record<string, PlanDeZone>, goutte: Record<string, PlanDeZone> = {}): PlanningDeLaSemaine {
  return { aspersion: new Map(Object.entries(aspersion)), 'goutte-a-goutte': new Map(Object.entries(goutte)) };
}

function minuteur(id: string, modifs: Partial<Arrosage>): ArrosageRange {
  return { id, arrosage: { zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 9, debut: aLaFerme(MARDI, '14:05'), arreteLe: null, alarme: 'passerelle', ...modifs }, appareil: ICI };
}

const id = (jour: string, zone: string, facon: Facon = 'aspersion') => idDeLaLigne(jour, facon, zone);

/**
 * La semaine du 30 novembre : B1 nord lundi (de nuit, au programmateur) ;
 * T1, T2 et B2 nord mardi ; T3 lundi, arrosé mardi hors planning ; BF3 au
 * goutte-à-goutte mercredi ; T4 jeudi, sans total noté.
 */
const PLANNING = planning(
  { B1n: plan('x......', 10), T1: plan('.x.....', 6), T2: plan('.x.....', 8), T3: plan('x......', 5), B2n: plan('.x.....', 10), T4: plan('...x...', null) },
  { BF3: plan('..x....', 10) },
);

const MINUTEURS: ArrosageRange[] = [
  // T1 mardi à 14 h 05 : 6 mm à 9 mm/h, 40 minutes, allé au bout.
  minuteur('t1', {}),
  // T2 mardi à 9 h : 8 mm à 8 mm/h, arrêté au bout de 30 minutes : 4 mm.
  minuteur('t2', { zone: 'T2', mm: 8, mmParHeure: 8, debut: aLaFerme(MARDI, '09:00'), arreteLe: aLaFerme(MARDI, '09:30') }),
  // T3 mardi à 10 h, hors planning : 5 mm à 10 mm/h, 30 minutes.
  minuteur('t3', { zone: 'T3', mm: 5, mmParHeure: 10, debut: aLaFerme(MARDI, '10:00') }),
  // T4 parti il y a 10 minutes : il tourne encore.
  minuteur('t4', { zone: 'T4', mm: 6, mmParHeure: 6, debut: MAINTENANT - 10 * MINUTE }),
  // T1 le dimanche d'avant, à 23 h 30 : hors de la période.
  minuteur('t5', { debut: aLaFerme('2026-11-29', '23:30') }),
];

const COCHES = new Map<string, Coche>([
  [id(LUNDI, 'B1n'), { etat: 'fait', mm: 10 }],
  [id(MARDI, 'T2'), { etat: 'fait', mm: 4 }],
  [id(LUNDI, 'T3'), { etat: 'fait-un-autre-jour', le: MARDI }],
  [id(MARDI, 'B2n'), { etat: 'pas-fait', au: MERCREDI }],
  [id(MERCREDI, 'BF3', 'goutte-a-goutte'), { etat: 'fait', mm: 10 }],
  [id(JEUDI, 'T4'), { etat: 'fait', mm: null }],
  // Une case sans ligne au planning (zone décochée depuis) : elle ne compte pas.
  [id(JEUDI, 'T1'), { etat: 'fait', mm: 3 }],
]);

function faits(etendue = SEMAINE, coches = COCHES, minuteurs = MINUTEURS): ArrosageFait[] {
  const lignes = etatsDeLaSemaine(PLANNING, LUNDI, arrosagesParLigne(minuteurs), coches, MAINTENANT);
  return arrosagesFaits(minuteurs, lignes, coches, etendue, MAINTENANT, lire);
}

/** Ce qu'un arrosage fait dit, en peu de mots, pour comparer. */
const resume = (a: ArrosageFait) => `${a.jour} ${a.debut === null ? '—' : heureDuTableur(a.debut)} ${a.zone.id} ${a.facon} ${a.mm} mm ${a.dureeMinutes} min ${a.comment}`;

describe('l’écriture du fichier tableur', () => {
  it('point-virgule, une ligne par rangée finie par un retour chariot et un saut de ligne, la marque UTF-8 au début', () => {
    const contenu = ecrireTableur([
      ['Zone', 'mm'],
      ['T1', '6,5'],
    ]);
    assert.equal(contenu, '﻿Zone;mm\r\nT1;6,5\r\n');
  });

  it('entre guillemets ce qui contient un point-virgule, un guillemet ou un retour à la ligne ; guillemets doublés', () => {
    assert.equal(ecrireTableur([['vanne; fuite', 'le "gros" tuyau', 'deux\nlignes', '—']]), '﻿"vanne; fuite";"le ""gros"" tuyau";"deux\nlignes";—\r\n');
  });

  it('une note qui commence comme une formule reste du texte ; un nombre négatif reste un nombre', () => {
    assert.equal(ecrireTableur([['=SOMME(A1:A3)', '+33 6', '-3 °C cette nuit', '@moi', '-3,5', '3-4 mm']]), "﻿'=SOMME(A1:A3);'+33 6;'-3 °C cette nuit;'@moi;-3,5;3-4 mm\r\n");
    assert.equal(ecrireTableur([['=1;2']]), '﻿"\'=1;2"\r\n', 'apostrophe, puis guillemets');
  });

  it('les nombres : virgule décimale, sans espace entre les milliers, « — » s’ils sont inconnus, jamais « -0 »', () => {
    assert.equal(nombreDuTableur(1219.004, 3, 3), '1219,004');
    assert.equal(nombreDuTableur(1219, 3, 3), '1219,000');
    assert.equal(nombreDuTableur(12345678.9, 1), '12345678,9');
    assert.equal(nombreDuTableur(6.5, 1), '6,5');
    assert.equal(nombreDuTableur(6, 1), '6');
    assert.equal(nombreDuTableur(0.04, 1), '0');
    assert.equal(nombreDuTableur(-0, 1), '0');
    assert.equal(nombreDuTableur(0, 3, 3), '0,000');
    assert.equal(nombreDuTableur(null, 1), '—');
    assert.equal(nombreDuTableur(undefined, 1), '—');
    assert.equal(nombreDuTableur(Number.NaN, 1), '—');
  });

  it('les dates et les heures comme un tableur français les lit, à l’heure de la ferme', () => {
    assert.equal(dateDuTableur('2026-07-06'), '06/07/2026');
    assert.equal(dateHeureDuTableur('2026-07-06T07:50'), '06/07/2026 07:50');
    assert.equal(heureDuTableur(Date.UTC(2026, 6, 7, 12, 5)), '14:05', 'en été, UTC + 2 h');
    assert.equal(heureDuTableur(Date.UTC(2026, 11, 2, 13, 2)), '14:02', 'en hiver, UTC + 1 h');
    assert.equal(heureDuTableur(Date.UTC(2026, 11, 1, 23, 30)), '00:30', 'minuit passé');
    assert.throws(() => dateDuTableur('2026-02-30'));
  });

  it('le nom du fichier dit son sujet et sa période ; le début du fichier, tel que la feuille le montre', () => {
    assert.equal(nomDuTableur('arrosages', { du: '2026-04-01', au: '2026-12-03' }), 'arrosages-2026-04-01-au-2026-12-03.csv');
    const lignes = [['Date', 'Note'], ['01/12/2026', 'a;b'], ['02/12/2026', ''], ['03/12/2026', ''], ['04/12/2026', '']];
    assert.equal(debutDuTableur(lignes, 3), 'Date;Note\n01/12/2026;"a;b"\n02/12/2026;');
    assert.equal(debutDuTableur(lignes.slice(0, 1), 4), 'Date;Note', 'un fichier sans données : la ligne des titres');
  });
});

describe('la saison', () => {
  it('commence le 1er avril ; de janvier à mars, c’est encore celle de l’année d’avant', () => {
    assert.deepEqual(saisonEnCours('2026-12-03'), { du: '2026-04-01', au: '2026-12-03' });
    assert.deepEqual(saisonEnCours('2027-03-31'), { du: '2026-04-01', au: '2027-03-31' });
    assert.deepEqual(saisonEnCours('2027-04-01'), { du: '2027-04-01', au: '2027-04-01' });
    assert.deepEqual(saisonEnCours('2026-01-15'), { du: '2025-04-01', au: '2026-01-15' });
  });
});

describe('les arrosages faits', () => {
  it('les minuteurs finis ou arrêtés et les lignes cochées, du plus ancien au plus récent', () => {
    assert.deepEqual(faits().map(resume), [
      '2026-11-30 — B1n aspersion 10 mm 100 min programmateur',
      '2026-12-01 09:00 T2 aspersion 4 mm 30 min minuteur-arrete',
      '2026-12-01 10:00 T3 aspersion 5 mm 30 min minuteur',
      '2026-12-01 14:05 T1 aspersion 6 mm 40 min minuteur',
      '2026-12-01 — T2 aspersion 4 mm 30 min complement',
      '2026-12-02 — BF3 goutte-a-goutte 10 mm 150 min main',
      '2026-12-03 — T4 aspersion null mm null min main',
    ]);
  });

  it('un minuteur qui tourne n’est pas encore fait ; une ligne faite un autre jour, « Pas fait » ou une case sans ligne n’ajoutent rien', () => {
    const zones = faits().map((a) => `${a.jour} ${a.zone.id}`);
    assert.ok(!zones.includes(`${MERCREDI} T4`), 'T4 tourne');
    assert.ok(!zones.includes(`${LUNDI} T3`), 'T3 lundi : l’arrosage de mardi compte, à son jour');
    assert.ok(!zones.includes(`${MARDI} B2n`), '« Pas fait »');
    assert.ok(!zones.includes(`${JEUDI} T1`), 'case sans ligne au planning');
    const finiPlusTard = faits(SEMAINE, COCHES, MINUTEURS).length;
    const apres = arrosagesFaits(MINUTEURS, etatsDeLaSemaine(PLANNING, LUNDI, arrosagesParLigne(MINUTEURS), COCHES, MAINTENANT), COCHES, SEMAINE, MAINTENANT + 60 * MINUTE, lire);
    assert.equal(apres.length, finiPlusTard + 1, 'une heure plus tard, T4 est fini et compte');
  });

  it('les bornes de la période sont comprises, au jour de la ferme', () => {
    const minuteurs = [minuteur('a', { debut: aLaFerme('2026-11-22', '23:59') }), minuteur('b', { debut: aLaFerme('2026-11-23', '00:01') }), minuteur('c', { debut: aLaFerme('2026-11-29', '23:59') })];
    const dates = faits({ du: '2026-11-23', au: '2026-11-29' }, new Map(), minuteurs).map((a) => a.jour);
    assert.deepEqual(dates, ['2026-11-23', '2026-11-29']);
    assert.deepEqual(
      faits({ du: MARDI, au: MARDI }).map((a) => a.zone.id),
      ['T2', 'T3', 'T1', 'T2'],
      'mardi seulement',
    );
  });

  it('le complément d’une ligne en partie ne compte que s’il reste des mm ; sans mm/h réglé, sa durée est inconnue', () => {
    const toutAuMinuteur = new Map(COCHES).set(id(MARDI, 'T2'), { etat: 'fait', mm: 0 });
    assert.ok(!faits(SEMAINE, toutAuMinuteur).some((a) => a.comment === 'complement'));
    const sansMmParHeure = arrosagesFaits(MINUTEURS, etatsDeLaSemaine(PLANNING, LUNDI, arrosagesParLigne(MINUTEURS), COCHES, MAINTENANT), COCHES, SEMAINE, MAINTENANT, () => undefined);
    assert.ok(sansMmParHeure.filter((a) => a.debut === null).every((a) => a.dureeMinutes === null));
    assert.ok(sansMmParHeure.filter((a) => a.debut !== null).every((a) => a.dureeMinutes !== null), 'la durée d’un minuteur est la sienne');
  });
});

describe('le tableur des arrosages faits', () => {
  it('Zone ; Façon ; Date ; Heure ; mm ; Durée ; Comment, comme la maquette', () => {
    const tableur = tableurDesArrosages(faits(), SEMAINE);
    assert.equal(tableur.nom, 'arrosages-2026-11-30-au-2026-12-06.csv');
    assert.equal(tableur.nombre, 7);
    assert.equal(
      ecrireTableur(tableur.lignes),
      [
        '﻿Zone;Façon;Date;Heure;mm;Durée;Comment',
        'B1 nord;aspersion;30/11/2026;—;10;1 h 40;programmateur (coché à la main)',
        'T2;aspersion;01/12/2026;09:00;4;30 min;minuteur arrêté plus tôt',
        'T3;aspersion;01/12/2026;10:00;5;30 min;minuteur',
        'T1;aspersion;01/12/2026;14:05;6;40 min;minuteur',
        'T2;aspersion;01/12/2026;—;4;30 min;complément coché à la main',
        'BF3;goutte-à-goutte;02/12/2026;—;10;2 h 30;fait à la main',
        'T4;aspersion;03/12/2026;—;—;—;fait à la main',
        '',
      ].join('\r\n'),
    );
  });

  it('ce que la feuille dit du fichier', () => {
    assert.equal(ecrireLeContenu('arrosages', tableurDesArrosages(faits(), SEMAINE)), 'Le fichier « arrosages-2026-11-30-au-2026-12-06.csv » compte 7 arrosages.');
    const vide = tableurDesArrosages([], { du: '2026-04-01', au: '2026-04-02' });
    assert.deepEqual(vide.lignes, [['Zone', 'Façon', 'Date', 'Heure', 'mm', 'Durée', 'Comment']]);
    assert.equal(ecrireLeContenu('arrosages', vide), 'Le fichier « arrosages-2026-04-01-au-2026-04-02.csv » ne compte aucun arrosage sur cette période : seulement la ligne des titres.');
    assert.equal(ecrireLeContenu('releves', { ...vide, nombre: 1 }), 'Le fichier « arrosages-2026-04-01-au-2026-04-02.csv » compte 1 relevé.');
  });
});

function releve(id: string, modifs: Partial<Releve>): ReleveRange {
  return { id, releve: { compteur: 'eau-potable', dateHeure: '2026-11-01T08:00', indexM3: 1200, remplace: false, ancienIndexM3: null, note: '', ...modifs } };
}

const RELEVES: ReleveRange[] = [
  releve('p1', {}),
  releve('p2', { dateHeure: '2026-12-01T07:50', indexM3: 1213.872 }),
  releve('p3', { dateHeure: '2026-12-02T07:50', indexM3: 1219.004, note: 'vanne; fuite' }),
  releve('f1', { compteur: 'forage', dateHeure: '2026-11-20T07:52', indexM3: 8790.64 }),
  releve('f2', { compteur: 'forage', dateHeure: '2026-12-01T07:52', indexM3: 0.5, remplace: true, ancienIndexM3: 8982.21 }),
  releve('f3', { compteur: 'forage', dateHeure: '2026-12-02T08:00', indexM3: 3, remplace: true, note: '=compteur neuf' }),
];

describe('le tableur des relevés des compteurs', () => {
  it('les deux compteurs, par date et heure ; le volume depuis le relevé précédent, même avant la période', () => {
    const tableur = tableurDesReleves(RELEVES, { du: MARDI, au: MERCREDI });
    assert.equal(tableur.nom, 'releves-compteurs-2026-12-01-au-2026-12-02.csv');
    assert.equal(tableur.nombre, 4);
    assert.equal(
      ecrireTableur(tableur.lignes),
      [
        '﻿Compteur;Date;Index (m³);Volume depuis le précédent (m³);Compteur remplacé;Dernier index de l’ancien compteur (m³);Note',
        'Eau potable;01/12/2026 07:50;1213,872;13,872;non;;',
        'Forage;01/12/2026 07:52;0,500;192,070;oui;8982,210;',
        'Eau potable;02/12/2026 07:50;1219,004;5,132;non;;"vanne; fuite"',
        "Forage;02/12/2026 08:00;3,000;—;oui;—;'=compteur neuf",
        '',
      ].join('\r\n'),
    );
  });

  it('le premier relevé n’a pas de volume ; sans relevé sur la période, la ligne des titres seule', () => {
    const premiers = tableurDesReleves(RELEVES, { du: '2026-11-01', au: '2026-11-20' });
    assert.deepEqual(
      premiers.lignes.slice(1).map((l) => l.slice(0, 4).join(';')),
      ['Eau potable;01/11/2026 08:00;1200,000;—', 'Forage;20/11/2026 07:52;8790,640;—'],
    );
    assert.equal(tableurDesReleves(RELEVES, { du: '2026-11-02', au: '2026-11-19' }).nombre, 0);
  });
});

function jourMeteo(jour: string, pluieMm: number | null): JourMeteo {
  return { jour, et0Mm: null, pluieMm, tMinC: null, tMaxC: null, ventKmH: null, rafalesKmH: null, directionDeg: null, code: null };
}

/** La lecture de jeudi 7 h, et ce que l'appli garde : la pluie prévue la veille et la pluie notée au pluviomètre. */
const LECTURE: LectureMeteo = {
  luLe: aLaFerme(JEUDI, '07:00'),
  latitude: 46.5,
  longitude: 2.5,
  jours: [jourMeteo(LUNDI, 2.4), jourMeteo(MARDI, 0), jourMeteo(MERCREDI, 7.4), jourMeteo(JEUDI, 1)],
};
const SOURCES: SourcesDePluie = { lecture: LECTURE, prevues: new Map([[MARDI, 6.2], [MERCREDI, 0]]), mesurees: new Map([[MERCREDI, 8.6]]) };

describe('le tableur des précipitations', () => {
  it('un jour par ligne : prévue, estimée et mesurée séparées, « — » pour l’inconnu, la note de la pluie notée', () => {
    const tableur = tableurDesPluies(SOURCES, new Map([[MERCREDI, 'orage']]), { du: LUNDI, au: JEUDI }, JEUDI);
    assert.equal(tableur.nom, 'precipitations-2026-11-30-au-2026-12-03.csv');
    assert.equal(tableur.nombre, 4);
    assert.equal(
      ecrireTableur(tableur.lignes),
      [
        '﻿Date;Prévue (mm);Estimée (mm);Mesurée (mm);Note',
        '30/11/2026;—;2,4;—;',
        '01/12/2026;6,2;0;—;',
        '02/12/2026;0;7,4;8,6;orage',
        // Aujourd'hui n'est pas fini : sa pluie n'est pas encore estimée.
        '03/12/2026;—;—;—;',
        '',
      ].join('\r\n'),
    );
  });

  it('l’historique est la même règle, sur ses derniers jours', () => {
    assert.deepEqual(joursDeLHistorique(7, JEUDI, SOURCES), joursDeLaPeriode({ du: '2026-11-27', au: JEUDI }, JEUDI, SOURCES));
    assert.equal(joursDeLaPeriode({ du: JEUDI, au: JEUDI }, JEUDI, SOURCES).length, 1);
  });
});

describe('les tableurs d’après les données de l’appareil', () => {
  async function magasinDeLaSemaine(): Promise<Magasin> {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ICI });
    for (const facon of ['aspersion', 'goutte-a-goutte'] as const) for (const [zone, p] of PLANNING[facon]) await ecrirePlan(magasin, LUNDI, facon, zone, p);
    for (const [ligne, coche] of COCHES) await magasin.modifier(COLLECTION_COCHES, ligne, coche);
    for (const r of MINUTEURS) await magasin.modifier(COLLECTION_ARROSAGES, r.id, r.arrosage);
    for (const [m, valeur] of Object.entries(MM_PAR_HEURE)) await magasin.modifier('reglages', `mm-par-heure.${m}`, valeur);
    for (const r of RELEVES) await magasin.modifier(COLLECTION_RELEVES, r.id, r.releve);
    await magasin.modifier(COLLECTION_PLUIES, MERCREDI, { mm: 8.6, note: 'orage' });
    await magasin.modifier(COLLECTION_PREVISIONS, MARDI, { mm: 6.2 });
    return magasin;
  }

  it('les arrosages faits : minuteurs, planning, cases et mm/h gardés', async () => {
    const magasin = await magasinDeLaSemaine();
    const tableur = tableurAExporter(magasin, 'arrosages', SEMAINE, MAINTENANT, null);
    assert.deepEqual(tableur, tableurDesArrosages(faits(), SEMAINE));
    // Une période qui commence en milieu de semaine : les lignes cochées d'avant n'y sont pas.
    const depuisMardi = tableurAExporter(magasin, 'arrosages', { du: MARDI, au: JEUDI }, MAINTENANT, null);
    assert.ok(!depuisMardi.lignes.some((l) => l[0] === 'B1 nord'));
    assert.equal(depuisMardi.nombre, 6);
  });

  it('un minuteur démarré dans l’appli compte une fois fini', async () => {
    const magasin = await magasinDeLaSemaine();
    await demarrerArrosages(magasin, [{ zone: 'B3n', facon: 'aspersion', mm: 6, mmParHeure: 6 }], 'passerelle', MAINTENANT);
    const pendant = tableurAExporter(magasin, 'arrosages', SEMAINE, MAINTENANT + 30 * MINUTE, null);
    const apres = tableurAExporter(magasin, 'arrosages', SEMAINE, MAINTENANT + 60 * MINUTE, null);
    assert.ok(!pendant.lignes.some((l) => l[0] === 'B3 nord'));
    assert.ok(apres.lignes.some((l) => l.join(';') === 'B3 nord;aspersion;02/12/2026;14:02;6;1 h 00;minuteur'));
  });

  it('les relevés et les précipitations', async () => {
    const magasin = await magasinDeLaSemaine();
    assert.deepEqual(tableurAExporter(magasin, 'releves', { du: MARDI, au: MERCREDI }, MAINTENANT, null), tableurDesReleves(RELEVES, { du: MARDI, au: MERCREDI }));
    const pluies = tableurAExporter(magasin, 'pluies', { du: LUNDI, au: JEUDI }, aLaFerme(JEUDI, '09:00'), LECTURE);
    assert.deepEqual(
      pluies.lignes.slice(1).map((l) => l.join(';')),
      ['30/11/2026;—;2,4;—;', '01/12/2026;6,2;0;—;', '02/12/2026;—;7,4;8,6;orage', '03/12/2026;—;—;—;'],
    );
  });
});
