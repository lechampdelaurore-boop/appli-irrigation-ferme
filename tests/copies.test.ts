/**
 * La sauvegarde automatique (cahier des charges, § 4.9 ; maquette version
 * 17 ; D-040) : les copies du serveur, sur une vraie base SQLite en mémoire,
 * ses adresses, et ce que l'appli en fait (« Sauvegarder maintenant »,
 * « Restaurer cette copie »), branchée sur ce serveur de test.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { avecLaNouvelle, lireLesCopies, restaurerLaCopie, sauvegarderMaintenant, type Copie, type RemiseEnPlace } from '../src/donnees/copies.ts';
import { LIGNES_PAR_ECHANGE, type Json, type Ligne } from '../src/donnees/lignes.ts';
import type { LigneSauvegardee } from '../src/donnees/sauvegarde.ts';
import type { EtatSynchro } from '../src/donnees/synchro.ts';
import { transportDesCopies, type TransportDesCopies } from '../src/donnees/transport.ts';
import { COPIES_GARDEES } from '../src/metier/copies.ts';
import { MILLISECONDES_PAR_HEURE, MILLISECONDES_PAR_JOUR, MILLISECONDES_PAR_MINUTE } from '../src/metier/temps.ts';
import { Copies } from '../serveur/copies.ts';
import { Registre, type Sql } from '../serveur/registre.ts';
import { ADRESSE, baseEnMemoire, serveurDeTest } from './ferme-de-test.ts';

const DEBUT = Date.UTC(2026, 11, 3, 22, 10);
const TELEPHONE = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const ORDINATEUR = 'a9e3d0c4-5b6f-4e1a-8c2d-3f4e5a6b7c8d';

function surface(zone: string, m2: number, modifs: Partial<Ligne> = {}): Ligne {
  return { collection: 'reglages', id: `surface-m2.${zone}`, valeur: m2, efface: false, modifieLe: DEBUT, appareil: TELEPHONE, appareilNom: 'téléphone', ...modifs };
}

function releve(id: string, indexM3: number, modifieLe = DEBUT): Ligne {
  const valeur: Json = { compteur: 'eau-potable', dateHeure: '2026-12-01T07:50', indexM3, remplace: false, ancienIndexM3: null, note: '' };
  return { collection: 'releves', id, valeur, efface: false, modifieLe, appareil: ORDINATEUR, appareilNom: 'ordinateur' };
}

/** Une ferme de test réduite à son registre et à ses copies ; `panne` fait échouer l'écriture des copies. */
function fermeDeCopies(horloge: () => number = () => DEBUT) {
  const { sql: base, enTransaction } = baseEnMemoire();
  const etat = { panne: false };
  const sql: Sql = {
    exec: (requete, ...parametres) => {
      if (etat.panne && requete.includes('INSERT INTO versions_copiees')) throw new Error('SQLITE_FULL: database or disk is full');
      return base.exec(requete, ...parametres);
    },
  };
  const registre = new Registre(sql, enTransaction, horloge);
  registre.preparer();
  const copies = new Copies(sql, enTransaction);
  copies.preparer();
  const compter = (table: string) => Number(sql.exec(`SELECT COUNT(*) AS n FROM ${table}`).toArray()[0]?.n);
  /** Les données d'une copie, comme l'appareil les lit : collection, identifiant, valeur. */
  const donnees = (numero: number) => {
    const lignes: Ligne[] = [];
    let depuis = 0;
    for (;;) {
      const paquet = copies.lignesDeLaCopie(numero, depuis);
      assert.ok(paquet, `la copie ${numero} est gardée`);
      lignes.push(...paquet.lignes);
      if (!paquet.suite) return lignes.map((l) => [l.collection, l.id, l.valeur]);
      depuis = paquet.curseur;
    }
  };
  return { registre, copies, etat, compter, donnees };
}

