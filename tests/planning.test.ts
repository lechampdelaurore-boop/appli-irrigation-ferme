/**
 * Le planning de la semaine (cahier des charges, § 4.3 ; D-010, D-024) : la
 * ligne d'une zone et sa validation, le partage du total entre les jours
 * cochés, les parts modifiées à la main, le total changé, « Régler d'un
 * coup », le déficit de la semaine et le chiffre proposé par la météo, ce
 * que l'écran dit des parts ; puis la garde dans l'appareil.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lireLigne } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { ecrirePlan, planningGarde } from '../src/donnees/planning.ts';
import type { JourMeteo, LectureMeteo } from '../src/metier/meteo.ts';
import {
  aDesJours,
  basculerJour,
  changerParts,
  changerTotal,
  COLLECTION_PLANNING,
  deficitDeLaSemaine,
  ecrireLaSemaine,
  estDeNuit,
  estPlanValide,
  GROUPES,
  idDuPlan,
  joursDeLaSemaine,
  lignesDuJour,
  lireIdDuPlan,
  lireLaPart,
  lireLeTotal,
  mmProposesParLaMeteo,
  nouveauPlan,
  partsDe,
  remettreAEgalite,
  resumeDesParts,
  totalApres,
  zonesSansJour,
  type JourDuPlan,
  type PlanDeZone,
  type PlanningDeLaSemaine,
} from '../src/metier/planning.ts';
import { ZONES, zoneParId, type Zone } from '../src/metier/zones.ts';

const LUNDI = '2026-11-30';
const ID = idDuPlan(LUNDI, 'aspersion', 'B1n');
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
/** Le 2 décembre 2026 à 9 h, heure de la ferme. */
const MAINTENANT = Date.UTC(2026, 11, 2, 8, 0);

function zone(id: string): Zone {
  const trouvee = zoneParId(id);
  if (!trouvee) throw new Error(`Zone ${id} inconnue`);
  return trouvee;
}

/** Un plan d'après ses jours, écrits « L M M J V S D » : `x` coché, `.` non coché, un nombre pour une part à la main. */
function plan(jours: readonly (string | number)[], mm: number | null): PlanDeZone {
  return { jours: jours.map((j): JourDuPlan => (typeof j === 'number' ? j : j === 'x')), mm };
}

const VIDE = ['.', '.', '.', '.', '.', '.', '.'];

describe('la ligne d’une zone du planning', () => {
  it('son identifiant dit le lundi, la liste et la zone', () => {
    assert.equal(ID, '2026-11-30.aspersion.B1n');
    assert.deepEqual(lireIdDuPlan(ID), { lundi: LUNDI, facon: 'aspersion', zone: zone('B1n') });
    assert.deepEqual(lireIdDuPlan('2026-11-30.goutte-a-goutte.T3'), { lundi: LUNDI, facon: 'goutte-a-goutte', zone: zone('T3') });
    for (const refuse of ['2026-12-01.aspersion.B1n', '2026-11-30.arrosoir.B1n', '2026-11-30.aspersion.B13n', '2026-11-30.aspersion.B1n.x', '2026-02-30.aspersion.B1n', 'B1n']) {
      assert.equal(lireIdDuPlan(refuse), null, refuse);
    }
  });

  it('est valide : sept jours, des mm au dixième, des parts à la main qui tiennent avec le total', () => {
    for (const valide of [plan(VIDE, null), plan(VIDE, 18), plan(['x', '.', 'x', '.', 'x', '.', '.'], 18), plan([8, '.', 'x', '.', 'x', '.', '.'], 20), plan([5, 6, 7, '.', '.', '.', '.'], 18), plan(VIDE, 500)]) {
      assert.ok(estPlanValide(ID, valide), JSON.stringify(valide));
    }
    const refuses: unknown[] = [
      null,
      { jours: [false, false, false, false, false, false], mm: 18 },
      { jours: [false, false, false, false, false, false, false], mm: 18, autre: 1 },
      { jours: [false, false, false, false, false, false, false] },
      plan(VIDE, 0),
      plan(VIDE, -3),
      plan(VIDE, 12.25),
      plan(VIDE, 500.1),
      plan([0, '.', '.', '.', '.', '.', '.'], 18),
      plan([6.25, 'x', '.', '.', '.', '.', '.'], 18),
      { jours: ['x', false, false, false, false, false, false], mm: 18 },
      plan([8, 'x', '.', '.', '.', '.', '.'], null),
      plan([5, 6, '.', '.', '.', '.', '.'], 12),
      plan([10, 'x', 'x', '.', '.', '.', '.'], 10),
    ];
    for (const refuse of refuses) assert.ok(!estPlanValide(ID, refuse), JSON.stringify(refuse));
    assert.ok(!estPlanValide('2026-12-01.aspersion.B1n', plan(VIDE, 18)), 'un identifiant qui n’est pas un lundi');
  });

  it('passe par lireLigne comme toute ligne, effacement compris', () => {
    const ligne = { collection: COLLECTION_PLANNING, id: ID, valeur: plan(['x', '.', '.', '.', '.', '.', '.'], 6), efface: false, modifieLe: MAINTENANT, appareil: ICI, appareilNom: 'téléphone' };
    assert.deepEqual(lireLigne(ligne, MAINTENANT), ligne);
    assert.deepEqual(lireLigne({ ...ligne, efface: true, valeur: null }, MAINTENANT), { ...ligne, efface: true, valeur: null });
    assert.equal(lireLigne({ ...ligne, valeur: plan(VIDE, 6.05) }, MAINTENANT), null);
    assert.equal(lireLigne({ ...ligne, id: '2026-12-02.aspersion.B1n' }, MAINTENANT), null);
  });
});

