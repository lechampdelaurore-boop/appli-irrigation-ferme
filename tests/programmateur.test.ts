/**
 * Le soir au programmateur (cahier des charges, § 4.2 bis ; maquette
 * version 17 ; D-026) : « Pas fait » et « de jour » dans les cases, la
 * liste du soir (ordre des zones, lignes renvoyées, total de la nuit, nord et
 * sud la même nuit), « Cette nuit : fait ? » le lendemain matin, même le
 * lundi pour le dimanche, « Faire de jour cette fois » et « Remettre de
 * nuit », la zone suivante d'un bloc passé de jour ; puis la garde dans
 * l'appareil. Enfin le rappel du soir (D-039) : ses réglages, son heure, ce
 * qu'il dit, et la liste du soir que le serveur lit, la même que l'écran.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { faireDeJour, journeeGardee, pasFaitCetteNuit, remettreDeNuit, toutFaitCommePrevu } from '../src/donnees/cases.ts';
import { lireLigne, type Json } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { ecrirePlan } from '../src/donnees/planning.ts';
import { type Arrosage, type ArrosageRange } from '../src/metier/arrosages.ts';
import { ecrireHeureDe, ecrireHeureDuJour } from '../src/metier/calendrier.ts';
import {
  arrosagesParLigne,
  blocsNordEtSud,
  COLLECTION_COCHES,
  doseDuPlanning,
  dureeAuProgrammateur,
  estCocheValide,
  estReportee,
  etatDeLaLigne,
  etatsDeLaSemaine,
  idDeLaLigne,
  journee,
  lignesDuSoir,
  lignesEnRetard,
  quandDeLaLigne,
  resumeDuJour,
  totalDeLaNuit,
  zoneSuivanteDuPlanning,
  type Coche,
  type Ligne,
  type LigneEtEtat,
} from '../src/metier/cases.ts';
import type { PlanDeZone, PlanningDeLaSemaine } from '../src/metier/planning.ts';
import { estLHeureDuRappel, texteDuRappelDuSoir } from '../src/metier/rappel-du-soir.ts';
import { CLE_HEURE_DU_RAPPEL, CLE_RAPPEL_DU_SOIR, CLE_REPRISE_AUTO, cleMmParHeure, estReglageValide, MATERIELS, rappelDuSoir, type Facon } from '../src/metier/reglages.ts';
import { zoneParId, type Zone } from '../src/metier/zones.ts';
import { nouveauRegistre } from './ferme-de-test.ts';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const DIMANCHE_AVANT = '2026-11-29';
const LUNDI_AVANT = '2026-11-23';
const LUNDI = '2026-11-30';
const MARDI = '2026-12-01';
const MERCREDI = '2026-12-02';
const JEUDI = '2026-12-03';
/** Le mercredi 2 décembre 2026 à 8 h 02, heure de la ferme (7 h 02 UTC) : le matin. */
const MAINTENANT = Date.UTC(2026, 11, 2, 7, 2);
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const SANS_DEUX_LIGNES = () => false;

function zone(id: string): Zone {
  const trouvee = zoneParId(id);
  assert.ok(trouvee, `zone ${id}`);
  return trouvee;
}

/** Un plan d'après ses jours, écrits « L M M J V S D » : `x` coché, `.` non coché. */
function plan(jours: string, mm: number | null): PlanDeZone {
  return { jours: [...jours].map((j) => j === 'x'), mm };
}

function planning(aspersion: Record<string, PlanDeZone>, goutte: Record<string, PlanDeZone> = {}): PlanningDeLaSemaine {
  return { aspersion: new Map(Object.entries(aspersion)), 'goutte-a-goutte': new Map(Object.entries(goutte)) };
}

function ligne(jour: string, idZone: string, prevu: number | null, facon: Facon = 'aspersion'): Ligne {
  return { id: idDeLaLigne(jour, facon, idZone), jour, facon, zone: zone(idZone), prevu };
}

function arrosage(modifs: Partial<Arrosage> = {}): Arrosage {
  return { zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 6, debut: MAINTENANT, arreteLe: null, alarme: 'sans-passerelle', ...modifs };
}

function range(id: string, modifs: Partial<Arrosage> = {}): ArrosageRange {
  return { id, arrosage: arrosage(modifs), appareil: ICI };
}

const resume = (lignes: readonly LigneEtEtat[]) => lignes.map((l) => `${l.ligne.jour} ${l.ligne.zone.id}`);

