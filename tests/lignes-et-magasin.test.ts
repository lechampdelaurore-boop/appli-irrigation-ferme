/**
 * Les lignes de données et leur copie dans l'appareil (cahier des charges,
 * § 7) : validation commune à l'appli et au serveur, « la plus récente gagne »
 * (règle b), et aucune saisie perdue (règle a) : chaque saisie est gardée et
 * mise en attente d'envoi.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AVANCE_D_HORLOGE_TOLEREE_MS, COLLECTIONS_CONNUES, estPlusRecente, lireLigne, PREMIERE_DATE_POSSIBLE, type Ligne } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire, type Lot, type Persistance } from '../src/donnees/magasin.ts';

const MAINTENANT = Date.UTC(2026, 11, 2, 7, 0);
const APPAREIL = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';

function ligne(modifs: Partial<Ligne> = {}): Ligne {
  return {
    collection: 'reglages',
    id: 'surface-m2.B1n',
    valeur: 110,
    efface: false,
    modifieLe: MAINTENANT,
    appareil: APPAREIL,
    appareilNom: 'téléphone',
    ...modifs,
  };
}

describe('lire une ligne venue d’ailleurs', () => {
  it('accepte une ligne bien formée', () => {
    assert.deepEqual(lireLigne(ligne(), MAINTENANT), ligne());
    assert.deepEqual(lireLigne(ligne({ efface: true, valeur: null }), MAINTENANT), ligne({ efface: true, valeur: null }));
    assert.deepEqual(COLLECTIONS_CONNUES, ['reglages', 'releves', 'pluies', 'previsions', 'arrosages', 'planning', 'coches', 'semaines', 'rappel-export', 'purge']);
  });

  it('refuse une collection, un identifiant ou une valeur inconnus ou invalides', () => {
    assert.equal(lireLigne(ligne({ collection: 'inconnue' }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ collection: 'toString' }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ id: 'surface-m2.Z9' }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ id: 'a b' }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ id: 'x'.repeat(101) }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ valeur: -1 }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ valeur: '110' }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ efface: true }), MAINTENANT), null, 'une ligne effacée ne garde pas de valeur');
    assert.equal(lireLigne({ ...ligne(), efface: 'non' }, MAINTENANT), null);
  });

  it('refuse une heure hors des bornes, un appareil mal nommé, ou autre chose qu’un objet', () => {
    assert.equal(lireLigne(ligne({ modifieLe: PREMIERE_DATE_POSSIBLE - 1 }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ modifieLe: MAINTENANT + AVANCE_D_HORLOGE_TOLEREE_MS + 1 }), MAINTENANT), null);
    assert.ok(lireLigne(ligne({ modifieLe: MAINTENANT + AVANCE_D_HORLOGE_TOLEREE_MS }), MAINTENANT));
    assert.equal(lireLigne(ligne({ modifieLe: MAINTENANT + 0.5 }), MAINTENANT), null);
    assert.equal(lireLigne(ligne({ appareil: 'court' }), MAINTENANT), null);
    assert.equal(lireLigne({ ...ligne(), appareilNom: 'tablette' }, MAINTENANT), null);
    for (const x of [null, 3, 'ligne', [ligne()]]) assert.equal(lireLigne(x, MAINTENANT), null);
  });
});

describe('la plus récente gagne, ligne par ligne (§ 7, règle b)', () => {
  it('la modification la plus tardive gagne', () => {
    const tot = ligne({ modifieLe: MAINTENANT });
    const tard = ligne({ modifieLe: MAINTENANT + 1, appareil: '00000000-0000-4000-8000-000000000000' });
    assert.ok(estPlusRecente(tard, tot));
    assert.ok(!estPlusRecente(tot, tard));
  });

  it('à la même milliseconde, tout le monde tranche pareil', () => {
    const a = ligne({ appareil: 'aaaaaaaa-0000-4000-8000-000000000000' });
    const b = ligne({ appareil: 'bbbbbbbb-0000-4000-8000-000000000000' });
    assert.ok(estPlusRecente(b, a));
    assert.ok(!estPlusRecente(a, b));
    assert.ok(!estPlusRecente(a, a), 'une ligne ne gagne pas sur elle-même');
  });
});

function horlogeReglable(depart = MAINTENANT) {
  let heure = depart;
  return { horloge: () => heure, regler: (h: number) => (heure = h) };
}

describe('la copie dans l’appareil', () => {
  it('tire un identifiant d’appareil une seule fois et le garde', async () => {
    const memoire = persistanceEnMemoire();
    const premier = await Magasin.ouvrir(memoire, 'téléphone', { nouvelIdentifiant: () => APPAREIL });
    assert.deepEqual(premier.appareil, { id: APPAREIL, nom: 'téléphone' });
    const second = await Magasin.ouvrir(memoire, 'téléphone', { nouvelIdentifiant: () => 'jamais-utilise-0000' });
    assert.equal(second.appareil.id, APPAREIL);
  });

  it('garde chaque saisie, la met en attente d’envoi, et la retrouve à la réouverture', async () => {
    const memoire = persistanceEnMemoire();
    const { horloge } = horlogeReglable();
    const magasin = await Magasin.ouvrir(memoire, 'ordinateur', { horloge, nouvelIdentifiant: () => APPAREIL });
    await magasin.modifier('reglages', 'mm-par-heure.aspersion.blocs', 6.5);
    await magasin.modifier('reglages', 'surface-m2.B1n', null);

    assert.equal(magasin.valeur('reglages', 'mm-par-heure.aspersion.blocs'), 6.5);
    assert.equal(magasin.valeur('reglages', 'surface-m2.B1n'), null, 'une surface vidée est inconnue, pas absente');
    assert.equal(magasin.valeur('reglages', 'surface-m2.B2n'), undefined, 'jamais écrite');
    assert.deepEqual(
      magasin.envoisEnAttente().map((l) => [l.id, l.valeur, l.appareilNom]),
      [
        ['mm-par-heure.aspersion.blocs', 6.5, 'ordinateur'],
        ['surface-m2.B1n', null, 'ordinateur'],
      ],
    );

    const rouvert = await Magasin.ouvrir(memoire, 'ordinateur');
    assert.equal(rouvert.valeur('reglages', 'mm-par-heure.aspersion.blocs'), 6.5);
    assert.equal(rouvert.envoisEnAttente().length, 2);
    assert.equal(rouvert.lignes('reglages').length, 2);
  });

  it('une saisie est toujours plus récente que la précédente, même si l’horloge recule', async () => {
    const { horloge, regler } = horlogeReglable();
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge, nouvelIdentifiant: () => APPAREIL });
    await magasin.modifier('reglages', 'dose-mm.goutte-a-goutte', 10);
    const premiere = magasin.ligne('reglages', 'dose-mm.goutte-a-goutte');
    await magasin.modifier('reglages', 'dose-mm.goutte-a-goutte', 12);
    regler(MAINTENANT - 60_000);
    await magasin.modifier('reglages', 'dose-mm.goutte-a-goutte', 14);
    const derniere = magasin.ligne('reglages', 'dose-mm.goutte-a-goutte');
    assert.ok(premiere && derniere);
    assert.equal(derniere.modifieLe, MAINTENANT + 2);
    assert.ok(estPlusRecente(derniere, premiere));
    assert.equal(magasin.envoisEnAttente().length, 1, 'une seule attente par ligne : la dernière saisie');
    assert.equal(magasin.envoisEnAttente()[0]?.valeur, 14);
  });

  it('un effacement est une saisie comme une autre', async () => {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => APPAREIL });
    await magasin.modifier('reglages', 'deux-lignes.B3', true);
    await magasin.effacer('reglages', 'deux-lignes.B3');
    assert.equal(magasin.valeur('reglages', 'deux-lignes.B3'), undefined);
    assert.equal(magasin.lignes('reglages').length, 0);
    assert.deepEqual(magasin.envoisEnAttente()[0]?.efface, true);
  });

  it('refuse une saisie invalide sans rien garder', async () => {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => APPAREIL });
    await assert.rejects(magasin.modifier('reglages', 'mm-par-heure.aspersion.blocs', 0));
    await assert.rejects(magasin.modifier('inconnue', 'x', 1));
    assert.equal(magasin.envoisEnAttente().length, 0);
    assert.equal(magasin.version, 0);
  });

  it('prévient l’écran à chaque changement, et seulement tant qu’il écoute', async () => {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => APPAREIL });
    let appels = 0;
    const arreter = magasin.ecouter(() => (appels += 1));
    await magasin.modifier('reglages', 'deux-lignes.B1', true);
    await magasin.ecrireEtat('derniere-visite', 'hier');
    arreter();
    await magasin.modifier('reglages', 'deux-lignes.B1', false);
    assert.equal(appels, 2);
    assert.equal(magasin.etat('derniere-visite'), 'hier');
  });

  it('dit en clair quand la mémoire de l’appareil refuse une écriture', async () => {
    const memoire = persistanceEnMemoire();
    const capricieuse: Persistance = {
      charger: () => memoire.charger(),
      ecrire: async (lot: Lot) => {
        if (lot.lignes?.length) throw new Error('QuotaExceededError');
        await memoire.ecrire(lot);
      },
    };
    const magasin = await Magasin.ouvrir(capricieuse, 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => APPAREIL });
    assert.equal(magasin.erreur, null);
    await magasin.modifier('reglages', 'deux-lignes.B1', true);
    assert.match(magasin.erreur ?? '', /n’a pas pu être gardée/);
  });
});

describe('ce que le serveur rend à l’appareil', () => {
  const AUTRE = 'a9e3d0c4-5b6f-4e1a-8c2d-3f4e5a6b7c8d';

  async function ouvrirAvec(memoire = persistanceEnMemoire()) {
    const magasin = await Magasin.ouvrir(memoire, 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => APPAREIL });
    return { magasin, memoire };
  }

  it('une ligne plus récente venue d’ailleurs remplace la copie et retire la saisie en attente', async () => {
    const { magasin, memoire } = await ouvrirAvec();
    await magasin.modifier('reglages', 'surface-m2.B1n', 110);
    const saisies = magasin.saisies;
    const recente = ligne({ modifieLe: MAINTENANT + 1, valeur: 120, appareil: AUTRE, appareilNom: 'ordinateur' });
    const remplacements = await magasin.appliquerDuServeur([recente], { 'synchro.curseur': 7 });
    assert.deepEqual(remplacements, [{ avant: ligne(), apres: recente }]);
    assert.equal(magasin.valeur('reglages', 'surface-m2.B1n'), 120);
    assert.deepEqual(magasin.envoisEnAttente(), []);
    assert.equal(magasin.saisies, saisies, 'une ligne venue du serveur n’est pas une saisie');
    assert.deepEqual(memoire.contenu(), { lignes: [recente], envois: [], etat: [['appareil', APPAREIL], ['synchro.curseur', 7]] }, 'écrit d’un coup');
  });

  it('une ligne plus ancienne venue d’ailleurs ne change rien', async () => {
    const { magasin } = await ouvrirAvec();
    await magasin.modifier('reglages', 'surface-m2.B1n', 110);
    const ancienne = ligne({ modifieLe: MAINTENANT - 1, valeur: 120, appareil: AUTRE, appareilNom: 'ordinateur' });
    assert.deepEqual(await magasin.appliquerDuServeur([ancienne]), []);
    assert.equal(magasin.valeur('reglages', 'surface-m2.B1n'), 110);
    assert.equal(magasin.envoisEnAttente().length, 1, 'la saisie, plus récente, partira');
  });

  it('ne signale pas un remplacement qui ne change rien, ni une ligne qui n’était pas d’ici', async () => {
    const { magasin } = await ouvrirAvec();
    await magasin.modifier('reglages', 'surface-m2.B1n', 110);
    const pareille = ligne({ modifieLe: MAINTENANT + 1, appareil: AUTRE, appareilNom: 'ordinateur' });
    assert.deepEqual(await magasin.appliquerDuServeur([pareille]), [], 'même valeur');
    const suivante = ligne({ modifieLe: MAINTENANT + 2, valeur: 130, appareil: AUTRE, appareilNom: 'ordinateur' });
    assert.deepEqual(await magasin.appliquerDuServeur([suivante]), [], 'la ligne remplacée venait déjà de l’ordinateur');
    assert.equal(magasin.valeur('reglages', 'surface-m2.B1n'), 130);
  });

  it('la pluie prévue que l’appli garde seule, remplacée par l’autre appareil, n’est pas annoncée ; une pluie notée l’est (D-021)', async () => {
    const { magasin } = await ouvrirAvec();
    await magasin.modifier('previsions', '2026-12-03', { mm: 2 });
    await magasin.modifier('pluies', '2026-12-01', { mm: 4.5, note: '' });
    const ailleurs = { modifieLe: MAINTENANT + 1, appareil: AUTRE, appareilNom: 'ordinateur' } as const;
    const prevue = ligne({ collection: 'previsions', id: '2026-12-03', valeur: { mm: 3 }, ...ailleurs });
    const notee = ligne({ collection: 'pluies', id: '2026-12-01', valeur: { mm: 5, note: '' }, ...ailleurs });
    const remplacements = await magasin.appliquerDuServeur([prevue, notee]);
    assert.deepEqual(
      remplacements.map((r) => [r.apres.collection, r.apres.id]),
      [['pluies', '2026-12-01']],
    );
    assert.deepEqual(magasin.valeur('previsions', '2026-12-03'), { mm: 3 }, 'remplacée quand même : la plus récente gagne');
    assert.deepEqual(magasin.envoisEnAttente(), []);
  });

  it('une saisie confirmée par le serveur quitte l’attente, sauf si elle a changé depuis l’envoi', async () => {
    const { magasin, memoire } = await ouvrirAvec();
    await magasin.modifier('reglages', 'surface-m2.B1n', 110);
    await magasin.modifier('reglages', 'surface-m2.B1s', 100);
    const envoyees = magasin.envoisEnAttente();
    await magasin.modifier('reglages', 'surface-m2.B1s', 105);
    await magasin.confirmerEnvois(envoyees);
    assert.deepEqual(
      magasin.envoisEnAttente().map((l) => [l.id, l.valeur]),
      [['surface-m2.B1s', 105]],
    );
    assert.equal(memoire.contenu().envois.length, 1);
  });

  it('base du serveur recréée : toutes les lignes repartent', async () => {
    const { magasin, memoire } = await ouvrirAvec();
    await magasin.appliquerDuServeur([ligne({ appareil: AUTRE, appareilNom: 'ordinateur' }), ligne({ id: 'surface-m2.B1s', appareil: AUTRE, appareilNom: 'ordinateur' })]);
    assert.deepEqual(magasin.envoisEnAttente(), []);
    await magasin.remettreToutEnAttente({ 'synchro.base': 'nouvelle', 'synchro.curseur': 0 });
    assert.equal(magasin.envoisEnAttente().length, 2);
    assert.equal(memoire.contenu().envois.length, 2);
    assert.equal(magasin.etat('synchro.base'), 'nouvelle');
  });
});