describe('la sauvegarde automatique, au serveur', () => {
  it('la première copie se fait au premier échange, avec toutes les données en place, pas les effacées', () => {
    const { registre, copies, donnees } = fermeDeCopies();
    copies.copierSiBesoin(DEBUT);
    assert.deepEqual(copies.liste(), [], 'aucune donnée encore : rien à copier');
    assert.deepEqual(copies.copier(DEBUT), { copie: null, nouvelle: false });
    registre.envoyer([surface('B1n', 110), surface('B1s', 103.125), surface('B2n', 120, { valeur: null, efface: true })]);
    assert.deepEqual(copies.liste(), []);
    copies.copierSiBesoin(DEBUT);
    assert.deepEqual(copies.liste(), [{ numero: 1, faiteLe: DEBUT, lignes: 2 }]);
    assert.deepEqual(donnees(1), [
      ['reglages', 'surface-m2.B1n', 110],
      ['reglages', 'surface-m2.B1s', 103.125],
    ]);
    const paquet = copies.lignesDeLaCopie(1, 0);
    assert.deepEqual(paquet?.lignes[0], surface('B1n', 110), 'chaque donnée avec son heure et son appareil, comme une réception');
  });

  it('une copie par semaine : aucune avant sept jours, puis au premier échange, si des données ont changé', () => {
    const { registre, copies } = fermeDeCopies();
    registre.envoyer([surface('B1n', 110)]);
    copies.copierSiBesoin(DEBUT);
    registre.envoyer([surface('B1n', 115, { modifieLe: DEBUT + MILLISECONDES_PAR_JOUR })]);
    copies.copierSiBesoin(DEBUT + 7 * MILLISECONDES_PAR_JOUR - MILLISECONDES_PAR_MINUTE);
    assert.equal(copies.liste().length, 1, 'pas avant une semaine');
    copies.copierSiBesoin(DEBUT + 7 * MILLISECONDES_PAR_JOUR);
    assert.deepEqual(
      copies.liste().map((c) => [c.numero, c.faiteLe]),
      [
        [2, DEBUT + 7 * MILLISECONDES_PAR_JOUR],
        [1, DEBUT],
      ],
    );
    copies.copierSiBesoin(DEBUT + 21 * MILLISECONDES_PAR_JOUR);
    assert.equal(copies.liste().length, 2, 'rien n’a changé depuis : la dernière copie garde déjà les données');
  });

  it('chaque copie garde les données de son heure, même changées ou effacées ensuite', () => {
    const { registre, copies, donnees } = fermeDeCopies();
    registre.envoyer([surface('B1n', 110), surface('B1s', 103.125), releve('p1', 1213.872)]);
    assert.equal(copies.copier(DEBUT).copie?.numero, 1);
    registre.envoyer([surface('B1n', 115, { modifieLe: DEBUT + 1 }), surface('B1s', 0, { valeur: null, efface: true, modifieLe: DEBUT + 1 }), surface('B3n', 120)]);
    assert.deepEqual(copies.copier(DEBUT + MILLISECONDES_PAR_HEURE), { copie: { numero: 2, faiteLe: DEBUT + MILLISECONDES_PAR_HEURE, lignes: 3 }, nouvelle: true });
    assert.deepEqual(donnees(1), [
      ['reglages', 'surface-m2.B1n', 110],
      ['reglages', 'surface-m2.B1s', 103.125],
      ['releves', 'p1', { compteur: 'eau-potable', dateHeure: '2026-12-01T07:50', indexM3: 1213.872, remplace: false, ancienIndexM3: null, note: '' }],
    ]);
    assert.deepEqual(donnees(2), [
      ['releves', 'p1', { compteur: 'eau-potable', dateHeure: '2026-12-01T07:50', indexM3: 1213.872, remplace: false, ancienIndexM3: null, note: '' }],
      ['reglages', 'surface-m2.B1n', 115],
      ['reglages', 'surface-m2.B3n', 120],
    ]);
  });

  it('« Sauvegarder maintenant » : une copie de plus ; si rien n’a changé, la dernière, sans rien écrire', () => {
    const { registre, copies, compter } = fermeDeCopies();
    registre.envoyer([surface('B1n', 110)]);
    const premiere = copies.copier(DEBUT);
    assert.deepEqual(premiere, { copie: { numero: 1, faiteLe: DEBUT, lignes: 1 }, nouvelle: true });
    const versions = compter('versions_copiees');
    assert.deepEqual(copies.copier(DEBUT + MILLISECONDES_PAR_MINUTE), { copie: premiere.copie, nouvelle: false });
    assert.equal(compter('versions_copiees'), versions);
    assert.equal(copies.liste().length, 1);
  });

  it('une copie n’écrit que ce qui a changé depuis la précédente', () => {
    const { registre, copies, compter } = fermeDeCopies();
    registre.envoyer(Array.from({ length: 300 }, (_, i) => releve(`r${i}`, i)));
    copies.copier(DEBUT);
    assert.equal(compter('versions_copiees'), 300);
    registre.envoyer([releve('r7', 1000, DEBUT + 1)]);
    copies.copier(DEBUT + MILLISECONDES_PAR_HEURE);
    assert.equal(compter('versions_copiees'), 301, 'une seule version de plus, pour la donnée changée');
  });

  it('les 8 dernières copies sont gardées ; les versions qu’aucune ne contient plus sont oubliées', () => {
    const { registre, copies, compter, donnees } = fermeDeCopies();
    registre.envoyer([surface('B1s', 103.125)]);
    for (let i = 1; i <= 10; i += 1) {
      registre.envoyer([surface('B1n', 100 + i, { modifieLe: DEBUT + i })]);
      copies.copier(DEBUT + i * MILLISECONDES_PAR_HEURE);
    }
    assert.deepEqual(
      copies.liste().map((c) => c.numero),
      [10, 9, 8, 7, 6, 5, 4, 3],
    );
    assert.equal(copies.liste().length, COPIES_GARDEES);
    assert.equal(copies.lignesDeLaCopie(2, 0), null, 'la copie 2 n’est plus gardée');
    assert.deepEqual(donnees(3), [
      ['reglages', 'surface-m2.B1s', 103.125],
      ['reglages', 'surface-m2.B1n', 103],
    ]);
    assert.equal(compter('versions_copiees'), 1 + COPIES_GARDEES, 'B1s une fois, et les 8 versions de B1n encore gardées');
  });

  it('les données d’une copie se lisent par paquets, comme une réception', () => {
    const { registre, copies } = fermeDeCopies();
    const nombre = LIGNES_PAR_ECHANGE + 10;
    for (let i = 0; i < nombre; i += LIGNES_PAR_ECHANGE) registre.envoyer(Array.from({ length: Math.min(LIGNES_PAR_ECHANGE, nombre - i) }, (_, j) => releve(`r${i + j}`, i + j)));
    assert.equal(copies.copier(DEBUT).copie?.lignes, nombre);
    const premier = copies.lignesDeLaCopie(1, 0);
    assert.equal(premier?.lignes.length, LIGNES_PAR_ECHANGE);
    assert.equal(premier?.suite, true);
    const second = copies.lignesDeLaCopie(1, premier?.curseur ?? 0);
    assert.equal(second?.lignes.length, 10);
    assert.equal(second?.suite, false);
    assert.equal(copies.lignesDeLaCopie(1, 0, 3)?.lignes.length, 3, 'un paquet plus petit, sur demande');
  });

  it('une copie ratée n’empêche pas l’échange, et n’est retentée qu’une heure plus tard', () => {
    const { registre, copies, etat, compter } = fermeDeCopies();
    registre.envoyer([surface('B1n', 110)]);
    etat.panne = true;
    assert.doesNotThrow(() => copies.copierSiBesoin(DEBUT));
    assert.deepEqual(copies.liste(), [], 'rien de gardé à moitié');
    assert.equal(compter('versions_copiees'), 0);
    etat.panne = false;
    copies.copierSiBesoin(DEBUT + 59 * MILLISECONDES_PAR_MINUTE);
    assert.deepEqual(copies.liste(), [], 'pas de nouvel essai avant une heure');
    copies.copierSiBesoin(DEBUT + MILLISECONDES_PAR_HEURE);
    assert.equal(copies.liste().length, 1);
  });
});