describe('« Pas fait » et « de jour » : des cases d’une ligne de nuit seulement', () => {
  const nuit = idDeLaLigne(MARDI, 'aspersion', 'B1n');

  it('accepte « Pas fait » renvoyée à un soir après le sien, et « de jour » son jour ou après, sur un bloc B ou BF', () => {
    for (const [id, coche] of [
      [nuit, { etat: 'pas-fait', au: MERCREDI }],
      [nuit, { etat: 'pas-fait', au: '2026-12-08' }],
      [nuit, { etat: 'de-jour', le: MARDI }],
      [nuit, { etat: 'de-jour', le: MERCREDI }],
      [idDeLaLigne(MARDI, 'aspersion', 'BF2'), { etat: 'pas-fait', au: MERCREDI }],
    ] as const) {
      assert.ok(estCocheValide(id, coche), `${id} ${JSON.stringify(coche)}`);
    }
  });

  it('refuse un tunnel, le goutte-à-goutte, un soir qui n’est pas après, un jour d’avant, et ce qui est mal formé', () => {
    for (const [id, coche] of [
      [idDeLaLigne(MARDI, 'aspersion', 'T1'), { etat: 'pas-fait', au: MERCREDI }],
      [idDeLaLigne(MARDI, 'goutte-a-goutte', 'B1n'), { etat: 'de-jour', le: MARDI }],
      [nuit, { etat: 'pas-fait', au: MARDI }],
      [nuit, { etat: 'pas-fait', au: LUNDI }],
      [nuit, { etat: 'de-jour', le: LUNDI }],
      [nuit, { etat: 'pas-fait' }],
      [nuit, { etat: 'pas-fait', au: 'mercredi' }],
      [nuit, { etat: 'pas-fait', au: MERCREDI, mm: 6 }],
      [nuit, { etat: 'de-jour', au: MERCREDI }],
      [nuit, { etat: 'de-nuit', le: MARDI }],
    ] as const) {
      assert.equal(estCocheValide(id, coche), false, `${id} ${JSON.stringify(coche)}`);
    }
  });

  it('la même validation garde les lignes de l’appareil et du serveur', () => {
    const l = { collection: COLLECTION_COCHES, id: nuit, valeur: { etat: 'pas-fait', au: MERCREDI }, efface: false, modifieLe: MAINTENANT, appareil: ICI, appareilNom: 'téléphone' };
    assert.deepEqual(lireLigne(l, MAINTENANT), l);
    assert.equal(lireLigne({ ...l, id: idDeLaLigne(MARDI, 'aspersion', 'T1') }, MAINTENANT), null);
  });

  it('quand une ligne s’arrose : de nuit son soir, ou le soir où elle est renvoyée ; de jour cette fois ; un tunnel toujours de jour', () => {
    const b1 = ligne(MARDI, 'B1n', 6);
    assert.deepEqual(quandDeLaLigne(b1, undefined), { de: 'nuit', soir: MARDI });
    assert.deepEqual(quandDeLaLigne(b1, { etat: 'pas-fait', au: MERCREDI }), { de: 'nuit', soir: MERCREDI });
    assert.deepEqual(quandDeLaLigne(b1, { etat: 'de-jour', le: MARDI }), { de: 'jour', le: MARDI });
    assert.deepEqual(quandDeLaLigne(b1, { etat: 'fait', mm: 6 }), { de: 'nuit', soir: MARDI });
    assert.deepEqual(quandDeLaLigne(ligne(MARDI, 'T1', 6), undefined), { de: 'jour', le: MARDI });
    assert.deepEqual(quandDeLaLigne(ligne(MARDI, 'B1n', 6, 'goutte-a-goutte'), undefined), { de: 'jour', le: MARDI });
  });

  it('« Pas fait » et « de jour » ne cochent rien : la ligne reste à faire', () => {
    const b1 = ligne(MARDI, 'B1n', 6);
    assert.deepEqual(etatDeLaLigne(b1, [], { etat: 'pas-fait', au: MERCREDI }, MAINTENANT), { quoi: 'a-faire' });
    assert.deepEqual(etatDeLaLigne(b1, [], { etat: 'de-jour', le: MARDI }, MAINTENANT), { quoi: 'a-faire' });
  });
});