describe('le partage du total entre les jours cochés (§ 4.3, D-010)', () => {
  it('à parts égales arrondies au dixième, le reste au dernier jour', () => {
    assert.deepEqual(partsDe(plan(['x', '.', 'x', '.', 'x', '.', '.'], 30)), [10, null, 10, null, 10, null, null]);
    assert.deepEqual(partsDe(plan(['x', '.', 'x', '.', 'x', '.', '.'], 10)), [3.3, null, 3.3, null, 3.4, null, null]);
    assert.deepEqual(partsDe(plan(['.', 'x', '.', 'x', '.', 'x', '.'], 18)), [null, 6, null, 6, null, 6, null]);
    assert.deepEqual(partsDe(plan(['x', 'x', 'x', '.', '.', '.', '.'], 11)), [3.7, 3.7, 3.6, null, null, null, null]);
    assert.deepEqual(partsDe(plan(['x', '.', '.', '.', '.', '.', '.'], 12.5)), [12.5, null, null, null, null, null, null]);
  });

  it('jamais une part sous 0 : avec quelques dixièmes sur beaucoup de jours, les parts sont arrondies au dixième inférieur (D-024)', () => {
    const tous = ['x', 'x', 'x', 'x', 'x', 'x', 'x'];
    assert.deepEqual(partsDe(plan(tous, 1.1)), [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.5]);
    assert.deepEqual(partsDe(plan(tous, 0.4)), [0, 0, 0, 0, 0, 0, 0.4]);
  });

  it('la somme des parts fait toujours le total, quel que soit le nombre de jours', () => {
    for (let dixiemes = 1; dixiemes <= 600; dixiemes += 1) {
      for (let jours = 1; jours <= 7; jours += 1) {
        const parts = partsDe(plan(Array.from({ length: 7 }, (_, i) => (i < jours ? 'x' : '.')), dixiemes / 10)).filter((p): p is number => p !== null);
        assert.equal(Math.round(parts.reduce((a, b) => a + b * 10, 0)), dixiemes, `${dixiemes / 10} mm sur ${jours} jours`);
        assert.ok(parts.every((p) => p >= 0));
        assert.ok(parts.at(-1)! > 0, `${dixiemes / 10} mm sur ${jours} jours : le dernier jour a sa part`);
      }
    }
  });

  it('une part à la main reste la sienne ; les autres jours se partagent le reste', () => {
    assert.deepEqual(partsDe(plan([8, '.', 'x', '.', 'x', '.', '.'], 20)), [8, null, 6, null, 6, null, null]);
    assert.deepEqual(partsDe(plan([5, 6, 7, '.', '.', '.', '.'], 18)), [5, 6, 7, null, null, null, null]);
  });

  it('total inconnu : parts inconnues, jamais inventées', () => {
    assert.deepEqual(partsDe(plan(['x', '.', 'x', '.', '.', '.', '.'], null)), [null, null, null, null, null, null, null]);
  });
});