const ACCES = { access: { aud: 'essai' } };

async function lire(reponse: Response): Promise<[number, unknown]> {
  return [reponse.status, await reponse.json()];
}

describe('les adresses de la sauvegarde automatique', () => {
  it('le premier échange fait la première copie ; la liste, « maintenant » et une copie par paquets', async () => {
    const { recuperer } = serveurDeTest({ horloge: () => DEBUT });
    const poster = (chemin: string, corps: unknown) => recuperer(chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes')), [200, { copies: [] }]);
    assert.equal((await poster('/api/synchro/envoyer', { lignes: [surface('B1n', 110)] })).status, 200);
    assert.equal((await recuperer('/api/synchro/recevoir?depuis=0')).status, 200);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes')), [200, { copies: [{ numero: 1, faiteLe: DEBUT, lignes: 1 }] }]);
    assert.deepEqual(await lire(await poster('/api/sauvegardes/maintenant', {})), [200, { copie: { numero: 1, faiteLe: DEBUT, lignes: 1 }, nouvelle: false }]);
    await poster('/api/synchro/envoyer', { lignes: [surface('B1s', 103.125)] });
    assert.deepEqual(await lire(await poster('/api/sauvegardes/maintenant', {})), [200, { copie: { numero: 2, faiteLe: DEBUT, lignes: 2 }, nouvelle: true }]);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes/copie?numero=1&depuis=0')), [200, { lignes: [surface('B1n', 110)], curseur: 1, suite: false }]);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes/copie?numero=2')), [200, { lignes: [surface('B1n', 110), surface('B1s', 103.125)], curseur: 2, suite: false }]);
  });

  it('« Sauvegarder maintenant » sans aucune donnée encore : rien à copier', async () => {
    const { recuperer } = serveurDeTest({ horloge: () => DEBUT });
    const maintenant = await recuperer('/api/sauvegardes/maintenant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.deepEqual(await lire(maintenant), [200, { copie: null, nouvelle: false }]);
    assert.deepEqual(await sauvegarderMaintenant(transportDesCopies(recuperer), async () => 'a-jour'), {
      ok: false,
      message: 'Rien à copier pour l’instant : l’appli n’a encore aucune donnée.',
    });
  });

  it('refuse une demande mal formée, venue d’ailleurs ou sans connexion par code', async () => {
    const { serveur, env, recuperer } = serveurDeTest({ horloge: () => DEBUT });
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes/copie')), [400, { erreur: 'requete' }]);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes/copie?numero=0')), [400, { erreur: 'requete' }]);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes/copie?numero=1&depuis=-1')), [400, { erreur: 'requete' }]);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes/copie?numero=9')), [404, { erreur: 'introuvable' }]);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes/maintenant')), [405, { erreur: 'methode' }]);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes/maintenant', { method: 'POST', body: '{}' })), [415, { erreur: 'format' }]);
    assert.deepEqual(await lire(await recuperer('/api/sauvegardes', { headers: { 'Sec-Fetch-Site': 'cross-site' } })), [403, { erreur: 'origine' }]);
    assert.deepEqual(await lire(await serveur.repondre(new Request(new URL('/api/sauvegardes', ADRESSE)), env, {})), [503, { erreur: 'acces-a-regler' }]);
    assert.deepEqual(await lire(await serveur.repondre(new Request(new URL('/api/sauvegardes', ADRESSE)), {}, ACCES)), [503, { erreur: 'base-absente' }]);
  });
});

