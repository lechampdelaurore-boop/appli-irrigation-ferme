/**
 * Les relevés des compteurs d'eau (cahier des charges, § 4.6 ; D-018) :
 * relevés gardés et vérifiés par les mêmes règles dans l'appli, le serveur
 * et le fichier de sauvegarde ; volume, jours et moyenne ; contrôle par
 * date dans les deux sens ; compteur remplacé.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { COLLECTIONS_CONNUES, lireLigne, type Ligne } from '../src/donnees/lignes.ts';
import { ecrireSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde.ts';
import { ecrireDateComplete, ecrireHeureDe, ecrireJourDuMois, minutesDeLaFerme } from '../src/metier/calendrier.ts';
import {
  avertissementAvantSuppression,
  calculerReleves,
  COMPTEURS,
  ecrireJours,
  ecrireLeVolume,
  ecrireM3,
  estIndexValide,
  estReleveValide,
  INDEX_M3_MAX,
  lireLeReleve,
  NOTE_LONGUEUR_MAX,
  saisieDuReleve,
  titreDuReleve,
  trierReleves,
  type Releve,
  type ReleveRange,
  type Saisie,
} from '../src/metier/compteurs.ts';
import { dateHeureDeLaFerme } from '../src/metier/dates.ts';
import { nouveauRegistre } from './ferme-de-test.ts';

const MAINTENANT_MS = Date.UTC(2026, 11, 2, 7, 0);
const MAINTENANT = '2026-12-02T08:00';
const APPAREIL = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';

function releve(modifs: Partial<Releve> = {}): Releve {
  return { compteur: 'eau-potable', dateHeure: '2026-07-06T07:50', indexM3: 1219.004, remplace: false, ancienIndexM3: null, note: '', ...modifs };
}

function range(id: string, modifs: Partial<Releve> = {}): ReleveRange {
  return { id, releve: releve(modifs) };
}

function ligne(valeur: unknown, modifs: Partial<Ligne> = {}): unknown {
  return { collection: 'releves', id: '3b241101-e2bb-4255-8caf-4136c566a962', valeur, efface: false, modifieLe: MAINTENANT_MS, appareil: APPAREIL, appareilNom: 'téléphone', ...modifs };
}

function saisie(modifs: Partial<Saisie> = {}): Saisie {
  return { dateHeure: '2026-12-01T08:00', index: '1250,5', remplace: false, ancienIndex: '', note: '', ...modifs };
}

/** Lit une saisie et rend le message de refus, ou `null` si elle est acceptée. */
function refusDe(s: Saisie, autres: readonly Releve[] = [], compteur: Releve['compteur'] = 'eau-potable'): string | null {
  const lecture = lireLeReleve(compteur, s, autres, MAINTENANT);
  return lecture.ok ? null : lecture.message;
}

