/**
 * Les notifications côté appareil (src/donnees/notifications.ts, D-035) :
 * l'accord du navigateur, l'abonnement de l'appareil auprès du vrai serveur
 * (sur une base en mémoire), la notification d'essai reçue et déchiffrée
 * comme le ferait l'appareil, « Ne plus les recevoir ici », ce que
 * l'écran dit quand le réseau ou le navigateur fait défaut, et les alertes
 * déjà notifiées que l'appareil relit pour la pastille « notification
 * envoyée » (D-039).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { depuisBase64url } from '../src/donnees/base64url.ts';
import { Notifications, type AbonnementDuNavigateur, type Autorisation, type GestionnaireDAbonnements, type Navigateur } from '../src/donnees/notifications.ts';
import { EchecDEchange, transportDesNotifications, type TransportDesNotifications } from '../src/donnees/transport.ts';
import { NOTIFICATION_D_ESSAI } from '../src/metier/notifications.ts';
import type { Telecharger } from '../serveur/web-push.ts';
import { serveurDeTest } from './ferme-de-test.ts';
import { dechiffrer, nouvelAppareil, type AppareilDEssai } from './notifications-de-test.ts';

const MAINTENANT = Date.UTC(2026, 11, 1, 13, 5);

type FauxAbonnement = AbonnementDuNavigateur & { appareil: AppareilDEssai; cle: string };

type EtatDuNavigateur = { autorisation: Autorisation | null; reponse: Autorisation; abonnement: FauxAbonnement | null; souscriptions: number; demandes: number };

/**
 * Le navigateur de l'appareil : son autorisation, la réponse de la personne
 * à la demande d'accord, son abonnement ; `partage` : le même navigateur, vu
 * d'une autre ouverture de l'appli.
 */
function fauxNavigateur(depart: { autorisation?: Autorisation | null; reponse?: Autorisation; sansServiceWorker?: boolean } = {}, partage?: EtatDuNavigateur) {
  const etat: EtatDuNavigateur = partage ?? {
    autorisation: depart.autorisation === undefined ? 'default' : depart.autorisation,
    reponse: depart.reponse ?? 'granted',
    abonnement: null,
    souscriptions: 0,
    demandes: 0,
  };
  const gestionnaire: GestionnaireDAbonnements = {
    getSubscription: async () => etat.abonnement,
    subscribe: async ({ applicationServerKey }) => {
      const appareil = await nouvelAppareil();
      const cle = depuisBase64url(applicationServerKey);
      assert.ok(cle?.byteLength === 65, 'la clé de l’appli, telle que le navigateur l’attend');
      etat.souscriptions += 1;
      const endpoint = `https://fcm.googleapis.com/fcm/send/appareil-${etat.souscriptions}`;
      const abonnement: FauxAbonnement = {
        endpoint,
        cle: applicationServerKey,
        appareil,
        options: { applicationServerKey: cle.buffer },
        toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: appareil.p256dh, auth: appareil.auth } }),
        unsubscribe: async () => {
          if (etat.abonnement === abonnement) etat.abonnement = null;
          return true;
        },
      };
      etat.abonnement = abonnement;
      return abonnement;
    },
  };
  const navigateur: Navigateur = {
    autorisation: () => etat.autorisation,
    demanderLAutorisation: async () => {
      etat.demandes += 1;
      etat.autorisation = etat.reponse;
      return etat.reponse;
    },
    abonnements: async () => (depart.sansServiceWorker ? null : gestionnaire),
  };
  return { etat, navigateur };
}

/** Le vrai serveur, son faux service de notification, et l'appareil qui lui parle ; `reseau.coupe` : plus de réseau. */
function appareil(depart: Parameters<typeof fauxNavigateur>[0] = {}) {
  const recus: { adresse: string; corps: Uint8Array }[] = [];
  const telecharger: Telecharger = async (adresse, init) => {
    recus.push({ adresse, corps: init.body as Uint8Array });
    return new Response(null, { status: 201 });
  };
  const serveur = serveurDeTest({ horloge: () => MAINTENANT, ferme: { telecharger } });
  const reseau = { coupe: false };
  const recuperer = ((entree: RequestInfo | URL, init?: RequestInit) =>
    reseau.coupe ? Promise.reject(new TypeError('Failed to fetch')) : serveur.recuperer(entree, init)) as typeof fetch;
  const { etat, navigateur } = fauxNavigateur(depart);
  const notifications = new Notifications(navigateur, transportDesNotifications(recuperer));
  return { notifications, etat, recus, reseau, serveur };
}

