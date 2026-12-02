/**
 * Les arrosages au minuteur (cahier des charges, § 4.2 et § 4.2 ter ; D-022) :
 * la durée, la fin, le temps qui reste, les mm notés, la règle nord/sud à
 * l'aspersion, la dose proposée, les fins à montrer et à faire sonner, la
 * zone suivante ; puis leur garde dans l'appareil.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { arreterPlusTot, arrosagesGardes, demarrerArrosages, finsVues, lecteurDesReglages, marquerVues, passerSansPasserelle } from '../src/donnees/arrosages.ts';
import { lireLigne } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import {
  arrosagesEnCours,
  autreMoitie,
  avancement,
  doitSonner,
  doseProposee,
  dureeDe,
  ecrireMmDArrosage,
  ecrireReste,
  estArrosageValide,
  etatDe,
  finDe,
  finsAMontrer,
  jourDeLArrosage,
  lireDeuxLignes,
  lireLesMm,
  messageDuRefus,
  mmArroses,
  nomDeLaFacon,
  preparerDepart,
  refusDeDepart,
  resteMs,
  vusAGarder,
  zoneSuivante,
  type Arrosage,
  type ArrosageRange,
} from '../src/metier/arrosages.ts';
import { cleDeuxLignes, cleDose, cleMmParHeure, materielDe } from '../src/metier/reglages.ts';
import { zoneParId, type Zone } from '../src/metier/zones.ts';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
/** Le 2 décembre 2026 à 14 h 02, heure de la ferme (13 h 02 UTC). */
const DEBUT = Date.UTC(2026, 11, 2, 13, 2);
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const AILLEURS = '0b9e4d2c-1a3f-4e5d-8c7b-6a5f4e3d2c1b';

function zone(id: string): Zone {
  const trouvee = zoneParId(id);
  assert.ok(trouvee, `zone ${id}`);
  return trouvee;
}

/** 10 mm à 6 mm/h : 1 h 40, de 14 h 02 à 15 h 42. */
function arrosage(modifs: Partial<Arrosage> = {}): Arrosage {
  return { zone: 'B1n', facon: 'aspersion', mm: 10, mmParHeure: 6, debut: DEBUT, arreteLe: null, alarme: 'sans-passerelle', ...modifs };
}

function range(id: string, modifs: Partial<Arrosage> = {}, appareil = ICI): ArrosageRange {
  return { id, arrosage: arrosage(modifs), appareil };
}

/** Des réglages gardés, lus comme dans l'appli. */
function reglages(valeurs: Record<string, unknown>): (cle: string) => unknown {
  return (cle) => valeurs[cle];
}

const MM_H_BLOCS = cleMmParHeure(materielDe(zone('B1n'), 'aspersion'));
const MM_H_GOUTTE = cleMmParHeure(materielDe(zone('B1n'), 'goutte-a-goutte'));