describe('deux compteurs, des relevés bien formés (§ 4.6)', () => {
  it('eau potable et forage, dans cet ordre', () => {
    assert.deepEqual(
      COMPTEURS.map((c) => c.nom),
      ['Eau potable', 'Forage'],
    );
  });

  it('un index : des m³ de 0 à 99 999 999,999, au litre près', () => {
    for (const bon of [0, 0.001, 1234.567, 1219.004, 8982.21, 10, INDEX_M3_MAX]) assert.ok(estIndexValide(bon), String(bon));
    for (const mauvais of [-0.001, 1234.5678, 0.0005, INDEX_M3_MAX + 0.001, Number.NaN, Number.POSITIVE_INFINITY, '12', null]) {
      assert.ok(!estIndexValide(mauvais), String(mauvais));
    }
  });

  it('accepte un relevé complet, avec ou sans compteur remplacé', () => {
    assert.ok(estReleveValide(releve()));
    assert.ok(estReleveValide(releve({ compteur: 'forage', note: 'Après la pluie', remplace: true, ancienIndexM3: 1230.5 })));
    assert.ok(estReleveValide(releve({ remplace: true, ancienIndexM3: null })));
    assert.ok(estReleveValide(releve({ dateHeure: '2000-01-01T00:00' })));
    assert.ok(estReleveValide(releve({ note: 'x'.repeat(NOTE_LONGUEUR_MAX) })));
  });

  it('refuse un relevé mal formé', () => {
    const mauvais: unknown[] = [
      releve({ compteur: 'gaz' as Releve['compteur'] }),
      releve({ dateHeure: '2026-02-30T08:00' }),
      releve({ dateHeure: '2026-07-06T24:00' }),
      releve({ dateHeure: '2026-07-06 07:50' }),
      releve({ dateHeure: '2026-07-06T07:50:00' }),
      releve({ dateHeure: '1999-12-31T23:59' }),
      releve({ dateHeure: '2101-01-01T00:00' }),
      releve({ indexM3: -1 }),
      releve({ indexM3: 12.3456 }),
      releve({ remplace: 'oui' as unknown as boolean }),
      releve({ ancienIndexM3: 1200 }),
      releve({ remplace: true, ancienIndexM3: 12.3456 }),
      releve({ note: 'x'.repeat(NOTE_LONGUEUR_MAX + 1) }),
      { ...releve(), autre: 1 },
      { compteur: 'forage', dateHeure: '2026-07-06T07:50', indexM3: 1, remplace: false, note: '' },
      null,
      [releve()],
      'relevé',
    ];
    for (const valeur of mauvais) assert.ok(!estReleveValide(valeur), JSON.stringify(valeur));
  });

  it('une ligne de relevé est lue par les mêmes règles que les réglages, des deux côtés', () => {
    assert.ok(COLLECTIONS_CONNUES.includes('releves'));
    assert.ok(lireLigne(ligne(releve()), MAINTENANT_MS));
    assert.ok(lireLigne(ligne(null, { efface: true }), MAINTENANT_MS), 'un relevé supprimé');
    assert.equal(lireLigne(ligne(releve({ indexM3: -1 })), MAINTENANT_MS), null);
    assert.equal(lireLigne(ligne(6.5), MAINTENANT_MS), null);

    const registre = nouveauRegistre(() => MAINTENANT_MS);
    const resultat = registre.envoyer([ligne(releve()), ligne(releve({ indexM3: 1.23456 }), { id: 'autre' })]);
    assert.deepEqual(resultat, { refus: [], invalides: [{ collection: 'releves', id: 'autre' }] });
    assert.deepEqual(
      registre.recevoir(0).lignes.map((l) => l.valeur),
      [releve()],
    );
  });

  it('le fichier de sauvegarde garde les relevés tels quels', () => {
    const lignes = [ligne(releve()), ligne(releve({ compteur: 'forage', indexM3: 8982.21 }), { id: 'releve-2' })] as Ligne[];
    const lecture = lireSauvegarde(ecrireSauvegarde(lignes, MAINTENANT_MS, 'téléphone'));
    assert.ok(lecture.ok);
    assert.deepEqual(
      lecture.sauvegarde.lignes.map((l) => l.valeur),
      [releve(), releve({ compteur: 'forage', indexM3: 8982.21 })],
    );
  });
});

describe('le calendrier des relevés : l’heure de la ferme', () => {
  it('lit une date-heure et refuse celles qui n’existent pas', () => {
    assert.equal(minutesDeLaFerme('1970-01-02T00:00'), 24 * 60);
    assert.equal(minutesDeLaFerme('2026-07-13T07:50')! - minutesDeLaFerme('2026-07-06T07:50')!, 7 * 24 * 60);
    // Changement d'heure du 29 mars 2026 : sur l'horloge de la ferme, une semaine fait toujours 7 jours.
    assert.equal(minutesDeLaFerme('2026-04-02T08:00')! - minutesDeLaFerme('2026-03-26T08:00')!, 7 * 24 * 60);
    for (const mauvaise of ['2026-04-31T08:00', '2026-07-06T24:00', '2026-07-06T07:60', '0099-01-01T00:00', '2026-7-6T07:50', '']) {
      assert.equal(minutesDeLaFerme(mauvaise), null, mauvaise);
    }
  });

  it('écrit les dates comme à la main, sans décalage d’heure', () => {
    assert.equal(ecrireJourDuMois('2026-07-06T07:50'), '6 juillet');
    assert.equal(ecrireJourDuMois('2026-07-01T23:59'), '1er juillet');
    assert.equal(ecrireDateComplete('2026-07-06T00:10'), 'lundi 6 juillet 2026');
    assert.equal(ecrireDateComplete('2025-06-01T08:00'), 'dimanche 1er juin 2025');
    assert.equal(ecrireHeureDe('2026-07-06T07:50'), '7 h 50');
    assert.equal(ecrireHeureDe('2026-07-06T18:05'), '18 h 05');
    assert.equal(titreDuReleve(releve()), 'Lundi 6 juillet 2026');
  });

  it('la date-heure de la ferme, quel que soit le fuseau de l’appareil', () => {
    assert.equal(dateHeureDeLaFerme(new Date(Date.UTC(2026, 11, 2, 13, 5))), '2026-12-02T14:05');
    assert.equal(dateHeureDeLaFerme(new Date(Date.UTC(2026, 6, 7, 12, 5))), '2026-07-07T14:05');
    assert.equal(dateHeureDeLaFerme(new Date(Date.UTC(2026, 11, 31, 23, 30))), '2027-01-01T00:30');
  });
});

