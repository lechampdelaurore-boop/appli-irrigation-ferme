/**
 * Les cases « fait » du planning (cahier des charges, § 4.4 et § 4.2 point 1 ;
 * D-025) : la case et sa validation, les lignes d'un jour, ce que devient une
 * ligne après un minuteur (fait, en partie, en cours) ou une coche à la main,
 * le compteur de la semaine et les zones d'hier, les arrosages hors
 * planning, la dose proposée par le planning, la ligne d'un autre jour et la
 * zone suivante du jour ; puis la garde dans l'appareil.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { arrosagesGardes, demarrerArrosages } from '../src/donnees/arrosages.ts';
import { arrosagesDeLaLigne, cocher, cocherUnAutreJour, decocher } from '../src/donnees/cases.ts';
import { lireLigne } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { ecrirePlan } from '../src/donnees/planning.ts';
import { lignesDeLaSemaine } from '../src/donnees/semaines.ts';
import { COLLECTION_ARROSAGES, type Arrosage, type ArrosageRange } from '../src/metier/arrosages.ts';
import {
  arrosagesParLigne,
  cocheDeLaLigne,
  COLLECTION_COCHES,
  compteDeLaSemaine,
  doseAProposer,
  doseDuPlanning,
  estCocheValide,
  etatDeLaLigne,
  etatsDeLaSemaine,
  horsPlanning,
  idDeLaLigne,
  ligneDUnAutreJour,
  lignesDe,
  lignesEnRetard,
  lireIdDeLaLigne,
  mmADemarrer,
  zoneSuivanteDuPlanning,
  type Coche,
  type Ligne,
  type LigneEtEtat,
} from '../src/metier/cases.ts';
import type { PlanDeZone, PlanningDeLaSemaine } from '../src/metier/planning.ts';
import { cleDose, cleMmParHeure, materielDe, type Facon } from '../src/metier/reglages.ts';
import { zoneParId, type Zone } from '../src/metier/zones.ts';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const LUNDI = '2026-11-30';
const MARDI = '2026-12-01';
const MERCREDI = '2026-12-02';
const JEUDI = '2026-12-03';
const VENDREDI = '2026-12-04';
/** Le mercredi 2 décembre 2026 à 14 h 02, heure de la ferme (13 h 02 UTC). */
const MAINTENANT = Date.UTC(2026, 11, 2, 13, 2);
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';

function zone(id: string): Zone {
  const trouvee = zoneParId(id);
  assert.ok(trouvee, `zone ${id}`);
  return trouvee;
}

/** Un plan d'après ses jours, écrits « L M M J V S D » : `x` coché, `.` non coché. */
function plan(jours: string, mm: number | null): PlanDeZone {
  return { jours: [...jours].map((j) => j === 'x'), mm };
}

/** Un planning : pour chaque liste, des zones et leur plan. */
function planning(aspersion: Record<string, PlanDeZone>, goutte: Record<string, PlanDeZone> = {}): PlanningDeLaSemaine {
  return { aspersion: new Map(Object.entries(aspersion)), 'goutte-a-goutte': new Map(Object.entries(goutte)) };
}

/** Une ligne du planning, telle que lignesDe la rend. */
function ligne(jour: string, idZone: string, prevu: number | null, facon: Facon = 'aspersion'): Ligne {
  return { id: idDeLaLigne(jour, facon, idZone), jour, facon, zone: zone(idZone), prevu };
}

/** 6 mm à 6 mm/h sur T1 : une heure, partie à 14 h 02 le mercredi. */
function arrosage(modifs: Partial<Arrosage> = {}): Arrosage {
  return { zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 6, debut: MAINTENANT, arreteLe: null, alarme: 'sans-passerelle', ...modifs };
}

function range(id: string, modifs: Partial<Arrosage> = {}): ArrosageRange {
  return { id, arrosage: arrosage(modifs), appareil: ICI };
}

const APRES_LA_FIN = MAINTENANT + 2 * HEURE;
/** « Deux lignes dans ce bloc » éteint partout (le réglage de départ). */
const SANS_DEUX_LIGNES = () => false;