describe('la liste du soir, et « Cette nuit : fait ? » le lendemain matin', () => {
  // Mardi : B2 sud, B1 nord, BF1 et T1 ; mercredi : B1 nord, B1 sud et BF1 ; le goutte-à-goutte de T2 mardi.
  const plans = planning({ B2s: plan('.x.....', 6), B1n: plan('.xx....', 12), B1s: plan('..x....', 6), BF1: plan('.xx....', 14), T1: plan('.x.....', 6) }, { T2: plan('.x.....', 4) });
  const semaine = (coches: Map<string, Coche> = new Map(), tous: ArrosageRange[] = [], maintenant = MAINTENANT) =>
    etatsDeLaSemaine(plans, LUNDI, arrosagesParLigne(tous), coches, maintenant);

  it('le soir : les lignes de nuit du jour, dans l’ordre des zones (B1 nord, B1 sud, B2 …, BF), sans les tunnels ni le goutte-à-goutte', () => {
    assert.deepEqual(resume(lignesDuSoir(semaine(), MARDI)), [`${MARDI} B1n`, `${MARDI} B2s`, `${MARDI} BF1`]);
    assert.deepEqual(resume(lignesDuSoir(semaine(), MERCREDI)), [`${MERCREDI} B1n`, `${MERCREDI} B1s`, `${MERCREDI} BF1`]);
  });

  it('le lendemain matin, la liste d’hier soir demande « Fait cette nuit ? » ; une ligne faite ou cochée n’y est plus', () => {
    assert.deepEqual(resume(journee(semaine(), MERCREDI).aConfirmer), [`${MARDI} B1n`, `${MARDI} B2s`, `${MARDI} BF1`]);
    const coches = new Map<string, Coche>([[idDeLaLigne(MARDI, 'aspersion', 'B2s'), { etat: 'fait', mm: 6 }]]);
    assert.deepEqual(resume(journee(semaine(coches), MERCREDI).aConfirmer), [`${MARDI} B1n`, `${MARDI} BF1`]);
  });

  it('« Pas fait » : la ligne quitte la question du matin et revient ce soir, « reportée d’hier », avant la ligne du jour de la même zone', () => {
    const coches = new Map<string, Coche>([[idDeLaLigne(MARDI, 'aspersion', 'BF1'), { etat: 'pas-fait', au: MERCREDI }]]);
    const j = journee(semaine(coches), MERCREDI);
    assert.deepEqual(resume(j.aConfirmer), [`${MARDI} B1n`, `${MARDI} B2s`]);
    assert.deepEqual(resume(j.soir), [`${MERCREDI} B1n`, `${MERCREDI} B1s`, `${MARDI} BF1`, `${MERCREDI} BF1`]);
    assert.deepEqual(
      j.soir.map(estReportee),
      [false, false, true, false],
    );
    // Le lendemain, elle était dans la liste d'hier soir : la question revient pour elle aussi.
    assert.deepEqual(resume(journee(semaine(coches), JEUDI).aConfirmer), [`${MERCREDI} B1n`, `${MERCREDI} B1s`, `${MARDI} BF1`, `${MERCREDI} BF1`]);
    // Sans réponse, elle n'est plus demandée le surlendemain.
    assert.deepEqual(journee(semaine(coches), '2026-12-04').aConfirmer, []);
  });

  it('une ligne en partie reste dans la liste avec son reste ; une ligne dont le minuteur tourne n’y est pas', () => {
    const enPartie = range('b1', { zone: 'B1n', debut: MAINTENANT, arreteLe: MAINTENANT + 30 * MINUTE });
    const soir = lignesDuSoir(semaine(new Map(), [enPartie], MAINTENANT + HEURE), MERCREDI);
    assert.deepEqual(soir[0]?.etat, { quoi: 'en-partie', arroseMm: 3, resteMm: 3 });
    const tourne = range('b1s', { zone: 'B1s', debut: MAINTENANT });
    assert.deepEqual(resume(lignesDuSoir(semaine(new Map(), [tourne], MAINTENANT + MINUTE), MERCREDI)), [`${MERCREDI} B1n`, `${MERCREDI} BF1`]);
  });

  it('« Faire de jour cette fois » : la ligne quitte la liste du soir pour l’aspersion de jour ; après son jour, elle est des zones d’hier', () => {
    const coches = new Map<string, Coche>([[idDeLaLigne(MERCREDI, 'aspersion', 'B1s'), { etat: 'de-jour', le: MERCREDI }]]);
    const j = journee(semaine(coches), MERCREDI);
    assert.deepEqual(resume(j.soir), [`${MERCREDI} B1n`, `${MERCREDI} BF1`]);
    assert.deepEqual(resume(j.aspersionDeJour), [`${MERCREDI} B1s`]);
    assert.deepEqual(resume(lignesEnRetard(semaine(coches), JEUDI)), [`${MARDI} T1`, `${MARDI} T2`, `${MERCREDI} B1s`], 'pas faite mercredi : elle reste à faire, de jour');
    assert.deepEqual(resume(lignesEnRetard(semaine(), JEUDI)), [`${MARDI} T1`, `${MARDI} T2`], 'l’aspersion de nuit n’est jamais « d’hier » : elle a sa question du matin');
  });

  it('les cartes d’aujourd’hui : l’aspersion de jour, le goutte-à-goutte du jour, et ce que la page Météo en dit', () => {
    const j = journee(semaine(), MARDI);
    assert.deepEqual(resume(j.aspersionDeJour), [`${MARDI} T1`]);
    assert.deepEqual(resume(j.goutteAGoutte), [`${MARDI} T2`]);
    assert.deepEqual(resumeDuJour(j), { aArroser: 5, ceSoir: 3, nuitAConfirmer: false });
    const coches = new Map<string, Coche>([[idDeLaLigne(MARDI, 'aspersion', 'T1'), { etat: 'fait', mm: 6 }]]);
    assert.deepEqual(resumeDuJour(journee(semaine(coches), MARDI)), { aArroser: 4, ceSoir: 3, nuitAConfirmer: false }, 'une ligne faite ne compte plus');
    assert.deepEqual(resumeDuJour(journee(semaine(), MERCREDI)), { aArroser: 5, ceSoir: 3, nuitAConfirmer: true }, 'T1 et T2 d’hier restent à faire, et la nuit dernière à confirmer');
  });

  it('le total de la nuit : les vannes l’une après l’autre ; une durée inconnue le rend inconnu', () => {
    const soir = lignesDuSoir(semaine(), MARDI);
    assert.equal(totalDeLaNuit(soir, () => 70), 210);
    assert.equal(totalDeLaNuit(soir, (l) => (l.ligne.zone.id === 'BF1' ? null : 70)), null);
    assert.equal(totalDeLaNuit([], () => null), 0);
  });

  it('le nord et le sud d’un même bloc la même nuit : avertis, sauf « Deux lignes dans ce bloc »', () => {
    const soir = lignesDuSoir(semaine(), MERCREDI);
    assert.deepEqual(blocsNordEtSud(soir, SANS_DEUX_LIGNES), ['B1']);
    assert.deepEqual(blocsNordEtSud(soir, (bloc) => bloc === 'B1'), []);
    assert.deepEqual(blocsNordEtSud(lignesDuSoir(semaine(), MARDI), SANS_DEUX_LIGNES), [], 'B1 nord et B2 sud ne sont pas le même bloc');
  });

  it('« Irriguer maintenant » : prévue ce soir, ou la part du jour une fois passée de jour', () => {
    assert.equal(doseDuPlanning(zone('B1s'), 'aspersion', semaine(), MERCREDI)?.origine, 'prévu ce soir au programmateur');
    const coches = new Map<string, Coche>([[idDeLaLigne(MERCREDI, 'aspersion', 'B1s'), { etat: 'de-jour', le: MERCREDI }]]);
    assert.equal(doseDuPlanning(zone('B1s'), 'aspersion', semaine(coches), MERCREDI)?.origine, 'la part du jour');
  });

  it('la zone suivante du jour : un bloc passé de jour ; l’autre moitié demande de déplacer le matériel, sauf deux lignes', () => {
    const coches = new Map<string, Coche>([
      [idDeLaLigne(MERCREDI, 'aspersion', 'B1n'), { etat: 'de-jour', le: MERCREDI }],
      [idDeLaLigne(MERCREDI, 'aspersion', 'B1s'), { etat: 'de-jour', le: MERCREDI }],
    ]);
    const fini = arrosage({ zone: 'B1n', mm: 6, debut: MAINTENANT - 2 * HEURE });
    const lignes = semaine(coches, [range('b1n', { zone: 'B1n', mm: 6, debut: MAINTENANT - 2 * HEURE })]);
    assert.deepEqual(zoneSuivanteDuPlanning(fini, null, lignes, [], MERCREDI, SANS_DEUX_LIGNES), { zone: zone('B1s'), mm: 6, deplacer: true, duJour: true, jour: MERCREDI });
    assert.equal(zoneSuivanteDuPlanning(fini, null, lignes, [], MERCREDI, () => true)?.deplacer, false);
    assert.equal(zoneSuivanteDuPlanning(fini, null, semaine(), [], MERCREDI, SANS_DEUX_LIGNES), null, 'de nuit, B1 sud est au programmateur');
  });
});