describe('volume, jours et moyenne depuis le relevé précédent', () => {
  // Les relevés de la maquette version 17 (eau potable, juin et juillet 2026).
  const MAQUETTE = [
    range('d', { dateHeure: '2026-07-06T07:50', indexM3: 1219.004 }),
    range('a', { dateHeure: '2026-06-01T08:10', indexM3: 1190.4 }),
    range('c', { dateHeure: '2026-06-29T07:45', indexM3: 1213.872 }),
    range('b', { dateHeure: '2026-06-15T08:00', indexM3: 1204.31 }),
  ];

  it('du plus ancien au plus récent, avec le volume au litre près', () => {
    const calcules = calculerReleves(MAQUETTE);
    assert.deepEqual(
      calcules.map((c) => [c.id, c.etat, c.volumeM3]),
      [
        ['a', 'premier', null],
        ['b', 'connu', 13.91],
        ['c', 'connu', 9.562],
        ['d', 'connu', 5.132],
      ],
    );
    assert.deepEqual(
      calcules.map((c) => ecrireLeVolume(c)),
      ['Premier relevé', '13,910 m³ en 14 jours · 0,994 m³ par jour', '9,562 m³ en 14 jours · 0,684 m³ par jour', '5,132 m³ en 7 jours · 0,733 m³ par jour'],
    );
  });

  it('les jours écoulés à l’heure de la ferme, la moyenne « — » sous un jour d’écart', () => {
    const [, soir] = calculerReleves([range('a', { dateHeure: '2026-07-06T07:50', indexM3: 10 }), range('b', { dateHeure: '2026-07-06T19:50', indexM3: 10.6 })]);
    assert.ok(soir);
    assert.equal(soir.jours, 0.5);
    assert.equal(soir.moyenneM3ParJour, null);
    assert.equal(ecrireLeVolume(soir), '0,600 m³ en 0,5 jour · — par jour');

    const [, lendemain] = calculerReleves([range('a', { dateHeure: '2026-07-06T07:50', indexM3: 10 }), range('b', { dateHeure: '2026-07-09T19:50', indexM3: 12.1 })]);
    assert.ok(lendemain);
    assert.equal(lendemain.jours, 3.5);
    assert.equal(ecrireLeVolume(lendemain), '2,100 m³ en 3,5 jours · 0,600 m³ par jour');
  });

  it('écrit les jours comme on les dit', () => {
    assert.deepEqual(
      [0, 0.02, 0.04, 0.05, 0.5, 1, 1.5, 1.96, 2, 3.5, 7, 13.993, 14].map(ecrireJours),
      ['moins d’un jour', 'moins d’un jour', 'moins d’un jour', '0,1 jour', '0,5 jour', '1 jour', '1,5 jour', '2 jours', '2 jours', '3,5 jours', '7 jours', '14 jours', '14 jours'],
    );
  });

  it('deux relevés à quelques minutes : « en moins d’un jour », jamais « en 0 jour »', () => {
    const [, cinqMinutesApres] = calculerReleves([range('a', { dateHeure: '2026-07-06T07:50', indexM3: 10 }), range('b', { dateHeure: '2026-07-06T07:55', indexM3: 10.005 })]);
    assert.ok(cinqMinutesApres);
    assert.equal(cinqMinutesApres.moyenneM3ParJour, null);
    assert.equal(ecrireLeVolume(cinqMinutesApres), '0,005 m³ en moins d’un jour · — par jour');
  });

  it('compteur remplacé : l’ancien jusqu’à son dernier index, puis le nouveau depuis zéro', () => {
    const [, remplace] = calculerReleves([
      range('a', { dateHeure: '2026-07-01T08:00', indexM3: 1300 }),
      range('b', { dateHeure: '2026-07-08T08:00', indexM3: 2.5, remplace: true, ancienIndexM3: 1304.25 }),
    ]);
    assert.ok(remplace);
    assert.deepEqual([remplace.etat, remplace.volumeM3], ['connu', 6.75]);

    const [, sansAncien] = calculerReleves([
      range('a', { dateHeure: '2026-07-01T08:00', indexM3: 1300 }),
      range('b', { dateHeure: '2026-07-08T08:00', indexM3: 2.5, remplace: true }),
    ]);
    assert.ok(sansAncien);
    assert.deepEqual([sansAncien.etat, sansAncien.volumeM3, sansAncien.moyenneM3ParJour], ['ancien-index-inconnu', null, null]);
    assert.equal(ecrireLeVolume(sansAncien), 'Volume : — (dernier index de l’ancien compteur non noté)');
  });

  it('deux relevés qui se contredisent (venus de deux appareils) : volume « — », à vérifier, jamais négatif', () => {
    const [, recul, memeMinute] = calculerReleves([
      range('a', { dateHeure: '2026-07-01T08:00', indexM3: 1300 }),
      range('b', { dateHeure: '2026-07-08T08:00', indexM3: 1299 }),
      range('c', { dateHeure: '2026-07-08T08:00', indexM3: 1301 }),
    ]);
    assert.ok(recul && memeMinute);
    assert.deepEqual([recul.etat, recul.volumeM3], ['incoherent', null]);
    assert.deepEqual([memeMinute.etat, memeMinute.volumeM3], ['incoherent', null], 'de l’eau passée en zéro minute');
    assert.equal(ecrireLeVolume(recul), 'Volume : — (ce relevé contredit le relevé d’avant : vérifiez-le)');

    const [, ancienTropPetit] = calculerReleves([
      range('a', { dateHeure: '2026-07-01T08:00', indexM3: 1300 }),
      range('b', { dateHeure: '2026-07-08T08:00', indexM3: 3, remplace: true, ancienIndexM3: 1200 }),
    ]);
    assert.equal(ancienTropPetit?.etat, 'incoherent');
  });

  it('à la même minute, les relevés se rangent toujours pareil', () => {
    const memes = [range('z', { indexM3: 2 }), range('a', { indexM3: 1 })];
    assert.deepEqual(
      trierReleves(memes).map((r) => r.id),
      ['a', 'z'],
    );
  });

  it('écrit les index et les volumes au litre', () => {
    assert.equal(ecrireM3(1219.004), '1 219,004');
    assert.equal(ecrireM3(1200), '1 200,000');
    assert.equal(ecrireM3(5.132), '5,132');
    assert.equal(ecrireM3(null), '—');
  });
});