describe('recevoir les notifications sur cet appareil', () => {
  it('au départ : éteintes, impossibles sans service worker ni notifications, ou bloquées par la personne', async () => {
    const eteintes = appareil();
    assert.equal(eteintes.notifications.etat, 'inconnu');
    await eteintes.notifications.verifier();
    assert.equal(eteintes.notifications.etat, 'eteintes');
    for (const [depart, attendu] of [
      [{ autorisation: null }, 'impossible'],
      [{ sansServiceWorker: true }, 'impossible'],
      [{ autorisation: 'denied' }, 'bloquees'],
    ] as const) {
      const a = appareil(depart);
      await a.notifications.verifier();
      assert.equal(a.notifications.etat, attendu, JSON.stringify(depart));
    }
  });

  it('« Recevoir les notifications » : l’accord, l’abonnement chez le serveur, puis la notification d’essai, reçue et lisible par cet appareil seul', async () => {
    const a = appareil();
    await a.notifications.verifier();
    await a.notifications.allumer();
    assert.equal(a.notifications.etat, 'allumees');
    assert.match(a.notifications.message ?? '', /^C’est fait : les alertes arriveront sur cet appareil, même appli fermée/);
    assert.equal(a.etat.demandes, 1);
    const { cle } = (await (await a.serveur.recuperer('/api/notifications/cle')).json()) as { cle: string };
    assert.equal(a.etat.abonnement?.cle, cle, 'abonné avec la clé du serveur');

    await a.notifications.essayer();
    assert.equal(a.notifications.message, 'Notification d’essai envoyée : elle arrive dans quelques secondes.');
    assert.equal(a.recus.length, 1);
    assert.equal(a.recus[0]?.adresse, a.etat.abonnement?.endpoint);
    assert.deepEqual(JSON.parse(await dechiffrer(a.recus[0]!.corps, a.etat.abonnement!.appareil)), NOTIFICATION_D_ESSAI);
  });

  it('sans l’accord de la personne : bloquées si elle refuse, éteintes si elle ferme la demande', async () => {
    const refus = appareil({ reponse: 'denied' });
    await refus.notifications.allumer();
    assert.equal(refus.notifications.etat, 'bloquees');
    assert.equal(refus.etat.souscriptions, 0);
    const fermee = appareil({ reponse: 'default' });
    await fermee.notifications.allumer();
    assert.equal(fermee.notifications.etat, 'eteintes');
    assert.equal(fermee.notifications.message, 'Le navigateur n’a pas reçu votre accord : les notifications restent éteintes sur cet appareil.');
  });

  it('sans réseau : rien n’est allumé à moitié, et l’écran dit pourquoi', async () => {
    const a = appareil();
    await a.notifications.verifier();
    a.reseau.coupe = true;
    await a.notifications.allumer();
    assert.equal(a.notifications.etat, 'eteintes');
    assert.equal(a.notifications.message, 'Hors réseau : réessayez une fois le réseau revenu.');
    assert.equal(a.etat.abonnement, null);
    assert.equal(a.notifications.occupe, false);
  });

  it('un seul geste à la fois : deux touchers rapides ne font qu’un abonnement', async () => {
    const a = appareil();
    await Promise.all([a.notifications.allumer(), a.notifications.allumer()]);
    assert.equal(a.etat.souscriptions, 1);
    assert.equal(a.etat.demandes, 1);
  });
});

