/**
 * Les alertes météo (cahier des charges, § 4.7 ; D-031) : les seuils de gel
 * repris du module, l'horizon (alerte à 3 jours, « à surveiller » jusqu'à
 * 7), le rappel de purge et son épisode, les rafales, l'orage (D-042), les
 * réglages de la rubrique « Alertes météo » et les textes de l'écran.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alertesDeLaLecture, noterLaPurge, purgeNotee, remettreEnEau } from '../src/donnees/alertes.ts';
import { lireLigne } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import {
  alertesMeteo,
  COLLECTION_PURGE,
  CULTURES_GEL,
  CULTURES_SANS_SEUIL,
  ecrireAlerte,
  ecrireCultures,
  ecrireJourDeLAlerte,
  ecrireTemperature,
  estPurgeValide,
  froidSansCultureCochee,
  ID_PURGE,
  margeDe,
  seuilDAlerte,
  type AlerteMeteo,
  type CultureGel,
  type JourDePrevision,
  type ReglagesDesAlertes,
} from '../src/metier/alertes.ts';
import { ajouterJours, ecrireJourEtNumero } from '../src/metier/calendrier.ts';
import type { JourMeteo, LectureMeteo } from '../src/metier/meteo.ts';
import { lireNombre } from '../src/metier/nombres.ts';
import {
  CLE_ALERTE_GEL,
  CLE_ALERTE_ORAGE,
  CLE_ALERTE_PURGE,
  CLE_MICROCLIMAT,
  CLE_SEUIL_PURGE,
  CLE_SEUIL_RAFALES,
  cleCulture,
  estReglageValide,
  messageDeRefus,
  REGLAGES,
  reglagesDesAlertes,
  valeurDuReglage,
  type DefinitionNombre,
} from '../src/metier/reglages.ts';
import { MILLISECONDES_PAR_JOUR } from '../src/metier/temps.ts';

/** Un mardi : jeudi 3 est dans les 3 jours, mardi 8 est le 7e jour. */
const AUJOURDHUI = '2026-12-01';
const MAINTENANT = Date.UTC(2026, 11, 1, 13, 5);
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';

function culture(nom: string): CultureGel {
  const trouvee = CULTURES_GEL.find((c) => c.nom === nom);
  assert.ok(trouvee, `culture ${nom} absente`);
  return trouvee;
}

/**
 * La fiche `seuils-gel-cultures.md` du 1er décembre 2026, ligne à ligne :
 * culture, dégâts dès, marge, alerte si la prévision est ≤ (°C).
 */
const FICHE: readonly [string, number, number, number][] = [
  ['Ail', -10, 2, -8],
  ['Aubergine', 0, 3, 3],
  ['Betterave rouge', -7, 2, -5],
  ['Blette', -6, 2, -4],
  ['Carotte', -6, 2, -4],
  ['Céleri branche', -2, 3, 1],
  ['Céleri-rave', -2, 3, 1],
  ['Chou pommé (blanc, rouge, Milan, pointu)', -3, 2, -1],
  ['Chou-fleur', 0, 3, 3],
  ['Concombre', 0, 3, 3],
  ['Courge, courgette', 0, 3, 3],
  ['Épinard', -8, 2, -6],
  ['Fenouil', -2, 3, 1],
  ['Haricot', 0, 3, 3],
  ['Laitue, mesclun', -2, 3, 1],
  ['Navet', -7, 2, -5],
  ['Oignon jaune', -6, 2, -4],
  ['Petit pois', -4, 2, -2],
  ['Poireau', -8, 2, -6],
  ['Poivron', 0, 3, 3],
  ['Pomme de terre', 0, 3, 3],
  ['Radis rond, radis botte, radis rave, radis noir', -4, 2, -2],
  ['Tomate', 0, 3, 3],
  ['Mâche', -5, 2, -3],
  ['Roquette', -4, 2, -2],
  ['Chicorée frisée, scarole', -4, 2, -2],
  ['Chicorée pain de sucre', -3, 2, -1],
  ['Radicchio', -4, 2, -2],
  ['Panais', -6, 2, -4],
  ['Rutabaga', -9.5, 2, -7.5],
  ['Chou kale', -9.5, 2, -7.5],
  ['Chou de Bruxelles', -7, 2, -5],
  ['Brocoli', -2, 3, 1],
  ['Chou-rave', -2, 3, 1],
  ['Chou chinois, pë-tsaï', -4, 2, -2],
  ['Pak choï', 0, 3, 3],
  ['Moutarde, mizuna, légumes asiatiques', -4, 2, -2],
  ['Fève', -4, 2, -2],
  ['Oignon botte, aillet', -4, 2, -2],
  ['Persil', -7, 2, -5],
  ['Coriandre', -9.5, 2, -7.5],
  ['Aneth, cerfeuil', -4, 2, -2],
  ['Oseille', -9.5, 2, -7.5],
  ['Rhubarbe', -4, 2, -2],
  ['Basilic', 2, 3, 5],
  ['Maïs doux', 0, 3, 3],
  ['Melon', 0, 3, 3],
  ['Pastèque', 0, 3, 3],
];