describe('durée, fin et validation d’un arrosage', () => {
  it('la durée est mm ÷ mm/h en minutes entières, une minute au moins ; la fin s’en déduit', () => {
    assert.equal(dureeDe({ mm: 10, mmParHeure: 6 }), 100);
    assert.equal(dureeDe({ mm: 0.1, mmParHeure: 200 }), 1);
    assert.equal(finDe(arrosage()), DEBUT + 100 * MINUTE);
  });

  it('accepte un arrosage bien formé, arrêté ou non', () => {
    assert.ok(estArrosageValide(arrosage()));
    assert.ok(estArrosageValide(arrosage({ facon: 'goutte-a-goutte', alarme: 'passerelle', mm: 6.5 })));
    assert.ok(estArrosageValide(arrosage({ arreteLe: DEBUT })));
    assert.ok(estArrosageValide(arrosage({ arreteLe: finDe(arrosage()) - 1 })));
    assert.ok(estArrosageValide(arrosage({ mm: 500, mmParHeure: 200 })));
    assert.ok(estArrosageValide(arrosage({ mm: 24, mmParHeure: 1 })), '24 heures tout juste');
  });

  it('refuse une forme, une zone, une façon ou une alarme inconnues', () => {
    for (const x of [null, 3, 'arrosage', [arrosage()]]) assert.equal(estArrosageValide(x), false);
    assert.equal(estArrosageValide({ ...arrosage(), note: 'x' }), false);
    const sansAlarme = Object.fromEntries(Object.entries(arrosage()).filter(([cle]) => cle !== 'alarme'));
    assert.equal(estArrosageValide(sansAlarme), false);
    assert.equal(estArrosageValide(arrosage({ zone: 'Z9' })), false);
    assert.equal(estArrosageValide({ ...arrosage(), facon: 'arrosoir' }), false);
    assert.equal(estArrosageValide({ ...arrosage(), alarme: 'cloche' }), false);
  });

  it('refuse des mm, un mm/h, une durée ou des heures hors des bornes', () => {
    for (const mm of [0, -1, 6.55, 500.1, Number.NaN]) assert.equal(estArrosageValide(arrosage({ mm })), false, `mm ${mm}`);
    for (const mmParHeure of [0, -6, 201, Number.POSITIVE_INFINITY]) assert.equal(estArrosageValide(arrosage({ mmParHeure })), false, `mm/h ${mmParHeure}`);
    assert.equal(estArrosageValide(arrosage({ mm: 24.1, mmParHeure: 1 })), false, 'plus de 24 heures');
    for (const debut of [0, -5, DEBUT + 0.5]) assert.equal(estArrosageValide(arrosage({ debut })), false, `début ${debut}`);
    for (const arreteLe of [DEBUT - 1, finDe(arrosage()), DEBUT + 0.5]) assert.equal(estArrosageValide(arrosage({ arreteLe })), false, `arrêt ${arreteLe}`);
    assert.equal(estArrosageValide({ ...arrosage(), arreteLe: '15 h' }), false);
  });

  it('accepte le jour du planning d’une ligne d’un jour passé de la même semaine, rien d’autre (D-025)', () => {
    // Départ le mercredi 2 décembre ; la semaine va du lundi 30 novembre au dimanche 6 décembre.
    for (const jour of ['2026-11-30', '2026-12-01']) assert.ok(estArrosageValide(arrosage({ jour })), jour);
    for (const jour of ['2026-12-02', '2026-12-03', '2026-11-29', '2026-11-31', '30/11', 20261130]) {
      assert.equal(estArrosageValide({ ...arrosage(), jour }), false, `jour ${jour}`);
    }
  });

  it('la même validation garde les lignes de l’appareil et du serveur', () => {
    const ligne = { collection: 'arrosages', id: 'b5f0c1d2-3e4f-4a5b-8c9d-0e1f2a3b4c5d', valeur: arrosage(), efface: false, modifieLe: DEBUT, appareil: ICI, appareilNom: 'téléphone' };
    assert.deepEqual(lireLigne(ligne, DEBUT), ligne);
    assert.equal(lireLigne({ ...ligne, valeur: arrosage({ zone: 'Z9' }) }, DEBUT), null);
  });
});