describe('les gestes de l’étape 2', () => {
  it('une zone cochée part de la dose habituelle, sans jour', () => {
    assert.deepEqual(nouveauPlan(20), { jours: [false, false, false, false, false, false, false], mm: 20 });
    assert.deepEqual(nouveauPlan(null), { jours: [false, false, false, false, false, false, false], mm: null });
    assert.deepEqual(nouveauPlan(12.25).mm, 12.3, 'une dose à deux décimales est prise au dixième');
  });

  it('toucher un jour le coche ou le décoche ; les autres jours se re-partagent le total', () => {
    const lundiEtMercredi = basculerJour(basculerJour(plan(VIDE, 18), 0).plan, 2);
    assert.deepEqual(lundiEtMercredi, { plan: plan(['x', '.', 'x', '.', '.', '.', '.'], 18), note: null });
    assert.deepEqual(partsDe(lundiEtMercredi.plan), [9, null, 9, null, null, null, null]);
    const sansLundi = basculerJour(lundiEtMercredi.plan, 0);
    assert.deepEqual(partsDe(sansLundi.plan), [null, null, 18, null, null, null, null], 'le total reste celui de la semaine');
  });

  it('un jour modifié à la main ne bouge plus quand un autre jour est coché ou décoché', () => {
    const avecVendredi = basculerJour(plan([8, '.', 'x', '.', 'x', '.', '.'], 20), 4);
    assert.deepEqual(avecVendredi, { plan: plan([8, '.', 'x', '.', '.', '.', '.'], 20), note: null });
    assert.deepEqual(partsDe(avecVendredi.plan), [8, null, 12, null, null, null, null]);
    const avecSamedi = basculerJour(avecVendredi.plan, 5);
    assert.deepEqual(partsDe(avecSamedi.plan), [8, null, 6, null, null, 6, null]);
  });

  it('décocher un jour à la main retire sa part ; si tous les jours restants sont à la main, le total devient leur somme, et l’écran le dit', () => {
    const sansMercredi = basculerJour(plan([8, '.', 'x', '.', '.', '.', '.'], 20), 2);
    assert.deepEqual(sansMercredi.plan, plan([8, '.', '.', '.', '.', '.', '.'], 8));
    assert.equal(sansMercredi.note, 'Tous les jours ont une part modifiée à la main : le total de la semaine devient leur somme, 8 mm.');
    const sansLundi = basculerJour(plan([8, '.', 'x', '.', '.', '.', '.'], 20), 0);
    assert.deepEqual(sansLundi, { plan: plan(['.', '.', 'x', '.', '.', '.', '.'], 20), note: null });
  });

  it('un jour ajouté quand toutes les parts sont à la main : il ne resterait rien, les parts reviennent à égalité', () => {
    const ajoute = basculerJour(plan([5, 6, 7, '.', '.', '.', '.'], 18), 3);
    assert.deepEqual(ajoute.plan, plan(['x', 'x', 'x', 'x', '.', '.', '.'], 18));
    assert.equal(ajoute.note, 'Les parts modifiées à la main ne laissaient rien aux autres jours : parts remises à égalité.');
    assert.deepEqual(partsDe(ajoute.plan), [4.5, 4.5, 4.5, 4.5, null, null, null]);
  });

  it('changer le total remet les parts à égalité, et l’écran le dit', () => {
    assert.deepEqual(changerTotal(plan([8, '.', 'x', '.', 'x', '.', '.'], 20), 24), {
      plan: plan(['x', '.', 'x', '.', 'x', '.', '.'], 24),
      note: 'Total changé : les parts sont remises à égalité.',
    });
    assert.deepEqual(changerTotal(plan(['x', '.', 'x', '.', '.', '.', '.'], 20), 12), { plan: plan(['x', '.', 'x', '.', '.', '.', '.'], 12), note: null });
    assert.deepEqual(changerTotal(plan(['x', '.', '.', '.', '.', '.', '.'], 20), null).plan.mm, null);
  });

  it('changer la part d’un jour : ce jour est à la main, le total se recalcule', () => {
    const change = changerParts(plan(['x', '.', 'x', '.', 'x', '.', '.'], 18), new Map([[0, 8]]));
    assert.deepEqual(change, { ok: true, plan: plan([8, '.', 'x', '.', 'x', '.', '.'], 20), note: 'Total de la semaine : 20 mm.' });
    assert.ok(change.ok && estPlanValide(ID, change.plan));
  });

  it('une part laissée telle quelle ne compte pas comme modifiée', () => {
    assert.deepEqual(changerParts(plan(['x', '.', 'x', '.', 'x', '.', '.'], 18), new Map([[0, 6]])), {
      ok: true,
      plan: plan(['x', '.', 'x', '.', 'x', '.', '.'], 18),
      note: 'Rien de changé.',
    });
  });

  it('toutes les parts changées : le total est leur somme', () => {
    const change = changerParts(
      plan(['x', '.', 'x', '.', 'x', '.', '.'], 18),
      new Map([
        [0, 5],
        [2, 6.5],
        [4, 7],
      ]),
    );
    assert.deepEqual(change, { ok: true, plan: plan([5, '.', 6.5, '.', 7, '.', '.'], 18.5), note: 'Total de la semaine : 18,5 mm.' });
  });

  it('refuse plus de 500 mm dans la semaine, ou des parts sans total', () => {
    assert.deepEqual(changerParts(plan(['x', 'x', '.', '.', '.', '.', '.'], 400), new Map([[0, 450]])), { ok: false, message: 'Plus de 500 mm dans la semaine ? Vérifiez les parts.' });
    assert.deepEqual(changerParts(plan(['x', 'x', '.', '.', '.', '.', '.'], null), new Map([[0, 4]])), { ok: false, message: 'Notez d’abord le total de la semaine.' });
  });

  it('« Remettre des parts égales » garde le total', () => {
    assert.deepEqual(remettreAEgalite(plan([8, '.', 'x', '.', 'x', '.', '.'], 20)), { plan: plan(['x', '.', 'x', '.', 'x', '.', '.'], 20), note: 'Parts remises à égalité.' });
  });

  it('« − » et « + » : 1 mm de moins ou de plus, jamais sous 0,1 ni au-delà de 500', () => {
    assert.equal(totalApres(18, -1), 17);
    assert.equal(totalApres(18, 1), 19);
    assert.equal(totalApres(0.3, 1), 1.3);
    assert.equal(totalApres(null, 1), 1);
    assert.equal(totalApres(null, -1), null);
    assert.equal(totalApres(1, -1), null);
    assert.equal(totalApres(500, 1), null);
  });

  it('lit le total et la part tapés, sans rien arrondir en douce', () => {
    assert.deepEqual(lireLeTotal('18'), { ok: true, mm: 18 });
    assert.deepEqual(lireLeTotal('12,5'), { ok: true, mm: 12.5 });
    assert.deepEqual(lireLeTotal(''), { ok: true, mm: null });
    assert.deepEqual(lireLeTotal('12,55'), { ok: false, message: 'Écrivez les mm avec une décimale au plus, par exemple 6,5.' });
    assert.deepEqual(lireLeTotal('501'), { ok: false, message: 'Plus de 500 mm dans la semaine ? Vérifiez le chiffre.' });
    assert.match((lireLeTotal('0') as { message: string }).message, /^Ces mm ne se lisent pas/);
    assert.deepEqual(lireLaPart('6,5'), { ok: true, mm: 6.5 });
    assert.deepEqual(lireLaPart(''), { ok: false, message: 'Écrivez la part de ce jour, par exemple 6,5.' });
    assert.deepEqual(lireLaPart('600'), { ok: false, message: 'Plus de 500 mm en un jour ? Vérifiez le chiffre.' });
  });
});