/** Dans le jeu commun du module, absentes de la fiche : reprises telles quelles (D-031). */
const DU_MODULE_SEUL: readonly [string, number, number, number][] = [
  ['Patate douce', 0, 3, 3],
  ['Artichaut', -2, 3, 1],
  ['Arroche (comme l’épinard)', -8, 2, -6],
];

describe('les seuils de gel, repris du module sans rien inventer (§ 4.7)', () => {
  it('les 48 cultures de la fiche ont ses dégâts, sa marge et son seuil d’alerte', () => {
    assert.equal(FICHE.length, 48);
    for (const [nom, degatsC, marge, seuil] of FICHE) {
      const c = culture(nom);
      assert.equal(c.degatsC, degatsC, nom);
      assert.equal(margeDe(c), marge, nom);
      assert.equal(seuilDAlerte(c, 0), seuil, nom);
    }
  });

  it('les 3 cultures du module absentes de la fiche sont reprises telles quelles', () => {
    for (const [nom, degatsC, marge, seuil] of DU_MODULE_SEUL) {
      const c = culture(nom);
      assert.equal(c.degatsC, degatsC, nom);
      assert.equal(margeDe(c), marge, nom);
      assert.equal(seuilDAlerte(c, 0), seuil, nom);
    }
  });

  it('51 cultures en tout, chacune une fois, dans l’ordre alphabétique', () => {
    assert.equal(CULTURES_GEL.length, FICHE.length + DU_MODULE_SEUL.length);
    assert.equal(new Set(CULTURES_GEL.map((c) => c.cle)).size, CULTURES_GEL.length);
    assert.equal(new Set(CULTURES_GEL.map((c) => c.nom)).size, CULTURES_GEL.length);
    const noms = CULTURES_GEL.map((c) => c.nom);
    assert.deepEqual(noms, [...noms].sort((a, b) => a.localeCompare(b, 'fr')));
    assert.equal(noms[0], 'Ail');
    assert.equal(noms.at(-1), 'Tomate');
  });

  it('la marge : +3 °C dès des dégâts à −2 °C ou plus haut, +2 °C en dessous', () => {
    assert.equal(margeDe({ cle: 'a', nom: 'A', degatsC: -2 }), 3);
    assert.equal(margeDe({ cle: 'b', nom: 'B', degatsC: -2.5 }), 2);
    assert.equal(margeDe({ cle: 'c', nom: 'C', degatsC: 2 }), 3);
  });

  it('le microclimat s’ajoute à tous les seuils', () => {
    assert.equal(seuilDAlerte(culture('Tomate'), 1.5), 4.5);
    assert.equal(seuilDAlerte(culture('Ail'), -5), -13);
    assert.equal(seuilDAlerte(culture('Basilic'), 5), 10);
  });

  it('les cultures du module sans seuil ne sont pas dans la liste : elles ne préviennent jamais', () => {
    assert.equal(CULTURES_SANS_SEUIL.length, 6);
    for (const nom of CULTURES_SANS_SEUIL) assert.ok(!CULTURES_GEL.some((c) => c.nom.toLowerCase().startsWith(nom)), nom);
  });
});

const REGLAGES_DE_DEPART: ReglagesDesAlertes = { gelCultures: true, cultures: new Set(), microclimatC: 0, purge: true, seuilPurgeC: 5, seuilRafalesKmH: null, orage: true };