describe('« Ne plus les recevoir ici », et l’appareil retrouvé par le serveur', () => {
  it('« Ne plus les recevoir ici » : le serveur oublie l’appareil, le navigateur aussi', async () => {
    const a = appareil();
    await a.notifications.allumer();
    const adresse = a.etat.abonnement!.endpoint;
    await a.notifications.eteindre();
    assert.equal(a.notifications.etat, 'eteintes');
    assert.equal(a.etat.abonnement, null);
    const essai = await a.serveur.recuperer('/api/notifications/essai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adresse }) });
    assert.deepEqual(await essai.json(), { envoyee: false });
    assert.equal(a.recus.length, 0);
  });

  it('« Ne plus les recevoir ici » marche aussi sans réseau', async () => {
    const a = appareil();
    await a.notifications.allumer();
    a.reseau.coupe = true;
    await a.notifications.eteindre();
    assert.equal(a.notifications.etat, 'eteintes');
    assert.equal(a.etat.abonnement, null);
  });

  it('« Ne plus les recevoir ici » tout de suite à l’ouverture : le rappel de l’abonnement passe d’abord, et le serveur oublie bien l’appareil', async () => {
    const a = appareil();
    await a.notifications.allumer();
    const adresse = a.etat.abonnement!.endpoint;
    // À l'ouverture suivante, le rappel de l'abonnement tarde à arriver au serveur.
    const vrai = transportDesNotifications(a.serveur.recuperer);
    const ordre: string[] = [];
    let rappelParti: () => void = () => undefined;
    const parti = new Promise<void>((fini) => {
      rappelParti = fini;
    });
    let laisserPasser: () => void = () => undefined;
    const retenu = new Promise<void>((fini) => {
      laisserPasser = fini;
    });
    const transport: TransportDesNotifications = {
      ...vrai,
      abonner: async (abonnement) => {
        rappelParti();
        await retenu;
        ordre.push('abonner');
        return vrai.abonner(abonnement);
      },
      desabonner: (adresseOubliee) => {
        ordre.push('desabonner');
        return vrai.desabonner(adresseOubliee);
      },
    };
    const ouverture = new Notifications(fauxNavigateur({}, a.etat).navigateur, transport);
    const verification = ouverture.verifier();
    await parti;
    const extinction = ouverture.eteindre();
    await new Promise((fini) => setImmediate(fini));
    assert.deepEqual(ordre, [], 'l’oubli attend le rappel parti avant lui');
    laisserPasser();
    await Promise.all([verification, extinction]);
    assert.deepEqual(ordre, ['abonner', 'desabonner']);
    assert.equal(ouverture.etat, 'eteintes');
    assert.equal(a.etat.abonnement, null);
    const essai = await a.serveur.recuperer('/api/notifications/essai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adresse }) });
    assert.deepEqual(await essai.json(), { envoyee: false });
  });

  it('à l’ouverture de l’appli, l’abonnement est rappelé au serveur, qui a pu le perdre', async () => {
    const a = appareil();
    await a.notifications.allumer();
    // La base du serveur perdue et refaite : sa clé change, il ne connaît plus l'appareil.
    a.serveur.fermes.recreer('ferme');
    const ancien = a.etat.abonnement!;
    const autreOuverture = new Notifications(fauxNavigateur({}, a.etat).navigateur, transportDesNotifications(a.serveur.recuperer));
    await autreOuverture.verifier();
    assert.equal(autreOuverture.etat, 'allumees');
    assert.notEqual(a.etat.abonnement, ancien, 'réabonné avec la nouvelle clé');
    await autreOuverture.essayer();
    assert.equal(autreOuverture.message, 'Notification d’essai envoyée : elle arrive dans quelques secondes.');
    assert.equal(a.recus.at(-1)?.adresse, a.etat.abonnement?.endpoint);
  });

  it('l’essai d’un appareil que le serveur a oublié le lui redonne, puis part', async () => {
    const a = appareil();
    await a.notifications.allumer();
    const adresse = a.etat.abonnement!.endpoint;
    await a.serveur.recuperer('/api/notifications/desabonnement', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adresse }) });
    await a.notifications.essayer();
    assert.equal(a.notifications.message, 'Notification d’essai envoyée : elle arrive dans quelques secondes.');
    assert.equal(a.recus.length, 1);
  });
});

/** Un appareil dont le serveur rend, à chaque relecture, la réponse suivante ; `lectures` : combien de fois il a été interrogé. */
function appareilQuiRelit(reponses: (() => Promise<unknown>)[]) {
  const inutile = () => Promise.reject(new Error('inutile ici'));
  const compte = { lectures: 0 };
  const transport: TransportDesNotifications = {
    cle: inutile,
    abonner: inutile,
    desabonner: inutile,
    essayer: inutile,
    envoyees: () => {
      compte.lectures += 1;
      return reponses.shift()?.() ?? inutile();
    },
  };
  return { notifications: new Notifications(fauxNavigateur().navigateur, transport), compte };
}