describe('« Régler d’un coup » (§ 4.3)', () => {
  it('toutes les zones cochées, une famille, ou un bloc, nord et sud', () => {
    assert.deepEqual(
      GROUPES.map((g) => g.nom),
      ['Toutes les zones cochées ici', 'Tous les B', 'Tous les BF', 'Tous les T', ...Array.from({ length: 12 }, (_, i) => `B${i + 1} (nord et sud)`)],
    );
    const membres = (nom: string) => ZONES.filter((z) => GROUPES.find((g) => g.nom === nom)?.contient(z)).map((z) => z.id);
    assert.equal(membres('Toutes les zones cochées ici').length, 31);
    assert.equal(membres('Tous les B').length, 24);
    assert.deepEqual(membres('Tous les BF'), ['BF1', 'BF2', 'BF3']);
    assert.deepEqual(membres('Tous les T'), ['T1', 'T2', 'T3', 'T4']);
    assert.deepEqual(membres('B7 (nord et sud)'), ['B7n', 'B7s']);
  });
});

/** Une lecture de la météo qui couvre du `premier` au `dernier` jour, lue le 2 décembre à 9 h. */
function lecture(premier: string, dernier: string, et0Mm = 1.5, pluieMm = 0.5): LectureMeteo {
  const jours: JourMeteo[] = [];
  for (let jour = premier; jour <= dernier; jour = joursDeLaSemaine(jour)[1]!) {
    jours.push({ jour, et0Mm, pluieMm, tMinC: 2, tMaxC: 9, ventKmH: 10, rafalesKmH: 30, directionDeg: 200, code: 3 });
  }
  return { luLe: MAINTENANT, latitude: 47.5, longitude: -0.5, jours };
}