function reglages(modifs: Partial<ReglagesDesAlertes> = {}): ReglagesDesAlertes {
  return { ...REGLAGES_DE_DEPART, purge: false, ...modifs };
}

const cochees = (...noms: string[]) => new Set(noms.map((nom) => culture(nom).cle));

/** Les jours d'aujourd'hui (0) au 7e (7), avec leur minimale, leurs rafales et, s'il est donné, le code de leur temps ; un jour absent est inconnu. */
function jours(chiffres: Readonly<Record<number, readonly [number | null, number | null, (number | null)?]>>, depuis = AUJOURDHUI): JourDePrevision[] {
  return Object.entries(chiffres).map(([i, [tMinC, rafalesKmH, code = null]]) => ({ jour: ajouterJours(depuis, Number(i)), tMinC, rafalesKmH, code }));
}

const resume = (alertes: readonly AlerteMeteo[]) => alertes.map((a) => `${a.sorte} ${a.jour} ${a.niveau}`);

describe('le gel des cultures en place (§ 4.7, 1)', () => {
  it('alerte quand la minimale prévue est inférieure ou égale au seuil d’une culture cochée', () => {
    const avecTomate = reglages({ cultures: cochees('Tomate') });
    assert.deepEqual(resume(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 2: [3, null] }), reglages: avecTomate, purge: null })), ['gel 2026-12-03 alerte']);
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 2: [3.1, null] }), reglages: avecTomate, purge: null }), []);
  });

  it('aujourd’hui et les 3 jours suivants : une alerte ; du 4e au 7e jour : à surveiller ; au-delà, rien', () => {
    const froid = jours({ [-1]: [-5, null], 0: [-1, null], 3: [-1, null], 4: [-1, null], 7: [-1, null], 8: [-1, null] });
    const alertes = alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: reglages({ cultures: cochees('Tomate') }), purge: null });
    assert.deepEqual(resume(alertes), ['gel 2026-12-01 alerte', 'gel 2026-12-04 alerte', 'gel 2026-12-05 a-surveiller', 'gel 2026-12-08 a-surveiller']);
  });

  it('nomme les cultures concernées seulement, dans l’ordre de la liste, avec la minimale', () => {
    const [alerte] = alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 1: [-1.4, null] }), reglages: reglages({ cultures: cochees('Tomate', 'Aubergine', 'Ail') }), purge: null });
    assert.ok(alerte?.sorte === 'gel');
    assert.deepEqual(
      alerte.cultures.map((c) => c.nom),
      ['Aubergine', 'Tomate'],
    );
    assert.equal(alerte.tMinC, -1.4);
  });

  it('le microclimat déplace le seuil', () => {
    const froid = jours({ 1: [4, null] });
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: reglages({ cultures: cochees('Tomate') }), purge: null }), []);
    assert.equal(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: reglages({ cultures: cochees('Tomate'), microclimatC: 1 }), purge: null }).length, 1);
  });

  it('rien sans culture cochée, alerte éteinte, ou minimale inconnue', () => {
    const froid = jours({ 0: [-6, null] });
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: reglages(), purge: null }), []);
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: reglages({ gelCultures: false, cultures: cochees('Tomate') }), purge: null }), []);
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 0: [null, null] }), reglages: reglages({ cultures: cochees('Tomate') }), purge: null }), []);
  });

  it('sans culture cochée, l’écran dit qu’un froid annoncé ne prévient pas, si une culture de la liste aurait prévenu', () => {
    const sansCulture = (tMinC: number, modifs: Partial<ReglagesDesAlertes> = {}) =>
      froidSansCultureCochee({ aujourdHui: AUJOURDHUI, jours: jours({ 5: [tMinC, null] }), reglages: reglages(modifs) });
    assert.equal(sansCulture(5), true, 'le basilic préviendrait dès +5 °C');
    assert.equal(sansCulture(5.1), false);
    assert.equal(sansCulture(4.5, { microclimatC: -1 }), false);
    assert.equal(sansCulture(-3, { cultures: cochees('Ail') }), false, 'une culture cochée : son alerte décide');
    assert.equal(sansCulture(-3, { gelCultures: false }), false);
  });
});