describe('la case d’une ligne et sa validation', () => {
  it('une ligne se nomme par son jour, sa façon et sa zone', () => {
    assert.equal(idDeLaLigne(MERCREDI, 'aspersion', 'B1n'), '2026-12-02.aspersion.B1n');
    assert.deepEqual(lireIdDeLaLigne('2026-12-02.goutte-a-goutte.T2'), { jour: MERCREDI, facon: 'goutte-a-goutte', zone: zone('T2') });
    for (const id of ['2026-12-02.aspersion', '2026-12-32.aspersion.B1n', '2026-12-02.arrosoir.B1n', '2026-12-02.aspersion.Z9', '2026-12-02.aspersion.B1n.x']) {
      assert.equal(lireIdDeLaLigne(id), null, id);
    }
  });

  it('accepte une case cochée à la main, avec ses mm ou sans, et la case d’un arrosage fait un autre jour de la semaine', () => {
    const id = idDeLaLigne(MERCREDI, 'aspersion', 'B1n');
    for (const coche of [
      { etat: 'fait', mm: 6 },
      { etat: 'fait', mm: 0 },
      { etat: 'fait', mm: null },
      { etat: 'fait-un-autre-jour', le: MARDI },
      { etat: 'fait-un-autre-jour', le: '2026-12-06' },
    ]) {
      assert.ok(estCocheValide(id, coche), JSON.stringify(coche));
    }
  });

  it('refuse une case mal formée, des mm hors des bornes, ou un autre jour hors de la semaine', () => {
    const id = idDeLaLigne(MERCREDI, 'aspersion', 'B1n');
    for (const coche of [
      null,
      'fait',
      { etat: 'fait' },
      { etat: 'fait', mm: 6.55 },
      { etat: 'fait', mm: -1 },
      { etat: 'fait', mm: 500.1 },
      { etat: 'fait', mm: 6, note: 'x' },
      { etat: 'pas-fait', mm: 6 },
      { etat: 'fait-un-autre-jour', le: MERCREDI },
      { etat: 'fait-un-autre-jour', le: '2026-11-29' },
      { etat: 'fait-un-autre-jour', le: '2026-12-07' },
      { etat: 'fait-un-autre-jour', le: 'mardi' },
      { etat: 'fait-un-autre-jour', le: MARDI, mm: 6 },
    ]) {
      assert.equal(estCocheValide(id, coche), false, JSON.stringify(coche));
    }
    assert.equal(estCocheValide('2026-12-02.aspersion.Z9', { etat: 'fait', mm: 6 }), false);
  });

  it('la même validation garde les lignes de l’appareil et du serveur', () => {
    const l = { collection: COLLECTION_COCHES, id: idDeLaLigne(MERCREDI, 'aspersion', 'B1n'), valeur: { etat: 'fait', mm: 6 }, efface: false, modifieLe: MAINTENANT, appareil: ICI, appareilNom: 'téléphone' };
    assert.deepEqual(lireLigne(l, MAINTENANT), l);
    assert.equal(lireLigne({ ...l, valeur: { etat: 'fait', mm: 6.55 } }, MAINTENANT), null);
  });
});