describe('en cours, fini ou arrêté plus tôt (§ 4.2 points 4 et 5)', () => {
  it('en cours jusqu’à la fin, puis fini avec les mm demandés', () => {
    assert.equal(etatDe(arrosage(), DEBUT), 'en-cours');
    assert.equal(mmArroses(arrosage(), DEBUT + 99 * MINUTE), null);
    assert.equal(etatDe(arrosage(), finDe(arrosage())), 'fini');
    assert.equal(mmArroses(arrosage(), finDe(arrosage())), 10);
  });

  it('arrêté plus tôt : les mm du temps écoulé, arrondis au dixième', () => {
    assert.equal(etatDe(arrosage({ arreteLe: DEBUT + 34 * MINUTE }), DEBUT + HEURE), 'arrete');
    assert.equal(mmArroses(arrosage({ arreteLe: DEBUT + 34 * MINUTE }), DEBUT + HEURE), 3.4);
    assert.equal(mmArroses(arrosage({ arreteLe: DEBUT + 2000 * 1000 }), DEBUT + HEURE), 3.3, '3,33 mm');
    assert.equal(mmArroses(arrosage({ arreteLe: DEBUT }), DEBUT), 0);
  });

  it('le temps qui reste et l’avancement se calculent d’après l’heure de départ', () => {
    assert.equal(resteMs(arrosage(), DEBUT), 100 * MINUTE);
    assert.equal(resteMs(arrosage(), finDe(arrosage()) + MINUTE), 0);
    assert.equal(resteMs(arrosage({ arreteLe: DEBUT + MINUTE }), DEBUT + 2 * MINUTE), 0);
    assert.equal(avancement(arrosage(), DEBUT + 50 * MINUTE), 0.5);
    assert.equal(avancement(arrosage(), DEBUT - MINUTE), 0);
    assert.equal(avancement(arrosage(), DEBUT + 3 * HEURE), 1);
  });

  it('écrit le temps qui reste à la seconde, arrondi au-dessus', () => {
    assert.equal(ecrireReste(0), '0:00');
    assert.equal(ecrireReste(-5000), '0:00');
    assert.equal(ecrireReste(1), '0:01');
    assert.equal(ecrireReste(59_001), '1:00');
    assert.equal(ecrireReste(754_000), '12:34');
    assert.equal(ecrireReste(HEURE), '1:00:00');
    assert.equal(ecrireReste(100 * MINUTE), '1:40:00');
  });

  it('écrit les mm sans zéro inutile, et la façon d’arroser', () => {
    assert.equal(ecrireMmDArrosage(6.5), '6,5');
    assert.equal(ecrireMmDArrosage(10), '10');
    assert.equal(nomDeLaFacon('aspersion'), 'Aspersion');
    assert.equal(nomDeLaFacon('goutte-a-goutte'), 'Goutte-à-goutte');
  });
});

describe('nord et sud d’un bloc : jamais ensemble à l’aspersion (§ 4.2 point 3, D-008)', () => {
  const sansDeuxLignes = lireDeuxLignes(reglages({}));
  const deuxLignesB1 = lireDeuxLignes(reglages({ [cleDeuxLignes('B1')]: true }));

  it('l’autre moitié d’un bloc B ; aucune pour un bloc fleurs ou un tunnel', () => {
    assert.equal(autreMoitie(zone('B1n'))?.id, 'B1s');
    assert.equal(autreMoitie(zone('B12s'))?.id, 'B12n');
    assert.equal(autreMoitie(zone('BF1')), null);
    assert.equal(autreMoitie(zone('T3')), null);
  });

  it('une zone qui tourne déjà ne redémarre pas, quelle que soit la façon', () => {
    const refus = refusDeDepart(zone('B1n'), 'goutte-a-goutte', [arrosage()], sansDeuxLignes);
    assert.deepEqual(refus, { raison: 'tourne-deja', zone: zone('B1n') });
    assert.equal(refus && messageDuRefus(refus), 'B1 nord tourne déjà.');
  });

  it('à l’aspersion, l’autre moitié qui tourne à l’aspersion bloque, sauf « Deux lignes dans ce bloc »', () => {
    const enCours = [arrosage({ zone: 'B1s' })];
    const refus = refusDeDepart(zone('B1n'), 'aspersion', enCours, sansDeuxLignes);
    assert.deepEqual(refus, { raison: 'autre-moitie', zone: zone('B1s') });
    assert.match(refus ? messageDuRefus(refus) : '', /^B1 sud tourne encore à l’aspersion\. .*jamais les deux ensemble.*cochez B1 dans « Deux lignes dans un bloc », dans les réglages\.$/);
    assert.equal(refusDeDepart(zone('B1n'), 'aspersion', enCours, deuxLignesB1), null);
  });

  it('le goutte-à-goutte n’est pas concerné, ni un autre bloc', () => {
    assert.equal(refusDeDepart(zone('B1n'), 'goutte-a-goutte', [arrosage({ zone: 'B1s' })], sansDeuxLignes), null);
    assert.equal(refusDeDepart(zone('B1n'), 'aspersion', [arrosage({ zone: 'B1s', facon: 'goutte-a-goutte' })], sansDeuxLignes), null);
    assert.equal(refusDeDepart(zone('B1n'), 'aspersion', [arrosage({ zone: 'B2s' }), arrosage({ zone: 'T1' })], sansDeuxLignes), null);
  });

  it('un tunnel ou un bloc fleurs démarre à l’aspersion : sans autre moitié, « Deux lignes » ne le concerne pas', () => {
    // Ces blocs n'ont pas de réglage « Deux lignes » : le lire était une erreur, qui empêchait tout départ.
    for (const id of ['T1', 'T4', 'BF1']) {
      assert.equal(refusDeDepart(zone(id), 'aspersion', [arrosage({ zone: 'B1s' })], sansDeuxLignes), null, id);
      assert.deepEqual(refusDeDepart(zone(id), 'aspersion', [arrosage({ zone: id })], sansDeuxLignes), { raison: 'tourne-deja', zone: zone(id) }, id);
    }
    const depart = preparerDepart(zone('T2'), 'aspersion', '6', reglages({ [cleMmParHeure(materielDe(zone('T2'), 'aspersion'))]: 6 }), []);
    assert.equal(depart.ok, true);
  });
});