describe('nouveau relevé : lu, vérifié, refusé avec ce qu’il faut corriger', () => {
  const PRECEDENT = releve({ dateHeure: '2026-11-24T08:00', indexM3: 1240 });
  const SUIVANT = releve({ dateHeure: '2026-12-01T18:00', indexM3: 1260 });

  it('accepte un relevé juste, avec la virgule, et le garde tel que tapé', () => {
    const lecture = lireLeReleve('eau-potable', saisie({ index: ' 1 250,5 ', note: '  après la pluie ' }), [PRECEDENT], MAINTENANT);
    assert.deepEqual(lecture, { ok: true, releve: releve({ dateHeure: '2026-12-01T08:00', indexM3: 1250.5, note: 'après la pluie' }) });
    assert.equal(refusDe(saisie({ index: '1250.567' }), [PRECEDENT]), null, 'le point aussi');
    assert.equal(refusDe(saisie({ dateHeure: MAINTENANT })), null, 'à la minute même');
  });

  it('un champ « date et heure » qui donne les secondes : gardé à la minute', () => {
    const lecture = lireLeReleve('eau-potable', saisie({ dateHeure: '2026-12-01T08:00:41' }), [], MAINTENANT);
    assert.ok(lecture.ok);
    assert.equal(lecture.releve.dateHeure, '2026-12-01T08:00');
  });

  it('un index absent, illisible, négatif ou à plus de trois décimales est refusé, jamais arrondi', () => {
    assert.equal(refusDe(saisie({ index: '' })), 'Écrivez l’index lu sur le compteur, par exemple 1234,567.');
    for (const index of ['abc', '1250,5678', '-1', '1e3', '100000000']) {
      assert.equal(refusDe(saisie({ index })), 'Cet index ne se lit pas : écrivez les m³, avec trois décimales au plus (les litres), par exemple 1234,567.', index);
    }
  });

  it('une date absente, impossible, trop ancienne ou pas encore passée est refusée', () => {
    assert.equal(refusDe(saisie({ dateHeure: '' })), 'Indiquez la date et l’heure du relevé.');
    assert.equal(refusDe(saisie({ dateHeure: '2026-02-30T08:00' })), 'Indiquez la date et l’heure du relevé.');
    assert.equal(refusDe(saisie({ dateHeure: '1999-12-31T08:00' })), 'Indiquez une date à partir du 1er janvier 2000.');
    assert.equal(refusDe(saisie({ dateHeure: '2026-12-02T08:01' })), 'Cette date n’est pas encore passée. Vérifiez le jour et l’heure du relevé.');
  });

  it('contrôle par date, dans les deux sens, y compris pour un relevé ancien ajouté', () => {
    assert.equal(
      refusDe(saisie({ index: '1239,999' }), [PRECEDENT]),
      'Cet index est plus petit que celui du 24 novembre (1 240,000 m³). Vérifiez la lecture, ou cochez « Compteur remplacé ».',
    );
    assert.equal(
      refusDe(saisie({ dateHeure: '2026-11-30T08:00', index: '1260,001' }), [PRECEDENT, SUIVANT]),
      'Cet index est plus grand que celui du relevé suivant, le 1er décembre (1 260,000 m³). Vérifiez la date et l’index.',
    );
    assert.equal(refusDe(saisie({ dateHeure: '2026-11-30T08:00', index: '1260' }), [PRECEDENT, SUIVANT]), null, 'égal au suivant : rien n’a coulé');
    assert.equal(refusDe(saisie({ dateHeure: '2026-11-01T08:00', index: '1230' }), [PRECEDENT, SUIVANT]), null, 'un relevé plus ancien que tous');
    assert.equal(
      refusDe(saisie({ dateHeure: '2026-11-01T08:00', index: '1241' }), [PRECEDENT, SUIVANT]),
      'Cet index est plus grand que celui du relevé suivant, le 24 novembre (1 240,000 m³). Vérifiez la date et l’index.',
    );
  });

  it('seuls comptent les relevés du même compteur', () => {
    const forage = releve({ compteur: 'forage', dateHeure: '2026-11-24T08:00', indexM3: 8000 });
    assert.equal(refusDe(saisie({ index: '1250' }), [forage]), null);
    assert.match(refusDe(saisie({ index: '7000' }), [forage], 'forage') ?? '', /plus petit que celui du 24 novembre/);
  });

  it('deux relevés du même compteur à la même minute : refusé', () => {
    assert.equal(
      refusDe(saisie({ dateHeure: '2026-11-24T08:00', index: '1240' }), [PRECEDENT]),
      'Un relevé de ce compteur est déjà noté le 24 novembre à 8 h 00 : modifiez-le plutôt, ou changez l’heure.',
    );
  });

  it('compteur remplacé : l’index peut repartir de zéro ; le dernier index de l’ancien est facultatif mais vérifié', () => {
    assert.equal(refusDe(saisie({ index: '3,5', remplace: true }), [PRECEDENT]), null);
    const lecture = lireLeReleve('eau-potable', saisie({ index: '3,5', remplace: true, ancienIndex: '1248,25' }), [PRECEDENT], MAINTENANT);
    assert.deepEqual(lecture, { ok: true, releve: releve({ dateHeure: '2026-12-01T08:00', indexM3: 3.5, remplace: true, ancienIndexM3: 1248.25 }) });
    assert.equal(
      refusDe(saisie({ index: '3,5', remplace: true, ancienIndex: '1200' }), [PRECEDENT]),
      'Le dernier index de l’ancien compteur est plus petit que celui du 24 novembre (1 240,000 m³). Vérifiez la lecture.',
    );
    assert.equal(
      refusDe(saisie({ index: '3,5', remplace: true, ancienIndex: '12,3456' }), [PRECEDENT]),
      'Le dernier index de l’ancien compteur ne se lit pas : écrivez les m³, avec trois décimales au plus, par exemple 1234,567, ou laissez le champ vide.',
    );
    const decoche = lireLeReleve('eau-potable', saisie({ ancienIndex: '1248,25' }), [PRECEDENT], MAINTENANT);
    assert.ok(decoche.ok);
    assert.equal(decoche.releve.ancienIndexM3, null, 'sans la case, le dernier index de l’ancien compteur n’est pas gardé');
  });

  it('un nouveau compteur garde son ordre avec les relevés suivants', () => {
    // Le relevé suivant a été noté sur le nouveau compteur (index 4) : un index de 5 avant lui est refusé.
    const apresChangement = releve({ dateHeure: '2026-12-01T18:00', indexM3: 4 });
    assert.match(refusDe(saisie({ index: '5', remplace: true }), [PRECEDENT, apresChangement]) ?? '', /plus grand que celui du relevé suivant/);
    // Un relevé ajouté avant le changement de compteur se compare au dernier index de l'ancien.
    const changement = releve({ dateHeure: '2026-12-01T18:00', indexM3: 0.5, remplace: true, ancienIndexM3: 1255 });
    assert.equal(refusDe(saisie({ index: '1254' }), [PRECEDENT, changement]), null);
    assert.equal(
      refusDe(saisie({ index: '1256' }), [PRECEDENT, changement]),
      'Cet index est plus grand que le dernier index de l’ancien compteur, noté le 1er décembre (1 255,000 m³). Vérifiez la date et l’index.',
    );
  });

  it('une note de plus de 500 caractères est refusée', () => {
    assert.equal(refusDe(saisie({ note: 'x'.repeat(NOTE_LONGUEUR_MAX + 1) })), 'La note est trop longue : 500 caractères au plus.');
  });

  it('modifier un relevé : le formulaire repart de ce qui est gardé, et se relit à l’identique', () => {
    const garde = releve({ dateHeure: '2026-11-30T07:50', indexM3: 1234.5, remplace: true, ancienIndexM3: 1250, note: 'Changé' });
    const formulaire = saisieDuReleve(garde);
    assert.deepEqual(formulaire, { dateHeure: '2026-11-30T07:50', index: '1 234,500', remplace: true, ancienIndex: '1 250,000', note: 'Changé' });
    assert.deepEqual(lireLeReleve('eau-potable', formulaire, [], MAINTENANT), { ok: true, releve: garde });
  });
});