describe('les lignes d’un jour, et où elles en sont', () => {
  const semaine = planning({ B1n: plan('x.x.x..', 18), T1: plan('..x....', 6) }, { T2: plan('..xx...', 10) });

  it('un jour porte une ligne par zone et par façon, avec sa part : l’aspersion, puis le goutte-à-goutte', () => {
    assert.deepEqual(lignesDe(semaine, LUNDI, MERCREDI), [ligne(MERCREDI, 'B1n', 6), ligne(MERCREDI, 'T1', 6), ligne(MERCREDI, 'T2', 5, 'goutte-a-goutte')]);
    assert.deepEqual(lignesDe(semaine, LUNDI, MARDI), []);
    assert.deepEqual(lignesDe(semaine, LUNDI, '2026-12-09'), [], 'un jour d’une autre semaine');
  });

  it('les arrosages vont à la ligne de leur jour de départ, ou du jour noté (zones d’hier, D-025)', () => {
    const parLigne = arrosagesParLigne([range('b', { debut: MAINTENANT + MINUTE }), range('a'), range('hier', { jour: MARDI }), range('goutte', { facon: 'goutte-a-goutte' })]);
    assert.deepEqual(
      parLigne.get(idDeLaLigne(MERCREDI, 'aspersion', 'T1'))?.map((r) => r.id),
      ['a', 'b'],
    );
    assert.deepEqual(
      parLigne.get(idDeLaLigne(MARDI, 'aspersion', 'T1'))?.map((r) => r.id),
      ['hier'],
    );
    assert.deepEqual(
      parLigne.get(idDeLaLigne(MERCREDI, 'goutte-a-goutte', 'T1'))?.map((r) => r.id),
      ['goutte'],
    );
  });

  it('à faire, puis en cours, puis faite au minuteur s’il est allé au bout : la ligne se coche seule (§ 4.4)', () => {
    const l = ligne(MERCREDI, 'T1', 6);
    assert.deepEqual(etatDeLaLigne(l, [], undefined, MAINTENANT), { quoi: 'a-faire' });
    const r = range('a');
    assert.deepEqual(etatDeLaLigne(l, [r], undefined, MAINTENANT + MINUTE), { quoi: 'en-cours', arrosage: r });
    assert.deepEqual(etatDeLaLigne(l, [r], undefined, APRES_LA_FIN), { quoi: 'fait', comment: 'minuteur', arroseMm: 6, le: null });
  });

  it('arrêtée plus tôt, la ligne est « en partie » avec ce qui reste ; cochée, elle garde les mm du minuteur et se complète jusqu’au prévu', () => {
    const l = ligne(MERCREDI, 'T1', 6);
    const arrete = range('a', { arreteLe: MAINTENANT + 30 * MINUTE });
    const enPartie = etatDeLaLigne(l, [arrete], undefined, APRES_LA_FIN);
    assert.deepEqual(enPartie, { quoi: 'en-partie', arroseMm: 3, resteMm: 3 });
    const coche = cocheDeLaLigne(l, enPartie);
    assert.deepEqual(coche, { etat: 'fait', mm: 3 });
    assert.deepEqual(etatDeLaLigne(l, [arrete], coche, APRES_LA_FIN), { quoi: 'fait', comment: 'minuteur-et-main', arroseMm: 6, le: null });
    assert.equal(mmADemarrer({ ligne: l, etat: enPartie }), 3, '« Démarrer le reste », pas toute la dose');
  });

  it('« Démarrer le reste » allé au bout : la ligne est faite, avec les mm des deux minuteurs', () => {
    const l = ligne(MERCREDI, 'T1', 6);
    const reste = range('b', { mm: 3, debut: MAINTENANT + HEURE });
    const etat = etatDeLaLigne(l, [range('a', { arreteLe: MAINTENANT + 30 * MINUTE }), reste], undefined, MAINTENANT + 3 * HEURE);
    assert.deepEqual(etat, { quoi: 'fait', comment: 'minuteur', arroseMm: 6, le: null });
  });

  it('cochée à la main, arrosée tel que prévu ; un autre jour, hors planning ; sans total noté, les mm restent inconnus', () => {
    const l = ligne(MERCREDI, 'B1n', 6);
    const coche = cocheDeLaLigne(l, { quoi: 'a-faire' });
    assert.deepEqual(coche, { etat: 'fait', mm: 6 });
    assert.deepEqual(etatDeLaLigne(l, [], coche, MAINTENANT), { quoi: 'fait', comment: 'main', arroseMm: 6, le: null });
    assert.deepEqual(etatDeLaLigne(l, [], { etat: 'fait-un-autre-jour', le: MARDI }, MAINTENANT), { quoi: 'fait', comment: 'un-autre-jour', arroseMm: null, le: MARDI });
    const sansTotal = ligne(MERCREDI, 'B1n', null);
    assert.deepEqual(cocheDeLaLigne(sansTotal, { quoi: 'a-faire' }), { etat: 'fait', mm: null });
    assert.deepEqual(etatDeLaLigne(sansTotal, [range('a', { zone: 'B1n', arreteLe: MAINTENANT + 30 * MINUTE })], undefined, APRES_LA_FIN), { quoi: 'en-partie', arroseMm: 3, resteMm: null });
    assert.equal(mmADemarrer({ ligne: sansTotal, etat: { quoi: 'a-faire' } }), null, 'sans part connue, rien ne démarre depuis la ligne');
  });

  it('un minuteur qui tourne passe avant la case : la ligne reste en cours', () => {
    const l = ligne(MERCREDI, 'T1', 6);
    const r = range('a');
    assert.equal(etatDeLaLigne(l, [r], { etat: 'fait', mm: 6 }, MAINTENANT + MINUTE).quoi, 'en-cours');
  });
});