describe('« Irriguer maintenant » : dose proposée, mm tapés, départ (§ 4.2 points 1 et 2)', () => {
  it('propose la dose habituelle du matériel et dit d’où elle vient', () => {
    const lire = reglages({ [cleDose(materielDe(zone('B1n'), 'aspersion'))]: 20, [cleDose(materielDe(zone('T2'), 'aspersion'))]: 12 });
    assert.deepEqual(doseProposee(zone('B1n'), 'aspersion', lire), { mm: 20, origine: 'dose habituelle de la semaine, à corriger si besoin' });
    assert.equal(doseProposee(zone('T2'), 'aspersion', lire).mm, 12, 'le tunnel a son propre matériel');
    assert.deepEqual(doseProposee(zone('B1n'), 'goutte-a-goutte', lire), { mm: null, origine: 'aucune dose habituelle notée dans les réglages' });
  });

  it('lit les mm tapés, virgule acceptée, sans rien arrondir en douce', () => {
    assert.deepEqual(lireLesMm('6,5'), { ok: true, mm: 6.5 });
    assert.deepEqual(lireLesMm(' 8 '), { ok: true, mm: 8 });
    assert.deepEqual(lireLesMm(''), { ok: false, message: 'Écrivez les mm de cet arrosage, par exemple 8.' });
    for (const texte of ['abc', '0', '-2']) assert.match((lireLesMm(texte) as { message: string }).message, /^Ces mm ne se lisent pas/);
    assert.deepEqual(lireLesMm('501'), { ok: false, message: 'Plus de 500 mm en un arrosage ? Vérifiez le chiffre.' });
    assert.deepEqual(lireLesMm('6,55'), { ok: false, message: 'Écrivez les mm avec une décimale au plus, par exemple 6,5.' });
  });

  it('prépare un départ : durée d’après le mm/h du matériel de la zone', () => {
    const lire = reglages({ [MM_H_BLOCS]: 6, [MM_H_GOUTTE]: 2 });
    assert.deepEqual(preparerDepart(zone('B1n'), 'aspersion', '10', lire, []), { ok: true, zone: zone('B1n'), facon: 'aspersion', mm: 10, mmParHeure: 6, dureeMinutes: 100 });
    assert.equal((preparerDepart(zone('B1n'), 'goutte-a-goutte', '3', lire, []) as { dureeMinutes: number }).dureeMinutes, 90);
  });

  it('dit ce qui empêche un départ, dans l’ordre : la zone, le mm/h, les mm, la durée', () => {
    const lire = reglages({ [MM_H_BLOCS]: 6 });
    const occupee = preparerDepart(zone('B1n'), 'aspersion', 'abc', reglages({}), [arrosage({ zone: 'B1s' })]);
    assert.equal(occupee.ok ? null : occupee.manque, 'zone');
    const sansMmH = preparerDepart(zone('B1n'), 'aspersion', '10', reglages({}), []);
    assert.deepEqual(sansMmH.ok ? null : [sansMmH.manque, sansMmH.message], [
      'mm-par-heure',
      'Le mm/h n’est pas encore noté pour « Aspersion des blocs B et BF » : sans lui, la durée ne se calcule pas. Notez-le dans les réglages.',
    ]);
    const malTape = preparerDepart(zone('B1n'), 'aspersion', '6,55', lire, []);
    assert.equal(malTape.ok ? null : malTape.manque, 'mm');
    const tropLong = preparerDepart(zone('B1n'), 'aspersion', '150', lire, []);
    assert.deepEqual(tropLong.ok ? null : [tropLong.manque, tropLong.message], ['duree', 'Plus de 24 heures d’arrosage : vérifiez les mm de cet arrosage et le mm/h dans les réglages.']);
  });
});