describe('les rafales de vent (§ 4.7, 3)', () => {
  it('éteintes tant qu’aucun seuil n’est confirmé', () => {
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 0: [10, 150] }), reglages: reglages(), purge: null }), []);
  });

  it('alerte quand la rafale prévue atteint le seuil ; rien en dessous ou si elle est inconnue', () => {
    const avecSeuil = reglages({ seuilRafalesKmH: 60 });
    const alertes = alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 0: [10, 60], 1: [10, 59.9], 2: [10, null], 5: [10, 72] }), reglages: avecSeuil, purge: null });
    assert.deepEqual(resume(alertes), ['rafales 2026-12-01 alerte', 'rafales 2026-12-06 a-surveiller']);
  });
});

describe('l’orage (D-042)', () => {
  it('alerte quand le temps annoncé est un orage, avec ou sans grêle : codes 95, 96 et 99', () => {
    const orages = jours({ 0: [10, null, 95], 1: [10, null, 96], 3: [10, null, 99], 5: [10, null, 95] });
    assert.deepEqual(resume(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: orages, reglages: reglages(), purge: null })), [
      'orage 2026-12-01 alerte',
      'orage 2026-12-02 alerte',
      'orage 2026-12-04 alerte',
      'orage 2026-12-06 a-surveiller',
    ]);
    const [alerte] = alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 2: [10, null, 99] }), reglages: reglages(), purge: null });
    assert.deepEqual(alerte, { sorte: 'orage', jour: '2026-12-03', niveau: 'alerte', code: 99 });
  });

  it('jamais pour un autre temps, ni pour un temps inconnu, ni au-delà du 7e jour', () => {
    for (let code = 0; code <= 99; code += 1) {
      if ([95, 96, 99].includes(code)) continue;
      assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 1: [10, null, code] }), reglages: reglages(), purge: null }), [], String(code));
    }
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 1: [10, null, null], [-1]: [10, null, 95], 8: [10, null, 95] }), reglages: reglages(), purge: null }), []);
  });

  it('allumée au départ ; l’interrupteur l’éteint, sans rien changer aux autres alertes', () => {
    const orageEtFroid = jours({ 1: [-1, null, 95] });
    const tomate = reglages({ cultures: cochees('Tomate') });
    assert.deepEqual(resume(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: orageEtFroid, reglages: tomate, purge: null })), ['orage 2026-12-02 alerte', 'gel 2026-12-02 alerte']);
    assert.deepEqual(resume(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: orageEtFroid, reglages: { ...tomate, orage: false }, purge: null })), ['gel 2026-12-02 alerte']);
  });
});