describe('la semaine : compteur, zones d’hier, hors planning', () => {
  const semaine = planning({ B1n: plan('xx.....', 12), T1: plan('xxx....', 18) }, { T2: plan('.xx....', 10) });
  const parLigne = arrosagesParLigne([range('t1-mardi', { debut: MAINTENANT - 24 * HEURE, arreteLe: MAINTENANT - 23.5 * HEURE }), range('t2-mardi', { zone: 'T2', facon: 'goutte-a-goutte', debut: MAINTENANT - 24 * HEURE })]);
  const coches = new Map<string, Coche>([[idDeLaLigne(LUNDI, 'aspersion', 'T1'), { etat: 'fait', mm: 6 }]]);
  const lignes = etatsDeLaSemaine(semaine, LUNDI, parLigne, coches, MAINTENANT);

  it('« 2 faites sur 7 » : les lignes faites, sur toutes les lignes de la semaine', () => {
    assert.equal(lignes.length, 7);
    assert.deepEqual(compteDeLaSemaine(lignes), { faites: 2, total: 7 });
  });

  it('les zones d’hier qui restent à faire : de jour, pas faites, en partie comprises ; l’aspersion de nuit a sa propre question', () => {
    assert.deepEqual(
      lignesEnRetard(lignes, MERCREDI).map((l) => [l.ligne.jour, l.ligne.zone.id, l.etat.quoi]),
      [[MARDI, 'T1', 'en-partie']],
    );
    assert.deepEqual(lignesEnRetard(lignes, MARDI), [], 'le lundi, tout est fait de jour');
  });

  it('un arrosage sans ligne ce jour-là est « hors planning », sous son jour', () => {
    const tous = [
      range('t4', { zone: 'T4', facon: 'goutte-a-goutte', debut: MAINTENANT + MINUTE }),
      range('t3', { zone: 'T3' }),
      range('t1', { debut: MAINTENANT + HEURE }),
      range('t2', { zone: 'T2', facon: 'goutte-a-goutte' }),
      range('t3-mardi', { zone: 'T3', debut: MAINTENANT - 24 * HEURE }),
    ];
    const duMercredi = lignes.filter((l) => l.ligne.jour === MERCREDI).map((l) => l.ligne);
    assert.deepEqual(
      horsPlanning(MERCREDI, duMercredi, tous).map((r) => r.id),
      ['t3', 't4'],
      'T1 et le goutte-à-goutte de T2 ont leur ligne le mercredi ; le mardi n’est pas le mercredi',
    );
  });
});