describe('les minuteurs en cours, ceux du jour, les fins à montrer et à faire sonner', () => {
  const tous = [
    range('a', { zone: 'T1', mm: 5, mmParHeure: 10 }),
    range('b', { zone: 'B1n' }),
    range('c', { zone: 'B2n', arreteLe: DEBUT + MINUTE }),
    range('d', { zone: 'B3n', debut: DEBUT - 2 * HEURE }),
  ];

  it('les minuteurs en cours, la première fin d’abord', () => {
    assert.deepEqual(
      arrosagesEnCours(tous, DEBUT + MINUTE).map((r) => r.id),
      ['a', 'b'],
    );
  });

  it('le jour d’un arrosage : celui de son départ, à la ferme, ou le jour du planning noté (D-025)', () => {
    const minuit = Date.UTC(2026, 11, 1, 23, 30);
    assert.equal(jourDeLArrosage(arrosage({ debut: minuit })), '2026-12-02', '0 h 30 à la ferme compte le 2 décembre');
    assert.equal(jourDeLArrosage(arrosage({ debut: minuit - 2 * HEURE })), '2026-12-01');
    assert.equal(jourDeLArrosage(arrosage({ debut: minuit, jour: '2026-11-30' })), '2026-11-30', 'une ligne d’un jour passé, démarrée depuis « zones d’hier »');
  });

  it('montre les fins de cet appareil, allées au bout depuis moins de 12 heures, pas encore vues', () => {
    const fin = finDe(arrosage());
    const fins = [
      range('vue'),
      range('a-montrer'),
      range('plus-tot', { debut: DEBUT - MINUTE }),
      range('ailleurs', {}, AILLEURS),
      range('arrete', { arreteLe: DEBUT + MINUTE }),
      range('en-cours', { debut: DEBUT + HEURE }),
      range('ancienne', { debut: DEBUT - 12 * HEURE }),
    ];
    assert.deepEqual(
      finsAMontrer(fins, ICI, new Set(['vue']), fin).map((r) => r.id),
      ['plus-tot', 'a-montrer'],
    );
    assert.deepEqual(vusAGarder(fins, new Set(['vue', 'ancienne', 'inconnue']), fin), ['vue']);
  });

  it('sonne à la fin si la passerelle ne sonne pas, pas pour une fin vieille de 2 minutes ou plus', () => {
    const fin = finDe(arrosage());
    assert.equal(doitSonner(arrosage(), fin), true);
    assert.equal(doitSonner(arrosage(), fin + 2 * MINUTE - 1), true);
    assert.equal(doitSonner(arrosage(), fin + 2 * MINUTE), false);
    assert.equal(doitSonner(arrosage(), fin - 1), false, 'encore en cours');
    assert.equal(doitSonner(arrosage({ alarme: 'horloge' }), fin), false);
    assert.equal(doitSonner(arrosage({ alarme: 'passerelle' }), fin), false);
    assert.equal(doitSonner(arrosage({ arreteLe: DEBUT + MINUTE }), fin), false);
  });
});