describe('le rappel de purge du circuit d’eau (§ 4.7, 2)', () => {
  const avecPurge = (modifs: Partial<ReglagesDesAlertes> = {}) => reglages({ purge: true, ...modifs });

  it('un seul rappel, pour le premier jour où la minimale prévue est ≤ au seuil, sans rapport avec les cultures', () => {
    const alertes = alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 0: [6, null], 2: [5, null], 3: [-2, null] }), reglages: avecPurge(), purge: null });
    assert.deepEqual(resume(alertes), ['purge 2026-12-03 alerte']);
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 2: [5.1, null] }), reglages: avecPurge(), purge: null }), []);
  });

  it('le seuil se règle ; l’interrupteur éteint le rappel', () => {
    const froid = jours({ 1: [4, null], 6: [2, null] });
    assert.deepEqual(resume(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: avecPurge({ seuilPurgeC: 2 }), purge: null })), ['purge 2026-12-07 a-surveiller']);
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: avecPurge({ purge: false }), purge: null }), []);
  });

  it('« Purgé » éteint le rappel pour tout l’épisode de froid', () => {
    const purge = { le: AUJOURDHUI, jourVise: ajouterJours(AUJOURDHUI, 2) };
    // Froid du jour visé au 5e jour, sans 3 jours d'affilée sans froid : un seul épisode.
    const froid = jours({ 0: [3, null], 1: [6, null], 2: [-1, null], 3: [7, null], 4: [8, null], 5: [1, null] });
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: avecPurge(), purge }), []);
  });

  it('le rappel revient au prochain épisode : après au moins 3 jours sans minimale ≤ au seuil', () => {
    const purge = { le: AUJOURDHUI, jourVise: AUJOURDHUI };
    const froid = jours({ 0: [2, null], 1: [6, null], 2: [7, null], 3: [8, null], 4: [3, null] });
    assert.deepEqual(resume(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: avecPurge(), purge })), ['purge 2026-12-05 a-surveiller']);
  });

  it('un jour à la minimale inconnue ne compte ni pour ni contre l’épisode', () => {
    const purge = { le: AUJOURDHUI, jourVise: AUJOURDHUI };
    const froid = jours({ 0: [2, null], 1: [6, null], 2: [null, null], 3: [7, null], 4: [3, null] });
    assert.deepEqual(alertesMeteo({ aujourdHui: AUJOURDHUI, jours: froid, reglages: avecPurge(), purge }), []);
  });

  it('dans un même jour : l’orage, puis le gel, les rafales et la purge', () => {
    const tout = avecPurge({ cultures: cochees('Tomate'), seuilRafalesKmH: 50 });
    const alertes = alertesMeteo({ aujourdHui: AUJOURDHUI, jours: jours({ 1: [0, 80, 95] }), reglages: tout, purge: null });
    assert.deepEqual(
      alertes.map((a) => a.sorte),
      ['orage', 'gel', 'rafales', 'purge'],
    );
  });

  it('une purge notée est bien formée : la seule ligne, un froid visé du jour même au 7e jour', () => {
    assert.ok(estPurgeValide(ID_PURGE, { le: AUJOURDHUI, jourVise: AUJOURDHUI }));
    assert.ok(estPurgeValide(ID_PURGE, { le: AUJOURDHUI, jourVise: '2026-12-08' }));
    for (const refusee of [
      { le: AUJOURDHUI, jourVise: '2026-12-09' },
      { le: AUJOURDHUI, jourVise: '2026-11-30' },
      { le: '2026-02-30', jourVise: '2026-03-01' },
      { le: AUJOURDHUI },
      { le: AUJOURDHUI, jourVise: AUJOURDHUI, note: 'x' },
      [AUJOURDHUI, AUJOURDHUI],
      null,
      AUJOURDHUI,
    ]) {
      assert.ok(!estPurgeValide(ID_PURGE, refusee), JSON.stringify(refusee));
    }
    assert.ok(!estPurgeValide('autre', { le: AUJOURDHUI, jourVise: AUJOURDHUI }));
  });

  it('la ligne de la purge passe d’un appareil à l’autre, effacée comprise (« Circuit remis en eau »)', () => {
    const ligne = (modifs: Record<string, unknown>) => ({ collection: COLLECTION_PURGE, id: ID_PURGE, efface: false, modifieLe: MAINTENANT, appareil: ICI, appareilNom: 'téléphone', ...modifs });
    assert.ok(lireLigne(ligne({ valeur: { le: AUJOURDHUI, jourVise: AUJOURDHUI } }), MAINTENANT));
    assert.ok(lireLigne(ligne({ efface: true, valeur: null }), MAINTENANT));
    assert.equal(lireLigne(ligne({ valeur: { le: AUJOURDHUI } }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ id: 'autre', valeur: { le: AUJOURDHUI, jourVise: AUJOURDHUI } }), MAINTENANT), null);
  });
});

