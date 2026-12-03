/**
 * Les notifications côté appareil (src/donnees/notifications.ts, D-035) :
 * l'accord du navigateur, l'abonnement de l'appareil auprès du vrai serveur
 * (sur une base en mémoire), la notification d'essai reçue et déchiffrée
 * comme le ferait l'appareil, « Ne plus les recevoir ici », et ce que
 * l'écran dit quand le réseau ou le navigateur fait défaut.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { depuisBase64url } from '../src/donnees/base64url.ts';
import { Notifications, type AbonnementDuNavigateur, type Autorisation, type GestionnaireDAbonnements, type Navigateur } from '../src/donnees/notifications.ts';
import { transportDesNotifications } from '../src/donnees/transport.ts';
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