describe('la zone suivante, en une touche (§ 4.2 point 3)', () => {
  const sansDeuxLignes = lireDeuxLignes(reglages({}));

  const fin = finDe(arrosage());

  it('après une moitié de bloc à l’aspersion : l’autre moitié, même dose, matériel à déplacer', () => {
    assert.deepEqual(zoneSuivante(arrosage({ zone: 'B4s', mm: 7.5 }), [], sansDeuxLignes, fin), { zone: zone('B4n'), mm: 7.5, deplacer: true });
    assert.deepEqual(zoneSuivante(arrosage(), [], lireDeuxLignes(reglages({ [cleDeuxLignes('B1')]: true })), fin), { zone: zone('B1s'), mm: 10, deplacer: false });
  });

  it('rien si l’autre moitié tourne, au goutte-à-goutte, ou pour un bloc fleurs ou un tunnel', () => {
    assert.equal(zoneSuivante(arrosage(), [arrosage({ zone: 'B1s', facon: 'goutte-a-goutte' })], sansDeuxLignes, fin - MINUTE), null);
    assert.equal(zoneSuivante(arrosage({ facon: 'goutte-a-goutte' }), [], sansDeuxLignes, fin), null);
    assert.equal(zoneSuivante(arrosage({ zone: 'BF2' }), [], sansDeuxLignes, fin), null);
    assert.equal(zoneSuivante(arrosage({ zone: 'T4' }), [], sansDeuxLignes, fin), null);
  });

  it('rien si l’autre moitié a déjà été arrosée à l’aspersion le même jour, même arrêtée plus tôt', () => {
    const matin = { debut: DEBUT - 5 * HEURE };
    assert.equal(zoneSuivante(arrosage(), [arrosage({ zone: 'B1s', ...matin })], sansDeuxLignes, fin), null);
    assert.equal(zoneSuivante(arrosage(), [arrosage({ zone: 'B1s', ...matin, arreteLe: matin.debut + MINUTE })], sansDeuxLignes, fin), null);
  });

  it('l’autre moitié reste proposée si elle a été arrosée la veille, ou le jour même au goutte-à-goutte', () => {
    const veille = arrosage({ zone: 'B1s', debut: DEBUT - 24 * HEURE });
    const goutte = arrosage({ zone: 'B1s', facon: 'goutte-a-goutte', mmParHeure: 2, debut: DEBUT - 6 * HEURE });
    assert.deepEqual(zoneSuivante(arrosage(), [veille, goutte], sansDeuxLignes, fin), { zone: zone('B1s'), mm: 10, deplacer: true });
  });
});