const rend = (reponse: unknown) => () => Promise.resolve(reponse);
const echoue = (raison: ConstructorParameters<typeof EchecDEchange>[0]) => () => Promise.reject(new EchecDEchange(raison));

describe('les alertes déjà notifiées, pour la pastille « notification envoyée » (D-039)', () => {
  it('vides tant que le serveur ne l’a pas dit ; l’écran n’est prévenu que quand elles changent', async () => {
    const a = appareilQuiRelit([
      rend({ envoyees: ['gel-2026-12-02'] }),
      rend({ envoyees: ['gel-2026-12-02'] }),
      rend({ envoyees: ['gel-2026-12-02', 'rafales-2026-12-03'] }),
      rend({ envoyees: [] }),
    ]);
    let prevenu = 0;
    a.notifications.ecouter(() => (prevenu += 1));
    assert.deepEqual([...a.notifications.envoyees], []);
    await a.notifications.relireLesEnvoyees();
    assert.deepEqual([...a.notifications.envoyees], ['gel-2026-12-02']);
    assert.equal(prevenu, 1);
    await a.notifications.relireLesEnvoyees();
    assert.equal(prevenu, 1, 'la même réponse : rien à redessiner');
    await a.notifications.relireLesEnvoyees();
    assert.deepEqual([...a.notifications.envoyees].sort(), ['gel-2026-12-02', 'rafales-2026-12-03']);
    assert.equal(prevenu, 2);
    await a.notifications.relireLesEnvoyees();
    assert.deepEqual([...a.notifications.envoyees], [], 'le serveur les a oubliées : la pastille s’en va');
    assert.equal(prevenu, 3);
  });

  it('sans réseau, connexion expirée, serveur absent ou réponse qui n’est pas la sienne : rien ne change', async () => {
    const malFormees: unknown[] = [
      null,
      'gel-2026-12-02',
      {},
      { envoyees: 'gel-2026-12-02' },
      { envoyees: [42] },
      { envoyees: ['<b>gel</b>-2026-12-02'] },
      { envoyees: ['gel-02/12/2026'] },
      { envoyees: Array.from({ length: 101 }, (_, i) => `gel-2026-12-${String((i % 28) + 1).padStart(2, '0')}`) },
    ];
    const a = appareilQuiRelit([
      rend({ envoyees: ['purge-2026-12-02'] }),
      echoue('hors-reseau'),
      echoue('connexion'),
      echoue('serveur-absent'),
      echoue('erreur'),
      () => Promise.reject(new TypeError('Failed to fetch')),
      ...malFormees.map(rend),
    ]);
    await a.notifications.relireLesEnvoyees();
    const version = a.notifications.version;
    for (let i = 0; i < 5 + malFormees.length; i += 1) await a.notifications.relireLesEnvoyees();
    assert.equal(a.compte.lectures, 6 + malFormees.length);
    assert.deepEqual([...a.notifications.envoyees], ['purge-2026-12-02'], 'la dernière parole du serveur reste');
    assert.equal(a.notifications.version, version, 'l’écran n’a pas été dérangé');
  });

  it('une relecture à la fois : deux demandes rapprochées n’interrogent le serveur qu’une fois', async () => {
    let repondre: (reponse: unknown) => void = () => undefined;
    const a = appareilQuiRelit([() => new Promise((ok) => (repondre = ok)), rend({ envoyees: ['rafales-2026-12-03'] })]);
    const premiere = a.notifications.relireLesEnvoyees();
    const seconde = a.notifications.relireLesEnvoyees();
    repondre({ envoyees: ['gel-2026-12-02'] });
    await Promise.all([premiere, seconde]);
    assert.equal(a.compte.lectures, 1);
    assert.deepEqual([...a.notifications.envoyees], ['gel-2026-12-02']);
    await a.notifications.relireLesEnvoyees();
    assert.equal(a.compte.lectures, 2, 'la suivante repart, une fois la première finie');
    assert.deepEqual([...a.notifications.envoyees], ['rafales-2026-12-03']);
  });
});
