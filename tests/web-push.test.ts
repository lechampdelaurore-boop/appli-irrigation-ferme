/**
 * Les notifications « Web Push » (serveur/web-push.ts, D-035) : le
 * chiffrement contre l'exemple publié par la RFC 8291 (annexe A), la
 * signature VAPID vérifiée (RFC 8292), les adresses permises et la lecture
 * des réponses du service de notification.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { depuisBase64url, versBase64url } from '../src/donnees/base64url.ts';
import {
  chiffrer,
  enTeteVapid,
  envoyerUneNotification,
  estAdresseDeNotification,
  estUneClePublique,
  lireCleDeSignature,
  lireLAbonnement,
  nouvelleCleDeSignature,
  type Envoi,
} from '../serveur/web-push.ts';
import { appareilDeLaRfc, dechiffrer, nouvelAppareil } from './notifications-de-test.ts';

/**
 * L'exemple de la RFC 8291, annexe A : des valeurs publiées par l'IETF pour
 * vérifier un chiffrement, qui ne protègent rien (aucune clé de la ferme).
 */
const RFC = {
  message: 'When I grow up, I want to be a watermelon',
  publiqueDuServeur: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  priveeDuServeur: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  publiqueDeLAppareil: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  priveeDeLAppareil: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  secret: 'BTBZMqHH6r4Tts7J_aSIgg',
  sel: 'DGv6ra1nlYgDCS1FRnbzlw',
  corps:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6Tlz' +
    'AC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

const octets = (texte: string) => {
  const lus = depuisBase64url(texte);
  if (!lus) throw new Error(`base64url illisible : ${texte}`);
  return lus;
};

async function paireDuServeurDeLaRfc(): Promise<CryptoKeyPair> {
  const publique = octets(RFC.publiqueDuServeur);
  const jwk: JsonWebKey = { kty: 'EC', crv: 'P-256', d: RFC.priveeDuServeur, x: versBase64url(publique.slice(1, 33)), y: versBase64url(publique.slice(33)) };
  const ecdh = { name: 'ECDH', namedCurve: 'P-256' } as const;
  return {
    privateKey: await crypto.subtle.importKey('jwk', jwk, ecdh, false, ['deriveBits']),
    publicKey: await crypto.subtle.importKey('raw', publique, ecdh, true, []),
  };
}

const FCM = 'https://fcm.googleapis.com/fcm/send/abc123:APA91bExemple';
const MAINTENANT = Date.UTC(2026, 11, 1, 13, 5);

describe('le chiffrement des notifications (RFC 8291)', () => {
  it('rend exactement le message chiffré de l’exemple de la RFC 8291', async () => {
    const corps = await chiffrer(new TextEncoder().encode(RFC.message), { p256dh: RFC.publiqueDeLAppareil, auth: RFC.secret }, { paire: await paireDuServeurDeLaRfc(), sel: octets(RFC.sel) });
    assert.equal(versBase64url(corps), RFC.corps);
  });

  it('l’appareil de la RFC relit l’exemple, et tout message chiffré pour lui', async () => {
    const appareil = await appareilDeLaRfc(RFC.publiqueDeLAppareil, RFC.priveeDeLAppareil, RFC.secret);
    assert.equal(await dechiffrer(octets(RFC.corps), appareil), RFC.message);
    const message = 'Gel demain : −0,6 °C. Tomate à protéger.';
    assert.equal(await dechiffrer(await chiffrer(new TextEncoder().encode(message), appareil), appareil), message);
  });

  it('chaque message a sa clé et son sel : deux envois du même texte ne se ressemblent pas', async () => {
    const appareil = await nouvelAppareil();
    const message = new TextEncoder().encode('Rafales vendredi 4');
    const [a, b] = [await chiffrer(message, appareil), await chiffrer(message, appareil)];
    assert.notEqual(versBase64url(a), versBase64url(b));
    assert.equal(a.length, 16 + 4 + 1 + 65 + message.length + 1 + 16, 'en-tête, message, délimiteur et sceau');
    assert.equal(await dechiffrer(b, await nouvelAppareil()).catch(() => 'refusé'), 'refusé', 'un autre appareil ne le lit pas');
  });

  it('refuse un message trop long pour un seul enregistrement', async () => {
    await assert.rejects(chiffrer(new Uint8Array(4080), await nouvelAppareil()), RangeError);
    await chiffrer(new Uint8Array(4079), await nouvelAppareil());
  });
});

describe('la signature des envois (RFC 8292)', () => {
  it('la clé de l’appli se garde (JWK) et se relit ; sa moitié publique est un point P-256 non compressé', async () => {
    const gardee = await nouvelleCleDeSignature();
    const cle = await lireCleDeSignature(JSON.parse(JSON.stringify(gardee)) as JsonWebKey);
    assert.equal(cle.publique.length, 65);
    assert.equal(cle.publique[0], 4);
    await assert.rejects(lireCleDeSignature({ ...gardee, x: 'court' }), TypeError);
  });

  it('un jeton ES256 vérifiable, pour le seul service visé, valable 12 heures, avec le dépôt pour contact', async () => {
    const cle = await lireCleDeSignature(await nouvelleCleDeSignature());
    const entete = await enTeteVapid(FCM, cle, 'https://github.com/lechampdelaurore-boop/appli-irrigation-ferme', MAINTENANT);
    const trouve = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(entete);
    assert.ok(trouve, entete);
    const [, enTeteJwt = '', contenu = '', signature = '', k = ''] = trouve;
    assert.deepEqual(JSON.parse(new TextDecoder().decode(octets(enTeteJwt))), { typ: 'JWT', alg: 'ES256' });
    assert.deepEqual(JSON.parse(new TextDecoder().decode(octets(contenu))), {
      aud: 'https://fcm.googleapis.com',
      exp: MAINTENANT / 1000 + 12 * 3600,
      sub: 'https://github.com/lechampdelaurore-boop/appli-irrigation-ferme',
    });
    assert.equal(k, versBase64url(cle.publique));
    const verification = await crypto.subtle.importKey('raw', octets(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const signe = new TextEncoder().encode(`${enTeteJwt}.${contenu}`);
    assert.equal(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verification, octets(signature), signe), true);
  });
});

describe('les abonnements permis', () => {
  const cles = { p256dh: RFC.publiqueDeLAppareil, auth: RFC.secret };

  it('les services de notification des navigateurs, en https, sans rien d’autre', () => {
    for (const adresse of [FCM, 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/Qx', 'https://wns2-par02p.notify.windows.com/w/?token=x']) {
      assert.equal(estAdresseDeNotification(adresse, false), true, adresse);
    }
    for (const adresse of [
      'http://fcm.googleapis.com/fcm/send/x',
      'https://fcm.googleapis.com:8443/fcm/send/x',
      'https://moi@fcm.googleapis.com/fcm/send/x',
      'https://fcm.googleapis.com.exemple.fr/x',
      'https://exemple.fr/fcm.googleapis.com',
      'http://127.0.0.1:9999/pousser/x',
      `https://fcm.googleapis.com/${'x'.repeat(1000)}`,
      'pas une adresse',
      42,
    ]) {
      assert.equal(estAdresseDeNotification(adresse, false), false, String(adresse).slice(0, 60));
    }
  });

  it('un faux service sur cette machine, en essai local seulement', () => {
    assert.equal(estAdresseDeNotification('http://127.0.0.1:9999/pousser/x', true), true);
    assert.equal(estAdresseDeNotification('http://localhost:9999/pousser/x', true), false);
  });

  it('lit l’abonnement tel que le navigateur le donne, et refuse des clés mal formées', () => {
    assert.deepEqual(lireLAbonnement({ endpoint: FCM, expirationTime: null, keys: cles }, false), { adresse: FCM, ...cles });
    const p256dhSansMarque = versBase64url(new Uint8Array(65).fill(7));
    for (const abonnement of [
      null,
      { endpoint: FCM },
      { endpoint: FCM, keys: { ...cles, p256dh: p256dhSansMarque } },
      { endpoint: FCM, keys: { ...cles, p256dh: RFC.publiqueDeLAppareil.slice(0, 40) } },
      { endpoint: FCM, keys: { ...cles, auth: 'trop-court' } },
      { endpoint: FCM, keys: { ...cles, auth: 'pas+du/base64url' } },
      { endpoint: 'https://exemple.fr/x', keys: cles },
    ]) {
      assert.equal(lireLAbonnement(abonnement, false), null, JSON.stringify(abonnement));
    }
  });

  it('une clé d’appareil doit être un point de la courbe', async () => {
    assert.equal(await estUneClePublique(RFC.publiqueDeLAppareil), true);
    const horsCourbe = new Uint8Array(65).fill(1);
    horsCourbe[0] = 4;
    assert.equal(await estUneClePublique(versBase64url(horsCourbe)), false);
  });
});

describe('un envoi au service de notification', () => {
  async function envoiDEssai(statut: number | 'panne') {
    const demandes: { adresse: string; init: RequestInit }[] = [];
    const envoi: Envoi = {
      cle: await lireCleDeSignature(await nouvelleCleDeSignature()),
      contact: 'https://github.com/lechampdelaurore-boop/appli-irrigation-ferme',
      maintenant: MAINTENANT,
      garde: 43200,
      sujet: 'gel-2026-12-01',
      telecharger: async (adresse, init) => {
        demandes.push({ adresse, init });
        if (statut === 'panne') throw new TypeError('fetch failed');
        return new Response(null, { status: statut });
      },
      essai: false,
    };
    return { envoi, demandes };
  }

  it('envoie le message chiffré, signé, à garder 12 heures, urgent, avec son sujet', async () => {
    const appareil = await nouvelAppareil();
    const { envoi, demandes } = await envoiDEssai(201);
    const issue = await envoyerUneNotification({ adresse: FCM, p256dh: appareil.p256dh, auth: appareil.auth }, new TextEncoder().encode('{"texte":"Gel"}'), envoi);
    assert.equal(issue, 'remise');
    const [demande] = demandes;
    assert.ok(demande);
    assert.equal(demande.adresse, FCM);
    assert.equal(demande.init.method, 'POST');
    const entetes = new Headers(demande.init.headers);
    assert.equal(entetes.get('Content-Encoding'), 'aes128gcm');
    assert.equal(entetes.get('TTL'), '43200');
    assert.equal(entetes.get('Urgency'), 'high');
    assert.equal(entetes.get('Topic'), 'gel-2026-12-01');
    assert.match(entetes.get('Authorization') ?? '', /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]{87}$/);
    assert.equal(await dechiffrer(demande.init.body as Uint8Array, appareil), '{"texte":"Gel"}');
  });

  it('un abonnement disparu ou pris avec une autre clé est perdu ; le reste est à refaire', async () => {
    const appareil = await nouvelAppareil();
    const abonnement = { adresse: FCM, p256dh: appareil.p256dh, auth: appareil.auth };
    const message = new TextEncoder().encode('{}');
    for (const [statut, issue] of [
      [202, 'remise'],
      [404, 'abonnement-perdu'],
      [410, 'abonnement-perdu'],
      [403, 'abonnement-perdu'],
      [401, 'abonnement-perdu'],
      [400, 'a-refaire'],
      [429, 'a-refaire'],
      [503, 'a-refaire'],
      ['panne', 'a-refaire'],
    ] as const) {
      const { envoi } = await envoiDEssai(statut);
      assert.equal(await envoyerUneNotification(abonnement, message, envoi), issue, String(statut));
    }
  });

  it('n’appelle jamais une adresse qui n’est pas celle d’un service de notification', async () => {
    const appareil = await nouvelAppareil();
    const { envoi, demandes } = await envoiDEssai(201);
    const issue = await envoyerUneNotification({ adresse: 'https://exemple.fr/x', p256dh: appareil.p256dh, auth: appareil.auth }, new Uint8Array(1), envoi);
    assert.equal(issue, 'abonnement-perdu');
    assert.deepEqual(demandes, []);
  });
});