/** Une remise en place qui note ce qu'on lui demande. */
function remiseDeTest(etat: EtatSynchro, echoue = false): RemiseEnPlace & { remplacees: LigneSauvegardee[][]; echanges: number } {
  const remise = {
    remplacees: [] as LigneSauvegardee[][],
    echanges: 0,
    synchroniser: async () => {
      remise.echanges += 1;
      return etat;
    },
    remplacerTout: async (lignes: readonly LigneSauvegardee[]) => {
      if (echoue) throw new Error('IndexedDB fermée');
      remise.remplacees.push([...lignes]);
    },
  };
  return remise;
}

/** Une ferme de test avec deux copies (B1n seul, puis B1n et B1s), et le transport de l'appli branché dessus. */
async function appliAvecDeuxCopies(): Promise<{ transport: TransportDesCopies; copies: Copie[] }> {
  const { recuperer } = serveurDeTest({ horloge: () => DEBUT });
  const transport = transportDesCopies(recuperer);
  const poster = (lignes: Ligne[]) => recuperer('/api/synchro/envoyer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lignes }) });
  await poster([surface('B1n', 110)]);
  await recuperer('/api/synchro/recevoir');
  await poster([surface('B1s', 103.125)]);
  await transport.sauvegarder();
  return { transport, copies: await lireLesCopies(transport) };
}

describe('la sauvegarde automatique, dans l’appli', () => {
  it('lit les copies gardées, de la plus récente à la plus ancienne', async () => {
    const { copies } = await appliAvecDeuxCopies();
    assert.deepEqual(copies, [
      { numero: 2, faiteLe: DEBUT, lignes: 2 },
      { numero: 1, faiteLe: DEBUT, lignes: 1 },
    ]);
  });

  it('refuse une liste mal formée : le serveur n’a pas répondu comme prévu', async () => {
    const mauvaises: unknown[] = [null, {}, { copies: 'non' }, { copies: [{ numero: 0, faiteLe: DEBUT, lignes: 1 }] }, { copies: Array.from({ length: COPIES_GARDEES + 1 }, (_, i) => ({ numero: i + 1, faiteLe: DEBUT, lignes: 1 })) }];
    for (const reponse of mauvaises) {
      const transport: TransportDesCopies = { copies: async () => reponse, sauvegarder: async () => null, lignesDeLaCopie: async () => null };
      await assert.rejects(lireLesCopies(transport), (e: unknown) => (e as { raison?: string }).raison === 'erreur', JSON.stringify(reponse));
    }
  });

  it('« Sauvegarder maintenant » échange d’abord avec le serveur, pour que la copie contienne les saisies en attente', async () => {
    const { transport } = await appliAvecDeuxCopies();
    const ordre: string[] = [];
    const espion: TransportDesCopies = {
      ...transport,
      sauvegarder: () => {
        ordre.push('copie');
        return transport.sauvegarder();
      },
    };
    const demande = await sauvegarderMaintenant(espion, async () => {
      ordre.push('échange');
      return 'a-jour';
    });
    assert.deepEqual(ordre, ['échange', 'copie']);
    assert.deepEqual(demande, { ok: true, copie: { numero: 2, faiteLe: DEBUT, lignes: 2 }, nouvelle: false });
    assert.deepEqual(await sauvegarderMaintenant(espion, async () => 'hors-reseau'), {
      ok: false,
      message: 'Hors réseau : les copies sont sur le serveur. Réessayez une fois le réseau revenu.',
    });
    assert.deepEqual(ordre, ['échange', 'copie'], 'sans échange abouti, pas de copie');
  });

  it('la liste après « Sauvegarder maintenant » : la nouvelle en tête, 8 au plus', () => {
    const anciennes = Array.from({ length: COPIES_GARDEES }, (_, i) => ({ numero: COPIES_GARDEES - i, faiteLe: DEBUT, lignes: 1 }));
    const nouvelle = { numero: COPIES_GARDEES + 1, faiteLe: DEBUT + 1, lignes: 2 };
    assert.deepEqual(
      avecLaNouvelle(anciennes, nouvelle).map((c) => c.numero),
      [9, 8, 7, 6, 5, 4, 3, 2],
    );
    assert.deepEqual(avecLaNouvelle(anciennes, anciennes[0] as Copie), anciennes, 'rien n’a changé : la même liste');
  });

  it('« Restaurer cette copie » : toute la copie lue, puis l’échange, puis tout remplacé', async () => {
    const { transport, copies } = await appliAvecDeuxCopies();
    const remise = remiseDeTest('a-jour');
    const message = await restaurerLaCopie(transport, copies[1] as Copie, remise);
    assert.equal(message, 'C’est fait : les données de l’appli sont celles de cette copie. Elles partent au serveur, et l’autre appareil suivra.');
    assert.equal(remise.echanges, 1);
    assert.deepEqual(remise.remplacees, [[{ collection: 'reglages', id: 'surface-m2.B1n', valeur: 110 }]]);
  });

  it('rien ne change sans échange abouti, ni avec une copie incomplète ou abîmée', async () => {
    const { transport, copies } = await appliAvecDeuxCopies();
    const copie = copies[0] as Copie;
    for (const [etat, attendu] of [
      ['hors-reseau', 'Hors réseau : la copie attend le retour du réseau, pour remplacer aussi ce que l’autre appareil a noté. Rien n’a été changé.'],
      ['connexion', 'Connexion expirée : reconnectez-vous, puis restaurez de nouveau la copie. Rien n’a été changé.'],
      ['erreur', 'Le serveur n’a pas répondu : réessayez dans quelques minutes. Rien n’a été changé.'],
      ['serveur-absent', 'Le serveur n’a pas répondu : réessayez dans quelques minutes. Rien n’a été changé.'],
    ] as const) {
      const remise = remiseDeTest(etat);
      assert.equal(await restaurerLaCopie(transport, copie, remise), attendu);
      assert.deepEqual(remise.remplacees, [], etat);
    }
    const incomplete = { ...copie, lignes: copie.lignes + 1 };
    const abimee: TransportDesCopies = {
      ...transport,
      lignesDeLaCopie: async () => ({ lignes: [{ ...surface('B1n', 110), valeur: 'pas un nombre' }], curseur: 1, suite: false }),
    };
    const enBoucle: TransportDesCopies = { ...transport, lignesDeLaCopie: async () => ({ lignes: [], curseur: 0, suite: true }) };
    const enDouble: TransportDesCopies = { ...transport, lignesDeLaCopie: async () => ({ lignes: [surface('B1n', 110), surface('B1n', 111)], curseur: 2, suite: false }) };
    for (const [quoi, t, c] of [
      ['incomplète', transport, incomplete],
      ['abîmée', abimee, { ...copie, lignes: 1 }],
      ['qui ne finit pas', enBoucle, copie],
      ['en double', enDouble, { ...copie, lignes: 2 }],
    ] as const) {
      const remise = remiseDeTest('a-jour');
      assert.equal(await restaurerLaCopie(t, c, remise), 'Cette copie n’a pas pu être lue en entier : réessayez dans quelques minutes. Rien n’a été changé.', quoi);
      assert.equal(remise.echanges, 0, `${quoi} : pas même d’échange`);
    }
    const sansReseau: TransportDesCopies = { ...transport, lignesDeLaCopie: () => transportDesCopies(() => Promise.reject(new TypeError('Failed to fetch'))).lignesDeLaCopie(1, 0) };
    assert.equal(
      await restaurerLaCopie(sansReseau, copie, remiseDeTest('a-jour')),
      'Hors réseau : les copies sont sur le serveur. Réessayez une fois le réseau revenu. Rien n’a été changé.',
    );
    assert.equal(await restaurerLaCopie(transport, copie, remiseDeTest('a-jour', true)), 'La restauration n’a pas abouti : rechargez la page, puis réessayez.');
  });
});