describe('la dose proposée par le planning dans « Irriguer maintenant » (§ 4.2 point 1)', () => {
  const lire = (valeurs: Record<string, unknown>) => (cle: string) => valeurs[cle];
  const semaine = (coches: Map<string, Coche> = new Map(), tous: ArrosageRange[] = []): LigneEtEtat[] =>
    etatsDeLaSemaine(planning({ B1n: plan('..x.x..', 12), T1: plan('x.x.x..', 18), T3: plan('...xx..', null) }), LUNDI, arrosagesParLigne(tous), coches, MAINTENANT);

  it('prévue aujourd’hui : la part du jour ; arrêtée plus tôt : ce qui reste ; de nuit : prévu ce soir au programmateur', () => {
    const t1 = doseDuPlanning(zone('T1'), 'aspersion', semaine(), MERCREDI);
    assert.equal(t1?.mm, 6);
    assert.equal(t1?.origine, 'la part du jour');
    assert.equal(t1?.ligneDuJour?.ligne.id, idDeLaLigne(MERCREDI, 'aspersion', 'T1'));
    const arrete = doseDuPlanning(zone('T1'), 'aspersion', semaine(new Map(), [range('a', { debut: MAINTENANT - HEURE, arreteLe: MAINTENANT - 40 * MINUTE })]), MERCREDI);
    assert.deepEqual([arrete?.mm, arrete?.origine], [4, 'le reste de la part du jour']);
    const nuit = doseDuPlanning(zone('B1n'), 'aspersion', semaine(), MERCREDI);
    assert.deepEqual([nuit?.mm, nuit?.origine], [6, 'prévu ce soir au programmateur']);
  });

  it('prévue un autre jour : la part d’un jour, et la ligne de ce jour-là, la plus proche à venir d’abord', () => {
    const dose = doseDuPlanning(zone('T1'), 'aspersion', semaine(), JEUDI);
    assert.equal(dose?.mm, 6);
    assert.equal(dose?.origine, 'la part d’un jour de cette zone');
    assert.equal(dose?.autreJour?.jour, VENDREDI, 'le vendredi à venir avant le mercredi passé');
    const samedi = doseDuPlanning(zone('T1'), 'aspersion', semaine(), '2026-12-05');
    assert.equal(samedi?.autreJour?.jour, VENDREDI, 'puis les jours passés, du plus proche au plus lointain');
  });

  it('déjà faite aujourd’hui : la part d’un jour pas encore fait, la ligne du jour dite, sans autre jour proposé', () => {
    const coches = new Map<string, Coche>([[idDeLaLigne(MERCREDI, 'aspersion', 'T1'), { etat: 'fait', mm: 6 }]]);
    const dose = doseDuPlanning(zone('T1'), 'aspersion', semaine(coches), MERCREDI);
    assert.equal(dose?.mm, 6);
    assert.equal(dose?.ligneDuJour?.etat.quoi, 'fait');
    assert.equal(dose?.autreJour, null);
  });

  it('sans total de la semaine noté, rien n’est proposé, et l’écran le dit', () => {
    const dose = doseDuPlanning(zone('T3'), 'aspersion', semaine(), JEUDI);
    assert.deepEqual([dose?.mm, dose?.origine], [null, 'le total de la semaine de cette zone n’est pas encore noté']);
  });

  it('pas prévue cette semaine : la dose habituelle prend le relais', () => {
    assert.equal(doseDuPlanning(zone('T2'), 'aspersion', semaine(), MERCREDI), null);
    const habituelle = doseAProposer(zone('T2'), 'aspersion', semaine(), MERCREDI, lire({ [cleDose(materielDe(zone('T2'), 'aspersion'))]: 8 }));
    assert.deepEqual(habituelle, { mm: 8, origine: 'dose habituelle de la semaine, à corriger si besoin', ligneDuJour: null, autreJour: null });
    assert.equal(doseAProposer(zone('T1'), 'aspersion', semaine(), MERCREDI, lire({})).origine, 'la part du jour');
  });
});