describe('le soir au programmateur, gardé dans l’appareil', () => {
  async function magasinAvecPlanning() {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ICI });
    await ecrirePlan(magasin, LUNDI, 'aspersion', 'B1n', plan('.xx....', 12));
    await ecrirePlan(magasin, LUNDI, 'aspersion', 'BF1', plan('.x.....', 6));
    return magasin;
  }

  it('« Pas fait », puis « Tout fait comme prévu » le lendemain : la ligne renvoyée se coche avec les autres', async () => {
    const magasin = await magasinAvecPlanning();
    let j = journeeGardee(magasin, MERCREDI, MAINTENANT);
    assert.deepEqual(resume(j.aConfirmer), [`${MARDI} B1n`, `${MARDI} BF1`]);
    const bf1 = j.aConfirmer[1];
    assert.ok(bf1);
    await pasFaitCetteNuit(magasin, bf1.ligne, MERCREDI);
    assert.deepEqual(magasin.valeur(COLLECTION_COCHES, bf1.ligne.id), { etat: 'pas-fait', au: MERCREDI });
    j = journeeGardee(magasin, MERCREDI, MAINTENANT);
    assert.deepEqual(resume(j.soir), [`${MERCREDI} B1n`, `${MARDI} BF1`]);
    await toutFaitCommePrevu(magasin, j.aConfirmer);
    assert.deepEqual(journeeGardee(magasin, MERCREDI, MAINTENANT).aConfirmer, []);

    const jeudi = journeeGardee(magasin, JEUDI, MAINTENANT + 24 * HEURE);
    assert.deepEqual(resume(jeudi.aConfirmer), [`${MERCREDI} B1n`, `${MARDI} BF1`]);
    await toutFaitCommePrevu(magasin, jeudi.aConfirmer);
    assert.deepEqual(magasin.valeur(COLLECTION_COCHES, bf1.ligne.id), { etat: 'fait', mm: 6 }, 'cochée, elle est arrosée telle que prévue');
  });

  it('« Faire de jour cette fois », puis « Remettre de nuit » : la ligne du jour revient telle quelle, celle d’hier revient reportée', async () => {
    const magasin = await magasinAvecPlanning();
    const [b1] = journeeGardee(magasin, MERCREDI, MAINTENANT).soir;
    assert.ok(b1);
    await faireDeJour(magasin, b1.ligne, MERCREDI);
    assert.deepEqual(resume(journeeGardee(magasin, MERCREDI, MAINTENANT).aspersionDeJour), [`${MERCREDI} B1n`]);
    await remettreDeNuit(magasin, b1.ligne, MERCREDI);
    assert.equal(magasin.valeur(COLLECTION_COCHES, b1.ligne.id), undefined);
    assert.deepEqual(resume(journeeGardee(magasin, MERCREDI, MAINTENANT).soir), [`${MERCREDI} B1n`]);

    const [hier] = journeeGardee(magasin, MERCREDI, MAINTENANT).aConfirmer;
    assert.ok(hier);
    await remettreDeNuit(magasin, hier.ligne, MERCREDI);
    assert.deepEqual(magasin.valeur(COLLECTION_COCHES, hier.ligne.id), { etat: 'pas-fait', au: MERCREDI });
  });

  it('le lundi matin, la question porte sur le dimanche soir, de la semaine d’avant', async () => {
    const magasin = await magasinAvecPlanning();
    await ecrirePlan(magasin, LUNDI_AVANT, 'aspersion', 'B3n', plan('......x', 8));
    const lundi = journeeGardee(magasin, LUNDI, MAINTENANT);
    assert.deepEqual(resume(lundi.aConfirmer), [`${DIMANCHE_AVANT} B3n`]);
    const [dimanche] = lundi.aConfirmer;
    assert.ok(dimanche);
    await pasFaitCetteNuit(magasin, dimanche.ligne, LUNDI);
    assert.deepEqual(resume(journeeGardee(magasin, LUNDI, MAINTENANT).soir), [`${DIMANCHE_AVANT} B3n`]);
    assert.deepEqual(resume(journeeGardee(magasin, MARDI, MAINTENANT).aConfirmer), [`${DIMANCHE_AVANT} B3n`], 'renvoyée au lundi soir, elle est demandée le mardi matin');
  });
});