describe('le déficit de la semaine et le chiffre de la météo (§ 4.3, D-007)', () => {
  it('jours passés lus, puis la prévision : total ET0 − total pluie ; sous tunnel, ET0 × 0,80', () => {
    const { cumul, avecPluieMesuree } = deficitDeLaSemaine(LUNDI, lecture('2026-11-20', '2026-12-09'), '2026-12-02', new Map());
    assert.deepEqual(cumul, { et0Mm: 10.5, pluieMm: 3.5, pleinChampMm: 7, sousTunnelMm: 8.4 });
    assert.equal(avecPluieMesuree, false);
    assert.equal(mmProposesParLaMeteo(zone('B1n'), cumul), 7);
    assert.equal(mmProposesParLaMeteo(zone('BF2'), cumul), 7);
    assert.equal(mmProposesParLaMeteo(zone('T3'), cumul), 8.4);
  });

  it('la pluie notée au pluviomètre remplace celle du modèle', () => {
    const { cumul, avecPluieMesuree } = deficitDeLaSemaine(LUNDI, lecture('2026-11-20', '2026-12-09'), '2026-12-02', new Map([['2026-11-30', 4.5]]));
    assert.deepEqual(cumul, { et0Mm: 10.5, pluieMm: 7.5, pleinChampMm: 3, sousTunnelMm: 8.4 });
    assert.equal(avecPluieMesuree, true);
  });

  it('jamais sous 0 : une semaine de pluie propose 0', () => {
    const { cumul } = deficitDeLaSemaine(LUNDI, lecture('2026-11-20', '2026-12-09', 1, 6), '2026-12-02', new Map());
    assert.equal(mmProposesParLaMeteo(zone('B1n'), cumul), 0);
  });

  it('« — » tant que la prévision ne couvre pas toute la semaine, ou sans lecture', () => {
    const suivante = deficitDeLaSemaine('2026-12-07', lecture('2026-11-20', '2026-12-09'), '2026-12-02', new Map());
    assert.deepEqual(suivante.cumul, { et0Mm: null, pluieMm: null, pleinChampMm: null, sousTunnelMm: null });
    assert.equal(mmProposesParLaMeteo(zone('T1'), suivante.cumul), null);
    assert.equal(deficitDeLaSemaine(LUNDI, null, '2026-12-02', new Map()).cumul.pleinChampMm, null);
    const couverte = deficitDeLaSemaine('2026-12-07', lecture('2026-11-20', '2026-12-13'), '2026-12-02', new Map());
    assert.equal(couverte.cumul.pleinChampMm, 7, 'la semaine suivante, dès que la prévision la couvre');
  });
});