describe('à la fin d’un minuteur : la ligne d’un autre jour, la zone suivante du jour', () => {
  const plans = planning({ B1n: plan('x.x....', 12), T1: plan('..x.x..', 12), T2: plan('..x....', 4), T3: plan('..x....', 8) });
  const semaine = (tous: ArrosageRange[] = [], coches: Map<string, Coche> = new Map()) => etatsDeLaSemaine(plans, LUNDI, arrosagesParLigne(tous), coches, APRES_LA_FIN);

  it('arrosée hors planning, une zone prévue un autre jour propose de cocher ce jour-là ; pas si l’arrosage a sa ligne', () => {
    const t1 = arrosage({ debut: MAINTENANT - 24 * HEURE });
    assert.equal(ligneDUnAutreJour(t1, semaine())?.id, idDeLaLigne(MERCREDI, 'aspersion', 'T1'), 'le mardi, hors planning : le mercredi à venir');
    assert.equal(ligneDUnAutreJour(arrosage(), semaine()), null, 'le mercredi, T1 a sa ligne');
    assert.equal(ligneDUnAutreJour(arrosage({ zone: 'T4' }), semaine()), null, 'T4 n’est pas au planning');
    const faite = new Map<string, Coche>([[idDeLaLigne(MERCREDI, 'aspersion', 'T1'), { etat: 'fait', mm: 6 }]]);
    assert.equal(ligneDUnAutreJour(t1, semaine([], faite))?.id, idDeLaLigne(VENDREDI, 'aspersion', 'T1'), 'une ligne déjà faite n’est pas proposée');
  });

  it('une ligne du jour finie : la zone suivante du jour à l’aspersion de jour, avec sa dose prévue, en sautant celles qui tournent', () => {
    const fini = arrosage();
    const tous = [range('t1')];
    assert.deepEqual(zoneSuivanteDuPlanning(fini, null, semaine(tous), [], MERCREDI, SANS_DEUX_LIGNES), { zone: zone('T2'), mm: 4, deplacer: false, duJour: true, jour: MERCREDI });
    assert.deepEqual(zoneSuivanteDuPlanning(fini, null, semaine(tous), [arrosage({ zone: 'T2' })], MERCREDI, SANS_DEUX_LIGNES)?.zone, zone('T3'));
    const faites = new Map<string, Coche>([
      [idDeLaLigne(MERCREDI, 'aspersion', 'T2'), { etat: 'fait', mm: 4 }],
      [idDeLaLigne(MERCREDI, 'aspersion', 'T3'), { etat: 'fait', mm: 8 }],
    ]);
    assert.equal(zoneSuivanteDuPlanning(fini, null, semaine(tous, faites), [], MERCREDI, SANS_DEUX_LIGNES), null, 'tout est fait : rien à proposer');
    assert.equal(zoneSuivanteDuPlanning(arrosage({ facon: 'goutte-a-goutte' }), null, semaine(), [], MERCREDI, SANS_DEUX_LIGNES), null, 'au goutte-à-goutte, on branche ensemble');
  });

  it('hors planning, l’autre moitié du bloc avec la même dose (D-022) ; sinon la zone suivante du jour', () => {
    const fini = arrosage({ zone: 'B2n', mm: 5 });
    const moitie = { zone: zone('B2s'), mm: 5, deplacer: true };
    assert.deepEqual(zoneSuivanteDuPlanning(fini, moitie, semaine(), [], MERCREDI, SANS_DEUX_LIGNES), { ...moitie, duJour: false });
    assert.equal(zoneSuivanteDuPlanning(fini, null, semaine(), [], MERCREDI, SANS_DEUX_LIGNES)?.zone.id, 'T1');
    const nuit = arrosage({ zone: 'B1n' });
    assert.equal(zoneSuivanteDuPlanning(nuit, { zone: zone('B1s'), mm: 6, deplacer: true }, semaine(), [], MERCREDI, SANS_DEUX_LIGNES)?.zone.id, 'T1', 'B1 nord a sa ligne ce soir : le planning du jour décide');
  });
});