describe('les arrosages gardés dans l’appareil', () => {
  async function magasin(horloge = () => DEBUT) {
    let n = 0;
    const ouvert = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge, nouvelIdentifiant: () => ICI });
    const identifiant = () => `arrosage-${++n}`;
    return { magasin: ouvert, identifiant };
  }

  it('démarrer écrit une ligne par zone, à la même heure, en attente d’envoi', async () => {
    const { magasin: m, identifiant } = await magasin();
    const demandes = [
      { zone: 'B1n', facon: 'goutte-a-goutte' as const, mm: 8, mmParHeure: 2 },
      { zone: 'T3', facon: 'goutte-a-goutte' as const, mm: 6.5, mmParHeure: 2 },
    ];
    const ranges = await demarrerArrosages(m, demandes, 'sans-passerelle', DEBUT, identifiant);
    assert.deepEqual(
      ranges.map((r) => [r.id, r.arrosage.zone, r.arrosage.debut, r.arrosage.arreteLe, r.arrosage.alarme, r.appareil]),
      [
        ['arrosage-1', 'B1n', DEBUT, null, 'sans-passerelle', ICI],
        ['arrosage-2', 'T3', DEBUT, null, 'sans-passerelle', ICI],
      ],
    );
    assert.deepEqual(arrosagesGardes(m), ranges);
    assert.deepEqual(
      m.envoisEnAttente().map((l) => [l.collection, l.id]),
      [
        ['arrosages', 'arrosage-1'],
        ['arrosages', 'arrosage-2'],
      ],
    );
  });

  it('« Arrêter plus tôt » note l’heure de l’arrêt, une seule fois, jamais avant le départ', async () => {
    const { magasin: m, identifiant } = await magasin(() => DEBUT + HEURE);
    const [r] = await demarrerArrosages(m, [{ zone: 'B1n', facon: 'aspersion', mm: 10, mmParHeure: 6 }], 'sans-passerelle', DEBUT, identifiant);
    assert.ok(r);
    assert.equal(await arreterPlusTot(m, 'inconnu', DEBUT + MINUTE), null);
    assert.equal(await arreterPlusTot(m, r.id, finDe(r.arrosage)), null, 'déjà fini');
    const arrete = await arreterPlusTot(m, r.id, DEBUT + 34 * MINUTE);
    assert.equal(arrete?.arreteLe, DEBUT + 34 * MINUTE);
    assert.equal(arrosagesGardes(m)[0]?.arrosage.arreteLe, DEBUT + 34 * MINUTE);
    assert.equal(await arreterPlusTot(m, r.id, DEBUT + 40 * MINUTE), null, 'déjà arrêté');

    const [autre] = await demarrerArrosages(m, [{ zone: 'B2n', facon: 'aspersion', mm: 10, mmParHeure: 6 }], 'sans-passerelle', DEBUT + 2 * MINUTE, identifiant);
    assert.ok(autre);
    assert.equal((await arreterPlusTot(m, autre.id, DEBUT + MINUTE))?.arreteLe, DEBUT + 2 * MINUTE, 'une horloge en retard ne note pas un arrêt avant le départ');
  });

  it('retient les fins vues sur cet appareil, et oublie celles trop anciennes', async () => {
    const { magasin: m, identifiant } = await magasin();
    const [vieux] = await demarrerArrosages(m, [{ zone: 'B1n', facon: 'aspersion', mm: 10, mmParHeure: 6 }], 'sans-passerelle', DEBUT - 13 * HEURE, identifiant);
    const [recent] = await demarrerArrosages(m, [{ zone: 'B2n', facon: 'aspersion', mm: 10, mmParHeure: 6 }], 'sans-passerelle', DEBUT, identifiant);
    assert.ok(vieux && recent);
    assert.deepEqual([...finsVues(m)], []);
    await marquerVues(m, [vieux.id, recent.id], finDe(recent.arrosage));
    assert.deepEqual([...finsVues(m)], [recent.id]);
  });

  it('passer « sans passerelle » : seuls les minuteurs nommés, de cet appareil, encore en cours, confiés à la passerelle', async () => {
    const { magasin: m, identifiant } = await magasin();
    const asp = (zone: string) => ({ zone, facon: 'aspersion' as const, mm: 10, mmParHeure: 6 });
    const [horloge, passerelle] = await demarrerArrosages(m, [asp('B1n'), asp('B2n')], 'horloge', DEBUT, identifiant);
    const [deja] = await demarrerArrosages(m, [asp('B3n')], 'sans-passerelle', DEBUT, identifiant);
    const [fini] = await demarrerArrosages(m, [asp('B4n')], 'horloge', DEBUT - 2 * HEURE, identifiant);
    const [autreNonNomme] = await demarrerArrosages(m, [asp('B5n')], 'passerelle', DEBUT, identifiant);
    assert.ok(horloge && passerelle && deja && fini && autreNonNomme);
    await m.appliquerDuServeur(
      [{ collection: 'arrosages', id: 'venu-d-ailleurs', valeur: { ...horloge.arrosage, zone: 'T1' }, efface: false, modifieLe: DEBUT, appareil: AILLEURS, appareilNom: 'ordinateur' }],
      {},
    );

    const ids = [horloge.id, passerelle.id, deja.id, fini.id, 'venu-d-ailleurs', 'inconnu'];
    const changes = await passerSansPasserelle(m, ids, DEBUT + MINUTE);
    assert.deepEqual(
      changes.map((r) => [r.id, r.arrosage.alarme]),
      [
        [horloge.id, 'sans-passerelle'],
        [passerelle.id, 'sans-passerelle'],
      ],
    );
    const alarmes = Object.fromEntries(arrosagesGardes(m).map((r) => [r.id, r.arrosage.alarme]));
    assert.deepEqual(alarmes, {
      [horloge.id]: 'sans-passerelle',
      [passerelle.id]: 'sans-passerelle',
      [deja.id]: 'sans-passerelle',
      [fini.id]: 'horloge',
      [autreNonNomme.id]: 'passerelle',
      'venu-d-ailleurs': 'horloge',
    });
    assert.deepEqual(await passerSansPasserelle(m, ids, DEBUT + MINUTE), [], 'une seconde fois : rien à changer');
  });

  it('lit les réglages gardés pour les règles des arrosages', async () => {
    const { magasin: m } = await magasin();
    await m.modifier('reglages', MM_H_BLOCS, 6);
    assert.equal(lecteurDesReglages(m)(MM_H_BLOCS), 6);
    assert.equal(lecteurDesReglages(m)(MM_H_GOUTTE), undefined);
  });
});