describe('le rappel du soir « Pensez au programmateur ce soir » (§ 4.2 bis, D-039)', () => {
  it('ses réglages : éteint au départ, 18 h 30 proposé ; une heure de la journée, jamais vide', () => {
    assert.deepEqual(rappelDuSoir(() => undefined), { allume: false, heure: '18:30' });
    const regles = new Map<string, unknown>([[CLE_RAPPEL_DU_SOIR, true], [CLE_HEURE_DU_RAPPEL, '19:45']]);
    assert.deepEqual(rappelDuSoir((cle) => regles.get(cle)), { allume: true, heure: '19:45' });
    for (const valide of ['00:00', '18:30', '23:59']) assert.ok(estReglageValide(CLE_HEURE_DU_RAPPEL, valide), valide);
    for (const refusee of ['24:00', '6:30', '18:60', '18:30:00', '', null, 1830]) assert.ok(!estReglageValide(CLE_HEURE_DU_RAPPEL, refusee), String(refusee));
    assert.ok(estReglageValide(CLE_RAPPEL_DU_SOIR, true));
    assert.ok(!estReglageValide(CLE_RAPPEL_DU_SOIR, 'oui'));
    assert.deepEqual(rappelDuSoir((cle) => (cle === CLE_HEURE_DU_RAPPEL ? '7h' : undefined)), { allume: false, heure: '18:30' }, 'une heure mal écrite garde celle de départ');
    // Comme tout réglage, ils passent d'un appareil à l'autre.
    const ligneDuRappel = { collection: 'reglages', id: CLE_HEURE_DU_RAPPEL, valeur: '19:00', efface: false, modifieLe: MAINTENANT, appareil: ICI, appareilNom: 'téléphone' };
    assert.ok(lireLigne(ligneDuRappel, MAINTENANT));
    assert.equal(lireLigne({ ...ligneDuRappel, valeur: '19 h' }, MAINTENANT), null);
  });

  it('il part dans l’heure qui suit l’heure choisie, jamais avant, jamais après minuit', () => {
    for (const oui of ['18:30', '18:31', '19:00', '19:29']) assert.ok(estLHeureDuRappel(oui, '18:30'), oui);
    for (const non of ['18:29', '19:30', '23:00', '00:10', '06:00']) assert.ok(!estLHeureDuRappel(non, '18:30'), non);
    assert.ok(estLHeureDuRappel('23:59', '23:30'));
    assert.ok(!estLHeureDuRappel('00:10', '23:30'), 'le lendemain, ce n’est plus ce soir');
    assert.ok(estLHeureDuRappel('00:00', '00:00'));
  });

  it('ce qu’il dit : les vannes du soir et le total de la nuit, au singulier pour une vanne ; sans durée connue, les vannes seules', () => {
    assert.equal(texteDuRappelDuSoir(3, 250), 'Pensez au programmateur ce soir : 3 vannes, 4 h 10 en tout.');
    assert.equal(texteDuRappelDuSoir(1, 120), 'Pensez au programmateur ce soir : 1 vanne, 2 h 00.');
    assert.equal(texteDuRappelDuSoir(2, 45), 'Pensez au programmateur ce soir : 2 vannes, 45 min en tout.');
    assert.equal(texteDuRappelDuSoir(3, null), 'Pensez au programmateur ce soir : 3 vannes.');
  });

  it('son heure à l’écran : « à 18 h 30 », comme les autres heures de l’appli', () => {
    assert.equal(ecrireHeureDuJour('18:30'), '18 h 30');
    assert.equal(ecrireHeureDuJour('06:05'), '6 h 05');
    assert.equal(ecrireHeureDuJour('00:00'), '0 h 00');
    assert.equal(ecrireHeureDe('2026-07-06T07:50'), '7 h 50');
  });

  it('la durée à régler d’une vanne : ses mm au mm/h des blocs, le reste d’une ligne en partie ; inconnue sans mm/h', () => {
    const blocs = MATERIELS.find((m) => m.cle === 'aspersion.blocs');
    assert.ok(blocs);
    const lire = (cle: string) => (cle === cleMmParHeure(blocs) ? 6 : undefined);
    const b1 = ligne(MARDI, 'B1n', 12);
    assert.equal(dureeAuProgrammateur({ ligne: b1, etat: { quoi: 'a-faire' } }, lire), 120);
    assert.equal(dureeAuProgrammateur({ ligne: b1, etat: { quoi: 'en-partie', arroseMm: 9, resteMm: 3 } }, lire), 30);
    assert.equal(dureeAuProgrammateur({ ligne: b1, etat: { quoi: 'a-faire' } }, () => undefined), null);
    assert.equal(dureeAuProgrammateur({ ligne: ligne(MARDI, 'B1n', null), etat: { quoi: 'a-faire' } }, lire), null);
  });

  it('le serveur lit la même liste du soir que l’appareil, sur les mêmes lignes : renvoyées, passées de jour, et la semaine reprise en aperçu', async () => {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ICI });
    // La semaine d'avant seulement : la semaine en cours n'est qu'un aperçu de reprise (D-027), jamais enregistré.
    await ecrirePlan(magasin, LUNDI_AVANT, 'aspersion', 'B1n', plan('.xx....', 12));
    await ecrirePlan(magasin, LUNDI_AVANT, 'aspersion', 'B2s', plan('..x....', 8));
    await ecrirePlan(magasin, LUNDI_AVANT, 'aspersion', 'BF1', plan('..x....', 6));
    const registre = nouveauRegistre(() => MAINTENANT);
    const copier = () => assert.deepEqual(registre.envoyer(magasin.toutesLesLignes()).invalides, []);
    const lesDeux = (jour: string, maintenant = MAINTENANT) => {
      copier();
      const ici = resume(journeeGardee(magasin, jour, maintenant).soir);
      assert.deepEqual(resume(journeeGardee(registre, jour, maintenant).soir), ici);
      return ici;
    };
    assert.equal(magasin.valeur('reglages', CLE_REPRISE_AUTO), undefined, 'la reprise automatique, allumée par défaut');
    // Mercredi, la semaine reprise : B1 nord, B2 sud et BF1, comme à l'écran, sans rien écrire.
    assert.deepEqual(lesDeux(MERCREDI), [`${MERCREDI} B1n`, `${MERCREDI} B2s`, `${MERCREDI} BF1`]);
    assert.equal(magasin.lignes('planning').filter((l) => l.id.startsWith(LUNDI)).length, 0, 'l’aperçu n’est pas enregistré');
    // Mardi soir non fait : B1 nord revient mercredi, « reportée d'hier » ; « Faire de jour cette fois » retire BF1.
    const [mardi] = journeeGardee(magasin, MERCREDI, MAINTENANT).aConfirmer;
    assert.ok(mardi);
    await pasFaitCetteNuit(magasin, mardi.ligne, MERCREDI);
    const bf1 = journeeGardee(magasin, MERCREDI, MAINTENANT).soir.find((l) => l.ligne.zone.id === 'BF1');
    assert.ok(bf1);
    await faireDeJour(magasin, bf1.ligne, MERCREDI);
    assert.deepEqual(lesDeux(MERCREDI), [`${MARDI} B1n`, `${MERCREDI} B1n`, `${MERCREDI} B2s`]);
    assert.deepEqual(lesDeux(JEUDI, MAINTENANT + 24 * HEURE), []);
  });

  it('le serveur ne lit que les lignes non effacées, avec l’appareil qui les a écrites', () => {
    const registre = nouveauRegistre(() => MAINTENANT);
    const saisie = (id: string, valeur: Json, efface = false) => ({ collection: 'planning', id, valeur, efface, modifieLe: MAINTENANT, appareil: ICI, appareilNom: 'téléphone' });
    assert.deepEqual(registre.envoyer([saisie(`${LUNDI}.aspersion.B1n`, plan('.x.....', 6)), saisie(`${LUNDI}.aspersion.B2n`, null, true)]).invalides, []);
    assert.deepEqual(registre.lignes('planning'), [{ id: `${LUNDI}.aspersion.B1n`, valeur: plan('.x.....', 6), appareil: ICI }]);
    assert.deepEqual(registre.lignes('coches'), []);
  });
});