describe('les textes des alertes (§ 4.7, maquette)', () => {
  it('les températures au dixième, avec leur signe', () => {
    assert.equal(ecrireTemperature(2), '+2\u00a0°C');
    assert.equal(ecrireTemperature(-1.44), '−1,4\u00a0°C');
    assert.equal(ecrireTemperature(0), '0\u00a0°C');
    assert.equal(ecrireTemperature(-0.04), '0\u00a0°C');
    assert.equal(ecrireTemperature(4.5), '+4,5\u00a0°C');
  });

  it('le jour : aujourd’hui, demain, puis le jour et son numéro', () => {
    assert.equal(ecrireJourDeLAlerte(AUJOURDHUI, AUJOURDHUI), 'aujourd’hui');
    assert.equal(ecrireJourDeLAlerte('2026-12-02', AUJOURDHUI), 'demain');
    assert.equal(ecrireJourDeLAlerte('2026-12-03', AUJOURDHUI), 'jeudi 3');
    assert.equal(ecrireJourEtNumero('2026-12-01'), 'mardi 1er');
  });

  it('les cultures : la première avec sa majuscule, « et » avant la dernière', () => {
    assert.equal(ecrireCultures([culture('Tomate')]), 'Tomate');
    assert.equal(ecrireCultures([culture('Aubergine'), culture('Tomate')]), 'Aubergine et tomate');
    assert.equal(ecrireCultures([culture('Aubergine'), culture('Pomme de terre'), culture('Tomate')]), 'Aubergine, pomme de terre et tomate');
  });

  it('gel, risque de gel, rafales et purge, comme le contrat les écrit', () => {
    const tomate = culture('Tomate');
    const aubergine = culture('Aubergine');
    assert.equal(
      ecrireAlerte({ sorte: 'gel', jour: '2026-12-03', niveau: 'alerte', tMinC: -1, cultures: [aubergine, tomate] }, AUJOURDHUI),
      'Gel jeudi 3 : −1\u00a0°C. Aubergine et tomate à protéger.',
    );
    assert.equal(ecrireAlerte({ sorte: 'gel', jour: '2026-12-02', niveau: 'alerte', tMinC: 2, cultures: [tomate] }, AUJOURDHUI), 'Risque de gel demain : minimale +2\u00a0°C. Tomate à protéger.');
    assert.equal(ecrireAlerte({ sorte: 'gel', jour: AUJOURDHUI, niveau: 'alerte', tMinC: 0, cultures: [tomate] }, AUJOURDHUI), 'Gel aujourd’hui : 0\u00a0°C. Tomate à protéger.');
    assert.equal(
      ecrireAlerte({ sorte: 'rafales', jour: '2026-12-04', niveau: 'alerte', rafalesKmH: 71.6, seuilKmH: 60 }, AUJOURDHUI),
      'Rafales vendredi 4 : 72\u00a0km/h (votre seuil : 60\u00a0km/h).',
    );
    assert.equal(ecrireAlerte({ sorte: 'purge', jour: '2026-12-03', niveau: 'alerte', tMinC: 4 }, AUJOURDHUI), 'Minimale annoncée : +4\u00a0°C jeudi 3. Pensez à purger le circuit d’eau.');
  });

  it('l’orage, aux mots du porteur : ce qui est annoncé, le jour, et quoi faire (D-042)', () => {
    const consigne = 'Débranchez la pompe d’irrigation et coupez le disjoncteur de la pompe du forage au tableau électrique.';
    assert.equal(ecrireAlerte({ sorte: 'orage', jour: '2026-12-02', niveau: 'alerte', code: 95 }, AUJOURDHUI), `Orage annoncé demain. ${consigne}`);
    assert.equal(ecrireAlerte({ sorte: 'orage', jour: AUJOURDHUI, niveau: 'alerte', code: 99 }, AUJOURDHUI), `Orage avec grêle annoncé aujourd’hui. ${consigne}`);
    assert.equal(ecrireAlerte({ sorte: 'orage', jour: '2026-12-06', niveau: 'a-surveiller', code: 96 }, AUJOURDHUI), `Orage avec grêle annoncé dimanche 6. ${consigne}`);
  });
});