describe('les cases gardées dans l’appareil', () => {
  async function magasinAvecPlanning() {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ICI });
    await ecrirePlan(magasin, LUNDI, 'aspersion', 'T1', plan('.xx....', 12));
    await ecrirePlan(magasin, LUNDI, 'aspersion', 'B1n', plan('..x....', 6));
    await magasin.modifier('reglages', cleMmParHeure(materielDe(zone('T1'), 'aspersion')), 6);
    return magasin;
  }
  const trouver = (lignes: LigneEtEtat[], jour: string, idZone: string) => {
    const l = lignes.find((x) => x.ligne.jour === jour && x.ligne.zone.id === idZone);
    assert.ok(l, `${jour} ${idZone}`);
    return l;
  };

  it('cocher à la main, puis décocher : la case part au serveur, puis s’efface', async () => {
    const magasin = await magasinAvecPlanning();
    await cocher(magasin, trouver(lignesDeLaSemaine(magasin, LUNDI, MAINTENANT), MERCREDI, 'B1n'));
    const faite = trouver(lignesDeLaSemaine(magasin, LUNDI, MAINTENANT), MERCREDI, 'B1n');
    assert.deepEqual(faite.etat, { quoi: 'fait', comment: 'main', arroseMm: 6, le: null });
    assert.ok(magasin.envoisEnAttente().some((l) => l.collection === COLLECTION_COCHES));
    await decocher(magasin, faite.ligne, MAINTENANT);
    assert.equal(trouver(lignesDeLaSemaine(magasin, LUNDI, MAINTENANT), MERCREDI, 'B1n').etat.quoi, 'a-faire');
    assert.equal(magasin.ligne(COLLECTION_COCHES, faite.ligne.id)?.efface, true);
  });

  it('une ligne d’hier démarrée aujourd’hui garde son jour, et se coche seule à la fin (D-025)', async () => {
    const magasin = await magasinAvecPlanning();
    const hier = trouver(lignesDeLaSemaine(magasin, LUNDI, MAINTENANT), MARDI, 'T1');
    await demarrerArrosages(magasin, [{ zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 6, jour: MARDI }], 'sans-passerelle', MAINTENANT);
    const [garde] = arrosagesGardes(magasin);
    assert.equal(garde?.arrosage.jour, MARDI);
    assert.equal(trouver(lignesDeLaSemaine(magasin, LUNDI, MAINTENANT + MINUTE), MARDI, 'T1').etat.quoi, 'en-cours');
    assert.deepEqual(trouver(lignesDeLaSemaine(magasin, LUNDI, APRES_LA_FIN), MARDI, 'T1').etat, { quoi: 'fait', comment: 'minuteur', arroseMm: 6, le: null });
    assert.equal(trouver(lignesDeLaSemaine(magasin, LUNDI, APRES_LA_FIN), MERCREDI, 'T1').etat.quoi, 'a-faire', 'la ligne du jour n’a pas bougé');
    assert.deepEqual(arrosagesDeLaLigne(magasin, hier.ligne).length, 1);

    await demarrerArrosages(magasin, [{ zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 6, jour: '2026-11-29' }], 'sans-passerelle', APRES_LA_FIN);
    assert.equal(arrosagesGardes(magasin).find((r) => r.arrosage.debut === APRES_LA_FIN)?.arrosage.jour, undefined, 'un jour d’une autre semaine n’est pas noté');
  });

  it('décocher une ligne remplie par un minuteur efface ses arrosages finis, jamais un minuteur qui tourne', async () => {
    const magasin = await magasinAvecPlanning();
    let n = 0;
    const identifiant = () => `arrosage-${(n += 1)}`;
    await demarrerArrosages(magasin, [{ zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 6 }], 'sans-passerelle', MAINTENANT - 2 * HEURE, identifiant);
    await demarrerArrosages(magasin, [{ zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 6 }], 'sans-passerelle', MAINTENANT, identifiant);
    const l = trouver(lignesDeLaSemaine(magasin, LUNDI, MAINTENANT + MINUTE), MERCREDI, 'T1');
    await decocher(magasin, l.ligne, MAINTENANT + MINUTE);
    assert.equal(magasin.ligne(COLLECTION_ARROSAGES, 'arrosage-1')?.efface, true);
    assert.equal(magasin.ligne(COLLECTION_ARROSAGES, 'arrosage-2')?.efface, false, 'le minuteur en cours reste');
  });

  it('arrosée hors planning un autre jour : la ligne prévue se coche « fait mardi, hors planning »', async () => {
    const magasin = await magasinAvecPlanning();
    const mercredi = trouver(lignesDeLaSemaine(magasin, LUNDI, MAINTENANT), MERCREDI, 'B1n');
    await cocherUnAutreJour(magasin, mercredi.ligne, MARDI);
    assert.deepEqual(trouver(lignesDeLaSemaine(magasin, LUNDI, MAINTENANT), MERCREDI, 'B1n').etat, { quoi: 'fait', comment: 'un-autre-jour', arroseMm: null, le: MARDI });
    await assert.rejects(cocherUnAutreJour(magasin, mercredi.ligne, MERCREDI), /Saisie refusée/, 'le jour même n’est pas « un autre jour »');
  });
});
