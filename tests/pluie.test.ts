/**
 * La pluie (cahier des charges, § 4.8 ; D-021) : la pluie notée au
 * pluviomètre (saisie, vérification, la même règle pour l'appli, le serveur
 * et la sauvegarde), la pluie prévue gardée la veille, la pluie retenue dans
 * le déficit, et l'historique des précipitations (jours, sommes, barres,
 * textes). Prévu, estimé et mesuré restent trois natures distinctes ; une
 * pluie inconnue n'est jamais un zéro.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lireLigne } from '../src/donnees/lignes.ts';
import { lundiDe } from '../src/metier/calendrier.ts';
import { NOTE_LONGUEUR_MAX } from '../src/metier/compteurs.ts';
import { JOURS_D_HISTORIQUE, type JourMeteo, type LectureMeteo } from '../src/metier/meteo.ts';
import {
  barresDeLHistorique,
  COLLECTION_PLUIES,
  COLLECTION_PREVISIONS,
  ecrireDuAu,
  ecrireJoursConnus,
  ecrireLaBarreDePluie,
  ecrireSomme,
  estPluieNoteeValide,
  estPluiePrevueValide,
  jourDeLaBarre,
  joursDeLHistorique,
  lireLaPluie,
  nomDeLaBarreDePluie,
  PERIODE_DE_PLUIE_PAR_DEFAUT,
  PERIODES_DE_PLUIE,
  pluieRetenue,
  PLUIE_NOTEE_MM_MAX,
  premierJourPrevu,
  previsionAGarder,
  saisieDeLaPluie,
  sommeDe,
  type BarreDePluie,
  type JourDePluie,
  type SaisieDePluie,
  type SourcesDePluie,
} from '../src/metier/pluie.ts';

const AUJOURD_HUI = '2026-12-02';
const MATIN = Date.parse('2026-12-02T07:00:00+01:00');

function jourMeteo(jour: string, pluieMm: number | null): JourMeteo {
  return { jour, et0Mm: null, pluieMm, tMinC: null, tMaxC: null, ventKmH: null, rafalesKmH: null, directionDeg: null, code: null };
}

function lecture(luLe: number, pluies: Record<string, number | null>): LectureMeteo {
  return { luLe, latitude: 46.5, longitude: 2.5, jours: Object.entries(pluies).map(([jour, mm]) => jourMeteo(jour, mm)) };
}

function saisie(modifs: Partial<SaisieDePluie> = {}): SaisieDePluie {
  return { jour: AUJOURD_HUI, mm: '4,5', note: '', ...modifs };
}

function jourDePluie(jour: string, modifs: Partial<JourDePluie> = {}): JourDePluie {
  return { jour, prevue: null, estimee: null, mesuree: null, ...modifs };
}

describe('une pluie notée bien formée (la même règle partout)', () => {
  it('accepte des mm de 0 à 500, au dixième, avec une note facultative', () => {
    assert.equal(PLUIE_NOTEE_MM_MAX, 500);
    for (const [jour, valeur] of [
      ['2026-12-01', { mm: 4.5, note: '' }],
      ['2026-12-01', { mm: 0, note: 'vérifié, rien dans le pluviomètre' }],
      ['2000-01-01', { mm: 500, note: 'x'.repeat(NOTE_LONGUEUR_MAX) }],
      ['2026-12-01', { mm: 0.3, note: '' }],
    ] as const) {
      assert.ok(estPluieNoteeValide(jour, valeur), JSON.stringify([jour, valeur]));
    }
  });

  it('refuse un jour qui n’existe pas ou hors de 2000-2100, des mm hors bornes ou au centième, une forme inattendue', () => {
    const bonne = { mm: 4.5, note: '' };
    for (const jour of ['2026-02-30', '1999-12-31', '2101-01-01', 'hier', '2026-12-01T00:00']) assert.ok(!estPluieNoteeValide(jour, bonne), jour);
    for (const valeur of [
      { mm: -0.1, note: '' },
      { mm: 500.1, note: '' },
      { mm: 4.55, note: '' },
      { mm: '4,5', note: '' },
      { mm: Number.NaN, note: '' },
      { mm: Number.POSITIVE_INFINITY, note: '' },
      { mm: null, note: '' },
      { mm: 4.5 },
      { mm: 4.5, note: '', heure: '07:00' },
      { mm: 4.5, note: 'x'.repeat(NOTE_LONGUEUR_MAX + 1) },
      { mm: 4.5, note: 3 },
      [4.5, ''],
      4.5,
      null,
    ]) {
      assert.ok(!estPluieNoteeValide('2026-12-01', valeur), JSON.stringify(valeur));
    }
  });

  it('une ligne de pluie notée ou prévue est lue par ces règles, des deux côtés', () => {
    const ligne = (collection: string, id: string, valeur: unknown) => ({
      collection,
      id,
      valeur,
      efface: false,
      modifieLe: MATIN,
      appareil: '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10',
      appareilNom: 'téléphone',
    });
    assert.ok(lireLigne(ligne(COLLECTION_PLUIES, '2026-12-01', { mm: 4.5, note: 'orage' }), MATIN));
    assert.equal(lireLigne(ligne(COLLECTION_PLUIES, '2026-12-01', { mm: 4.55, note: '' }), MATIN), null);
    assert.equal(lireLigne(ligne(COLLECTION_PLUIES, 'pluie-du-jour', { mm: 4.5, note: '' }), MATIN), null);
    assert.ok(lireLigne({ ...ligne(COLLECTION_PLUIES, '2026-12-01', null), efface: true }, MATIN), 'une pluie supprimée');
    assert.ok(lireLigne(ligne(COLLECTION_PREVISIONS, '2026-12-03', { mm: 2 }), MATIN));
    assert.equal(lireLigne(ligne(COLLECTION_PREVISIONS, '2026-12-03', { mm: 2, note: '' }), MATIN), null);
  });
});

describe('une pluie prévue bien formée', () => {
  it('des mm de 0 à 2 000, au dixième, comme la lecture d’Open-Meteo ; rien d’autre', () => {
    assert.ok(estPluiePrevueValide('2026-12-03', { mm: 0 }));
    assert.ok(estPluiePrevueValide('2026-12-03', { mm: 2000 }));
    assert.ok(estPluiePrevueValide('2026-12-03', { mm: 12.7 }));
    for (const valeur of [{ mm: 2000.1 }, { mm: 1.25 }, { mm: -1 }, { mm: null }, {}, { mm: 1, note: '' }, null, 1]) {
      assert.ok(!estPluiePrevueValide('2026-12-03', valeur), JSON.stringify(valeur));
    }
    assert.ok(!estPluiePrevueValide('2026-13-03', { mm: 1 }));
  });
});

describe('« Noter la pluie » : lire ce que François tape', () => {
  it('lit les mm à la française ou avec un point, garde la note sans espaces autour', () => {
    assert.deepEqual(lireLaPluie(saisie(), AUJOURD_HUI), { ok: true, jour: AUJOURD_HUI, pluie: { mm: 4.5, note: '' } });
    assert.deepEqual(lireLaPluie(saisie({ jour: '2026-12-01', mm: ' 12.5 ', note: '  orage la nuit  ' }), AUJOURD_HUI), {
      ok: true,
      jour: '2026-12-01',
      pluie: { mm: 12.5, note: 'orage la nuit' },
    });
    assert.deepEqual(lireLaPluie(saisie({ mm: '0' }), AUJOURD_HUI), { ok: true, jour: AUJOURD_HUI, pluie: { mm: 0, note: '' } }, '0 mm : vérifié, rien n’est tombé');
    assert.deepEqual(lireLaPluie(saisie({ jour: '2000-01-01', mm: '500' }), AUJOURD_HUI), { ok: true, jour: '2000-01-01', pluie: { mm: 500, note: '' } });
  });

  it('ce qu’elle accepte passe toujours la règle commune', () => {
    for (const s of [saisie(), saisie({ mm: '0,1' }), saisie({ mm: '499,9', note: 'n'.repeat(NOTE_LONGUEUR_MAX) })]) {
      const lu = lireLaPluie(s, AUJOURD_HUI);
      assert.ok(lu.ok && estPluieNoteeValide(lu.jour, lu.pluie), JSON.stringify(s));
    }
  });

  it('refuse, en disant quoi faire : jour manquant, trop ancien ou à venir', () => {
    assert.deepEqual(lireLaPluie(saisie({ jour: '' }), AUJOURD_HUI), { ok: false, message: 'Indiquez le jour de la pluie.' });
    assert.deepEqual(lireLaPluie(saisie({ jour: '2026-02-30' }), AUJOURD_HUI), { ok: false, message: 'Indiquez le jour de la pluie.' });
    assert.deepEqual(lireLaPluie(saisie({ jour: '1999-12-31' }), AUJOURD_HUI), { ok: false, message: 'Indiquez un jour à partir du 1er janvier 2000.' });
    assert.deepEqual(lireLaPluie(saisie({ jour: '2026-12-03' }), AUJOURD_HUI), { ok: false, message: 'Ce jour n’est pas encore passé : vérifiez le jour de la pluie.' });
  });

  it('refuse des mm absents, illisibles, négatifs, au-delà de 500 ou à plus d’une décimale : rien n’est arrondi en douce', () => {
    assert.deepEqual(lireLaPluie(saisie({ mm: '' }), AUJOURD_HUI), { ok: false, message: 'Écrivez les mm lus sur votre pluviomètre, par exemple 4,5.' });
    assert.deepEqual(lireLaPluie(saisie({ mm: '   ' }), AUJOURD_HUI), { ok: false, message: 'Écrivez les mm lus sur votre pluviomètre, par exemple 4,5.' });
    for (const mm of ['beaucoup', '4,5,6', '-1', '4 mm']) {
      assert.deepEqual(lireLaPluie(saisie({ mm }), AUJOURD_HUI), { ok: false, message: 'Ces mm ne se lisent pas : écrivez un nombre, par exemple 4,5.' }, mm);
    }
    assert.deepEqual(lireLaPluie(saisie({ mm: '500,1' }), AUJOURD_HUI), { ok: false, message: 'Plus de 500 mm en un jour ? Vérifiez la lecture.' });
    assert.deepEqual(lireLaPluie(saisie({ mm: '4,55' }), AUJOURD_HUI), { ok: false, message: 'Écrivez les mm avec une décimale au plus, par exemple 4,5.' });
  });

  it('refuse une note trop longue', () => {
    assert.deepEqual(lireLaPluie(saisie({ note: 'n'.repeat(NOTE_LONGUEUR_MAX + 1) }), AUJOURD_HUI), { ok: false, message: 'La note est trop longue : 500 caractères au plus.' });
  });

  it('une pluie déjà notée se remet dans le formulaire telle qu’elle est, et se relit à l’identique', () => {
    assert.deepEqual(saisieDeLaPluie('2026-12-01', { mm: 4.5, note: 'orage' }), { jour: '2026-12-01', mm: '4,5', note: 'orage' });
    for (const pluie of [
      { mm: 0, note: '' },
      { mm: 12, note: '' },
      { mm: 499.9, note: 'n' },
    ]) {
      assert.deepEqual(lireLaPluie(saisieDeLaPluie('2026-12-01', pluie), AUJOURD_HUI), { ok: true, jour: '2026-12-01', pluie });
    }
  });
});

describe('la pluie retenue dans le déficit (§ 4.8)', () => {
  it('celle du pluviomètre si elle est notée, même à 0 ; sinon celle du modèle, inconnue comprise', () => {
    assert.deepEqual(pluieRetenue(2.5, null), { mm: 2.5, mesuree: false });
    assert.deepEqual(pluieRetenue(2.5, 4), { mm: 4, mesuree: true });
    assert.deepEqual(pluieRetenue(2.5, 0), { mm: 0, mesuree: true });
    assert.deepEqual(pluieRetenue(null, 3), { mm: 3, mesuree: true });
    assert.deepEqual(pluieRetenue(null, null), { mm: null, mesuree: false });
  });
});

describe('la pluie prévue gardée la veille (D-021)', () => {
  it('celle de demain, d’après le jour de la lecture à la ferme', () => {
    assert.deepEqual(previsionAGarder(lecture(MATIN, { '2026-12-01': 3, '2026-12-02': 0, '2026-12-03': 2, '2026-12-04': 8 })), { jour: '2026-12-03', prevue: { mm: 2 } });
  });

  it('à la ferme, minuit passe à l’heure de Paris, été comme hiver', () => {
    const pluies = { '2026-12-03': 2, '2026-12-04': 5 };
    assert.equal(previsionAGarder(lecture(Date.parse('2026-12-02T23:30:00+01:00'), pluies))?.jour, '2026-12-03');
    assert.equal(previsionAGarder(lecture(Date.parse('2026-12-03T00:30:00+01:00'), pluies))?.jour, '2026-12-04', 'déjà le 3 à la ferme, encore le 2 en temps universel');
    assert.equal(previsionAGarder(lecture(Date.parse('2026-07-02T00:30:00+02:00'), { '2026-07-02': 0, '2026-07-03': 1.5 }))?.jour, '2026-07-03');
  });

  it('rien si la pluie de demain est inconnue ou absente de la lecture : jamais un zéro inventé', () => {
    assert.equal(previsionAGarder(lecture(MATIN, { '2026-12-02': 0, '2026-12-03': null })), null);
    assert.equal(previsionAGarder(lecture(MATIN, { '2026-12-02': 0 })), null);
  });
});

describe('les jours de l’historique', () => {
  const sources = (modifs: Partial<SourcesDePluie> = {}): SourcesDePluie => ({ lecture: null, prevues: new Map(), mesurees: new Map(), ...modifs });

  it('les 7, 30 ou 90 derniers jours, 30 par défaut', () => {
    assert.deepEqual(PERIODES_DE_PLUIE, [7, 30, JOURS_D_HISTORIQUE]);
    assert.equal(JOURS_D_HISTORIQUE, 90);
    assert.equal(PERIODE_DE_PLUIE_PAR_DEFAUT, 30);
  });

  it('aujourd’hui compris, du plus ancien au plus récent', () => {
    const jours = joursDeLHistorique(7, AUJOURD_HUI, sources());
    assert.deepEqual(
      jours.map((j) => j.jour),
      ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'],
    );
    assert.ok(jours.every((j) => j.prevue === null && j.estimee === null && j.mesuree === null), 'rien de connu : tout reste « — »');
    assert.equal(joursDeLHistorique(90, AUJOURD_HUI, sources())[0]?.jour, '2026-09-04');
  });

  it('chaque nature à sa place : la prévue gardée, l’estimée par le modèle, la mesurée notée, un 0 noté reste un 0', () => {
    const jours = joursDeLHistorique(
      4,
      AUJOURD_HUI,
      sources({
        lecture: lecture(MATIN, { '2026-11-28': 9, '2026-11-29': 1.2, '2026-11-30': 0, '2026-12-01': 3.4, '2026-12-02': 6 }),
        prevues: new Map([
          ['2026-11-29', 2],
          ['2026-12-01', 5],
          ['2026-12-02', 7.5],
          ['2026-12-03', 1],
        ]),
        mesurees: new Map([
          ['2026-11-30', 0],
          ['2026-12-01', 4.5],
          ['2026-12-02', 1],
        ]),
      }),
    );
    assert.deepEqual(jours, [
      { jour: '2026-11-29', prevue: 2, estimee: 1.2, mesuree: null },
      { jour: '2026-11-30', prevue: null, estimee: 0, mesuree: 0 },
      { jour: '2026-12-01', prevue: 5, estimee: 3.4, mesuree: 4.5 },
      { jour: '2026-12-02', prevue: 7.5, estimee: null, mesuree: 1 },
    ]);
  });

  it('aujourd’hui n’est pas fini : sa pluie lue n’est qu’une prévision, l’estimée reste inconnue jusqu’au lendemain', () => {
    const jours = joursDeLHistorique(1, AUJOURD_HUI, sources({ lecture: lecture(MATIN, { '2026-12-02': 6 }) }));
    assert.deepEqual(jours, [{ jour: AUJOURD_HUI, prevue: null, estimee: null, mesuree: null }]);
  });

  it('l’estimée d’un jour qui n’était pas fini à l’heure de la lecture reste inconnue (ce n’était qu’une prévision)', () => {
    const luHier = lecture(Date.parse('2026-12-01T07:00:00+01:00'), { '2026-11-30': 1, '2026-12-01': 7 });
    assert.deepEqual(
      joursDeLHistorique(3, AUJOURD_HUI, sources({ lecture: luHier })).map((j) => j.estimee),
      [1, null, null],
    );
  });
});

describe('les sommes de l’historique', () => {
  const jours = [jourDePluie('2026-11-29', { prevue: 0.1, mesuree: 0 }), jourDePluie('2026-11-30', { prevue: 0.2 }), jourDePluie('2026-12-01')];

  it('la somme des jours connus, avec leur nombre ; une pluie non notée n’est pas comptée comme un zéro', () => {
    assert.deepEqual(sommeDe(jours, 'prevue'), { mm: 0.3, joursConnus: 2, jours: 3 }, 'arrondie au dixième');
    assert.deepEqual(sommeDe(jours, 'mesuree'), { mm: 0, joursConnus: 1, jours: 3 });
    assert.deepEqual(sommeDe(jours, 'estimee'), { mm: null, joursConnus: 0, jours: 3 });
  });

  it('s’écrivent en mm, ou « — » ; le nombre de jours connus n’est dit que s’il en manque', () => {
    assert.equal(ecrireSomme(sommeDe(jours, 'prevue')), '0,3 mm');
    assert.equal(ecrireSomme(sommeDe(jours, 'mesuree')), '0,0 mm');
    assert.equal(ecrireSomme(sommeDe(jours, 'estimee')), '—');
    assert.equal(ecrireJoursConnus({ mm: 12, joursConnus: 30, jours: 30 }), '');
    assert.equal(ecrireJoursConnus({ mm: 3, joursConnus: 1, jours: 30 }), '1 jour sur 30');
    assert.equal(ecrireJoursConnus({ mm: 9, joursConnus: 12, jours: 30 }), '12 jours sur 30');
    assert.equal(ecrireJoursConnus({ mm: null, joursConnus: 0, jours: 7 }), 'aucun jour sur 7');
  });
});

describe('les barres du graphique', () => {
  const periode = (nombre: number) => joursDeLHistorique(nombre, AUJOURD_HUI, { lecture: null, prevues: new Map(), mesurees: new Map() });

  it('une barre par jour jusqu’à 30 jours', () => {
    for (const nombre of [7, 30]) {
      const { parSemaine, barres } = barresDeLHistorique(periode(nombre));
      assert.equal(parSemaine, false);
      assert.equal(barres.length, nombre);
      assert.ok(barres.every((b) => b.debut === b.fin && b.prevue.jours === 1));
    }
  });

  it('sur 90 jours, une barre par semaine du lundi au dimanche, les deux du bord tronquées à la période', () => {
    const { parSemaine, barres } = barresDeLHistorique(periode(90));
    assert.equal(parSemaine, true);
    assert.equal(barres.length, 14);
    assert.deepEqual([barres[0]?.debut, barres[0]?.fin, barres[0]?.mesuree.jours], ['2026-09-04', '2026-09-06', 3], 'du vendredi au dimanche');
    assert.deepEqual([barres[13]?.debut, barres[13]?.fin, barres[13]?.mesuree.jours], ['2026-11-30', '2026-12-02', 3], 'du lundi à aujourd’hui, mercredi');
    for (const barre of barres.slice(1, -1)) {
      assert.equal(lundiDe(barre.debut), barre.debut);
      assert.equal(barre.mesuree.jours, 7);
    }
    assert.equal(
      barres.reduce((n, b) => n + b.mesuree.jours, 0),
      90,
    );
  });

  it('les sommes d’une semaine ne comptent que ses jours connus', () => {
    const jours = periode(90).map((j) => (j.jour >= '2026-11-23' && j.jour <= '2026-11-25' ? { ...j, mesuree: 2.5, estimee: 1 } : j));
    const semaine = barresDeLHistorique(jours).barres.find((b) => b.debut === '2026-11-23');
    assert.deepEqual(semaine?.mesuree, { mm: 7.5, joursConnus: 3, jours: 7 });
    assert.deepEqual(semaine?.prevue, { mm: null, joursConnus: 0, jours: 7 });
  });
});

describe('ce que l’historique écrit', () => {
  it('« du 2 au 8 novembre », « du 30 novembre au 6 décembre », « du 1er au 7 décembre »', () => {
    assert.equal(ecrireDuAu('2026-11-02', '2026-11-08'), 'du 2 au 8 novembre');
    assert.equal(ecrireDuAu('2026-11-30', '2026-12-06'), 'du 30 novembre au 6 décembre');
    assert.equal(ecrireDuAu('2026-12-01', '2026-12-07'), 'du 1er au 7 décembre');
    assert.equal(ecrireDuAu('2026-12-28', '2027-01-03'), 'du 28 décembre au 3 janvier');
  });

  it('le nom d’une barre : le jour, ou la semaine par son lundi, même avant le début de la période (comme le graphique de consommation)', () => {
    const [jour] = barresDeLHistorique([jourDePluie('2026-12-01')]).barres;
    assert.ok(jour);
    assert.equal(jourDeLaBarre(jour, false), '2026-12-01');
    assert.equal(nomDeLaBarreDePluie(jour, false), 'Mardi 1er décembre');
    const semaines = barresDeLHistorique(joursDeLHistorique(90, AUJOURD_HUI, { lecture: null, prevues: new Map(), mesurees: new Map() })).barres;
    assert.deepEqual(
      semaines.map((b) => jourDeLaBarre(b, true)).filter((j, i) => i === 0 || i >= 12),
      ['2026-08-31', '2026-11-23', '2026-11-30'],
    );
    assert.deepEqual(
      semaines.map((b) => nomDeLaBarreDePluie(b, true)).filter((_, i) => i === 0 || i >= 12),
      ['Semaine du 31 août', 'Semaine du 23 novembre', 'Semaine du 30 novembre'],
    );
  });

  it('les trois chiffres d’une barre, et pour une semaine le nombre de jours connus s’il en manque', () => {
    const [jour] = barresDeLHistorique([jourDePluie('2026-12-01', { prevue: 4.2, mesuree: 4.5 })]).barres;
    assert.ok(jour);
    assert.equal(ecrireLaBarreDePluie(jour), 'prévue 4,2 mm · estimée — · mesurée 4,5 mm');
    const jours = Array.from({ length: 7 }, (_, i) => jourDePluie(`2026-11-${String(23 + i)}`, { prevue: i < 2 ? 2.1 : null, estimee: 1 }));
    const semaine: BarreDePluie = { debut: '2026-11-23', fin: '2026-11-29', prevue: sommeDe(jours, 'prevue'), estimee: sommeDe(jours, 'estimee'), mesuree: sommeDe(jours, 'mesuree') };
    assert.equal(ecrireLaBarreDePluie(semaine), 'prévue 4,2 mm (2 jours sur 7) · estimée 7,0 mm · mesurée —');
  });

  it('le premier jour dont la prévision est gardée : avant lui, rien de « prévu »', () => {
    assert.equal(premierJourPrevu(new Map()), null);
    assert.equal(
      premierJourPrevu(
        new Map([
          ['2026-11-20', 1],
          ['2026-11-03', 0],
        ]),
      ),
      '2026-11-03',
    );
  });
});