describe('les réglages de la rubrique « Alertes météo » (§ 4.7, D-031)', () => {
  const rien = () => undefined;

  it('au départ : gel des cultures et purge allumés, aucune culture cochée, microclimat 0, purge à 5 °C, rafales éteintes, orage allumé', () => {
    assert.equal(valeurDuReglage(CLE_ALERTE_GEL, rien), true);
    assert.equal(valeurDuReglage(CLE_ALERTE_ORAGE, rien), true);
    assert.equal(valeurDuReglage(CLE_ALERTE_PURGE, rien), true);
    for (const c of CULTURES_GEL) assert.equal(valeurDuReglage(cleCulture(c), rien), false, c.nom);
    assert.equal(valeurDuReglage(CLE_MICROCLIMAT, rien), 0);
    assert.equal(valeurDuReglage(CLE_SEUIL_PURGE, rien), 5);
    assert.equal(valeurDuReglage(CLE_SEUIL_RAFALES, rien), null);
    assert.deepEqual(reglagesDesAlertes(rien), REGLAGES_DE_DEPART);
  });

  it('reglagesDesAlertes lit ce qui est enregistré', () => {
    const enregistres = new Map<string, unknown>([
      [CLE_ALERTE_GEL, false],
      [cleCulture(culture('Tomate')), true],
      [cleCulture(culture('Ail')), false],
      [CLE_MICROCLIMAT, -1.5],
      [CLE_ALERTE_PURGE, false],
      [CLE_SEUIL_PURGE, 3],
      [CLE_SEUIL_RAFALES, 60],
      [CLE_ALERTE_ORAGE, false],
    ]);
    assert.deepEqual(reglagesDesAlertes((cle) => enregistres.get(cle)), {
      gelCultures: false,
      cultures: cochees('Tomate'),
      microclimatC: -1.5,
      purge: false,
      seuilPurgeC: 3,
      seuilRafalesKmH: 60,
      orage: false,
    });
  });

  it('le microclimat : de −5 à +5 °C, par pas de 0,5 °C, jamais vide', () => {
    for (const valide of [-5, -4.5, -0.5, 0, 1.5, 5]) assert.ok(estReglageValide(CLE_MICROCLIMAT, valide), String(valide));
    for (const refusee of [-5.5, 5.5, 0.3, 1.25, null, '1', Number.NaN]) assert.ok(!estReglageValide(CLE_MICROCLIMAT, refusee), String(refusee));
  });

  it('le seuil de la purge : de −10 à 10 °C, au dixième près ou non, jamais vide', () => {
    for (const valide of [-10, -2.5, 0, 4.5, 5, 10]) assert.ok(estReglageValide(CLE_SEUIL_PURGE, valide), String(valide));
    for (const refusee of [-10.5, 10.5, null, '5']) assert.ok(!estReglageValide(CLE_SEUIL_PURGE, refusee), String(refusee));
    assert.equal(messageDeRefus(REGLAGES.get(CLE_SEUIL_PURGE) as DefinitionNombre), 'Écrivez un nombre de −10 à 10 °C, par exemple 4,5.');
  });

  it('le seuil des rafales : vide (éteint), ou plus grand que 0 jusqu’à 200 km/h', () => {
    for (const valide of [null, 0.5, 60, 200]) assert.ok(estReglageValide(CLE_SEUIL_RAFALES, valide), String(valide));
    for (const refusee of [0, -10, 200.5, '60']) assert.ok(!estReglageValide(CLE_SEUIL_RAFALES, refusee), String(refusee));
    assert.equal(messageDeRefus(REGLAGES.get(CLE_SEUIL_RAFALES) as DefinitionNombre), 'Écrivez un nombre plus grand que 0, jusqu’à 200 km/h, par exemple 60.');
  });

  it('les interrupteurs et les cultures sont des oui ou non, nommés dans les mots de l’écran', () => {
    for (const cle of [CLE_ALERTE_GEL, CLE_ALERTE_PURGE, CLE_ALERTE_ORAGE, cleCulture(culture('Tomate'))]) {
      assert.ok(estReglageValide(cle, true) && estReglageValide(cle, false), cle);
      for (const refusee of [null, 1, 'oui']) assert.ok(!estReglageValide(cle, refusee), `${cle} ${String(refusee)}`);
    }
    assert.equal(REGLAGES.get(cleCulture(culture('Chou pommé (blanc, rouge, Milan, pointu)')))?.libelle, 'culture en place : chou pommé (blanc, rouge, Milan, pointu)');
    assert.equal(REGLAGES.get(CLE_ALERTE_ORAGE)?.libelle, 'alerte d’orage');
  });

  it('une saisie « −2 », avec le vrai signe moins, se lit', () => {
    assert.deepEqual(lireNombre('−2'), { ok: true, valeur: -2 });
    assert.deepEqual(lireNombre('−2,5'), { ok: true, valeur: -2.5 });
  });
});