describe('ce que l’écran dit d’une zone et d’une semaine', () => {
  it('« 3 × 6 mm », « 1 h 00 chaque fois » ; « 3,3 + 3,3 + 3,4 mm », « de 33 min à 34 min »', () => {
    assert.deepEqual(resumeDesParts(plan(['x', '.', 'x', '.', 'x', '.', '.'], 18), 6), { chiffre: '3 × 6 mm', detail: '1 h 00 chaque fois' });
    assert.deepEqual(resumeDesParts(plan(['x', '.', 'x', '.', 'x', '.', '.'], 10), 6), { chiffre: '3,3 + 3,3 + 3,4 mm', detail: 'de 33 min à 34 min' });
    assert.deepEqual(resumeDesParts(plan(['x', '.', '.', '.', '.', '.', '.'], 10), 6), { chiffre: '10 mm', detail: '1 h 40 en une fois' });
    assert.deepEqual(resumeDesParts(plan([8, '.', 'x', '.', 'x', '.', '.'], 20), 6), { chiffre: '8 + 6 + 6 mm', detail: 'de 1 h 00 à 1 h 20 · part modifiée à la main' });
  });

  it('sans jour : la durée du total, « si un seul jour » ; sans total ou sans mm/h : « — »', () => {
    assert.deepEqual(resumeDesParts(plan(VIDE, 20), 6), { chiffre: '3 h 20', detail: 'si un seul jour' });
    assert.deepEqual(resumeDesParts(plan(['x', 'x', '.', '.', '.', '.', '.'], null), 6), { chiffre: '— mm', detail: 'total de la semaine à noter' });
    assert.deepEqual(resumeDesParts(plan(['x', 'x', '.', '.', '.', '.', '.'], 12), null), { chiffre: '2 × 6 mm', detail: '— chaque fois' });
  });

  it('de nuit : l’aspersion des blocs B et BF ; de jour : les tunnels et le goutte-à-goutte (§ 4.2 bis)', () => {
    assert.ok(estDeNuit(zone('B1n'), 'aspersion'));
    assert.ok(estDeNuit(zone('BF3'), 'aspersion'));
    assert.ok(!estDeNuit(zone('T2'), 'aspersion'));
    assert.ok(!estDeNuit(zone('B1n'), 'goutte-a-goutte'));
  });

  it('les lignes d’un jour : l’aspersion puis le goutte-à-goutte, dans l’ordre des zones ; les zones sans jour', () => {
    const planning: PlanningDeLaSemaine = {
      aspersion: new Map([
        ['T1', plan(['x', '.', '.', '.', '.', '.', '.'], 8)],
        ['B2s', plan(['x', '.', 'x', '.', '.', '.', '.'], 12)],
        ['BF1', plan(VIDE, 10)],
      ]),
      'goutte-a-goutte': new Map([['B1n', plan(['x', '.', '.', '.', '.', '.', '.'], 4)]]),
    };
    assert.deepEqual(
      lignesDuJour(planning, 0).map((l) => `${l.zone.id} ${l.facon} ${l.mm}`),
      ['B2s aspersion 6', 'T1 aspersion 8', 'B1n goutte-a-goutte 4'],
    );
    assert.deepEqual(lignesDuJour(planning, 1), []);
    assert.deepEqual(zonesSansJour(planning), [{ zone: zone('BF1'), facon: 'aspersion' }]);
    assert.ok(aDesJours(planning));
    assert.ok(!aDesJours({ aspersion: new Map([['BF1', plan(VIDE, 10)]]), 'goutte-a-goutte': new Map() }));
  });

  it('« semaine du 30 novembre » ; les sept jours du lundi au dimanche', () => {
    assert.equal(ecrireLaSemaine(LUNDI), 'semaine du 30 novembre');
    assert.deepEqual(joursDeLaSemaine(LUNDI), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  });
});

describe('le planning gardé dans l’appareil', () => {
  it('écrit, relit par semaine et par liste, et une zone décochée est effacée', async () => {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ICI });
    await ecrirePlan(magasin, LUNDI, 'aspersion', 'B1n', plan(['x', '.', 'x', '.', '.', '.', '.'], 12));
    await ecrirePlan(magasin, LUNDI, 'goutte-a-goutte', 'B1n', plan(VIDE, 4));
    await ecrirePlan(magasin, '2026-12-07', 'aspersion', 'B1s', plan(['x', '.', '.', '.', '.', '.', '.'], 6));
    const semaine = planningGarde(magasin, LUNDI);
    assert.deepEqual([...semaine.aspersion.keys()], ['B1n']);
    assert.deepEqual(semaine.aspersion.get('B1n'), plan(['x', '.', 'x', '.', '.', '.', '.'], 12));
    assert.deepEqual([...semaine['goutte-a-goutte'].keys()], ['B1n']);
    assert.deepEqual([...planningGarde(magasin, '2026-12-07').aspersion.keys()], ['B1s']);
    assert.equal(magasin.envoisEnAttente().length, 3, 'chaque zone part au serveur comme toute saisie');

    await ecrirePlan(magasin, LUNDI, 'aspersion', 'B1n', null);
    assert.equal(planningGarde(magasin, LUNDI).aspersion.size, 0);
    assert.equal(magasin.ligne(COLLECTION_PLANNING, ID)?.efface, true);
  });
});