describe('supprimer un relevé', () => {
  const avant = range('a', { dateHeure: '2026-07-01T08:00', indexM3: 1300 });
  const changement = range('b', { dateHeure: '2026-07-08T08:00', indexM3: 2.5, remplace: true, ancienIndexM3: 1304.25 });
  const apres = range('c', { dateHeure: '2026-07-15T08:00', indexM3: 9.5 });

  it('prévient quand le relevé suivant contredirait alors le précédent', () => {
    assert.equal(
      avertissementAvantSuppression([avant, changement, apres], 'b'),
      'Sans lui, le relevé du 15 juillet (9,500 m³) contredira celui du 1er juillet (1 300,000 m³) : le volume entre les deux s’écrira « — ».',
    );
  });

  it('ne dit rien quand rien ne devient incohérent', () => {
    assert.equal(avertissementAvantSuppression([avant, changement, apres], 'a'), null, 'le premier');
    assert.equal(avertissementAvantSuppression([avant, changement, apres], 'c'), null, 'le dernier');
    const suivi = range('d', { dateHeure: '2026-07-22T08:00', indexM3: 12 });
    assert.equal(avertissementAvantSuppression([avant, changement, apres, suivi], 'c'), null, 'un relevé ordinaire');
    assert.equal(avertissementAvantSuppression([avant], 'inconnu'), null);
  });
});