describe('les alertes de la lecture gardée dans l’appareil', () => {
  const jourMeteo = (jour: string, tMinC: number | null, rafalesKmH: number | null = null, code: number | null = null): JourMeteo => ({
    jour,
    et0Mm: null,
    pluieMm: null,
    tMinC,
    tMaxC: null,
    ventKmH: null,
    rafalesKmH,
    directionDeg: null,
    code,
  });

  async function magasin() {
    return Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ICI });
  }

  it('suit les réglages, puis « Purgé » et « Circuit remis en eau », sur la lecture du jour', async () => {
    const m = await magasin();
    const lecture: LectureMeteo = {
      luLe: MAINTENANT,
      latitude: 45,
      longitude: 4,
      jours: [jourMeteo('2026-11-30', -6), jourMeteo(AUJOURDHUI, 8), jourMeteo('2026-12-03', -1, 40), jourMeteo('2026-12-06', 6, 75)],
    };
    // Au départ : la purge seule, et la phrase « aucune culture cochée ».
    let duJour = alertesDeLaLecture(m, lecture, AUJOURDHUI);
    assert.deepEqual(resume(duJour.alertes), ['purge 2026-12-03 alerte']);
    assert.equal(duJour.sansCultureCochee, true);

    await m.modifier('reglages', cleCulture(culture('Tomate')), true);
    await m.modifier('reglages', CLE_SEUIL_RAFALES, 70);
    duJour = alertesDeLaLecture(m, lecture, AUJOURDHUI);
    assert.deepEqual(resume(duJour.alertes), ['gel 2026-12-03 alerte', 'purge 2026-12-03 alerte', 'rafales 2026-12-06 a-surveiller']);
    assert.equal(duJour.sansCultureCochee, false);

    await noterLaPurge(m, AUJOURDHUI, '2026-12-03');
    assert.deepEqual(purgeNotee(m), { le: AUJOURDHUI, jourVise: '2026-12-03' });
    assert.deepEqual(resume(alertesDeLaLecture(m, lecture, AUJOURDHUI).alertes), ['gel 2026-12-03 alerte', 'rafales 2026-12-06 a-surveiller']);

    await remettreEnEau(m);
    assert.equal(purgeNotee(m), null);
    assert.deepEqual(resume(alertesDeLaLecture(m, lecture, AUJOURDHUI).alertes), ['gel 2026-12-03 alerte', 'purge 2026-12-03 alerte', 'rafales 2026-12-06 a-surveiller']);
  });

  it('l’orage : d’après le temps du jour de la lecture ; l’interrupteur des réglages l’éteint (D-042)', async () => {
    const m = await magasin();
    const lecture: LectureMeteo = {
      luLe: MAINTENANT,
      latitude: 45,
      longitude: 4,
      jours: [jourMeteo('2026-11-30', 8, null, 95), jourMeteo(AUJOURDHUI, 8, null, 3), jourMeteo('2026-12-02', 9, null, 95), jourMeteo('2026-12-07', 9, null, 96)],
    };
    assert.deepEqual(resume(alertesDeLaLecture(m, lecture, AUJOURDHUI).alertes), ['orage 2026-12-02 alerte', 'orage 2026-12-07 a-surveiller']);
    await m.modifier('reglages', CLE_ALERTE_ORAGE, false);
    assert.deepEqual(alertesDeLaLecture(m, lecture, AUJOURDHUI).alertes, []);
  });

  it('un jour passé qui n’était pas fini à l’heure de la lecture ne compte pas dans l’épisode de froid', async () => {
    const m = await magasin();
    await noterLaPurge(m, '2026-11-27', '2026-11-27');
    const jours = [jourMeteo('2026-11-27', -2), jourMeteo('2026-11-28', 8), jourMeteo('2026-11-29', 8), jourMeteo('2026-11-30', 8), jourMeteo(AUJOURDHUI, 2)];
    // Lue aujourd'hui : trois jours sans froid depuis la purge, le froid d'aujourd'hui est un nouvel épisode.
    const lueAujourdHui: LectureMeteo = { luLe: MAINTENANT, latitude: 45, longitude: 4, jours };
    assert.deepEqual(resume(alertesDeLaLecture(m, lueAujourdHui, AUJOURDHUI).alertes), ['purge 2026-12-01 alerte']);
    // Lue hier : hier n'était pas fini, il ne compte pas ; deux jours sans froid seulement, le rappel reste éteint.
    const lueHier: LectureMeteo = { ...lueAujourdHui, luLe: MAINTENANT - MILLISECONDES_PAR_JOUR };
    assert.deepEqual(alertesDeLaLecture(m, lueHier, AUJOURDHUI).alertes, []);
  });
});
