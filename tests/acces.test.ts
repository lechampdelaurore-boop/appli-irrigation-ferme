/**
 * La connexion par code, vue du serveur (D-036) : le jeton de Cloudflare
 * Access, vérifié par le serveur lui-même. De vraies clés RSA, créées pour
 * l'essai, signent les jetons ; un faux Access sert leurs parties publiques,
 * comme https://<équipe>.cloudflareaccess.com/cdn-cgi/access/certs. L'équipe
 * et l'étiquette sont inventées.
 */
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { versBase64url } from '../src/donnees/base64url.ts';
import { MILLISECONDES_PAR_HEURE, MILLISECONDES_PAR_MINUTE, MILLISECONDES_PAR_SECONDE } from '../src/metier/temps.ts';
import { lireLApplicationAccess, VerificateurDAcces } from '../serveur/acces.ts';
import { creerServeur, type Env } from '../serveur/api.ts';
import { ADRESSE, espaceDeFermes } from './ferme-de-test.ts';

const MAINTENANT = Date.UTC(2026, 11, 3, 21, 0);
const EQUIPE = 'https://ma-ferme.cloudflareaccess.com';
const AUD = '0123456789abcdef'.repeat(4);
const APPLICATION = { equipe: EQUIPE, aud: AUD };
const CERTS = `${EQUIPE}/cdn-cgi/access/certs`;

const enSecondes = (ms: number) => Math.floor(ms / MILLISECONDES_PAR_SECONDE);

type Cle = { kid: string; privee: CryptoKey; publique: Record<string, unknown> };

async function nouvelleCle(kid: string): Promise<Cle> {
  const paire = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const { n, e } = await crypto.subtle.exportKey('jwk', paire.publicKey);
  return { kid, privee: paire.privateKey, publique: { kid, kty: 'RSA', alg: 'RS256', use: 'sig', e, n } };
}

const enTexte = (objet: unknown) => versBase64url(new TextEncoder().encode(JSON.stringify(objet)));

/** Un jeton comme ceux d'Access : valable une journée, émis par l'équipe pour l'appli ; `undefined` retire une revendication. */
async function jeton(cle: Cle, revendications: Record<string, unknown> = {}, entete: Record<string, unknown> = {}, signataire: Cle = cle): Promise<string> {
  const debut = `${enTexte({ alg: 'RS256', kid: cle.kid, typ: 'JWT', ...entete })}.${enTexte({
    aud: [AUD],
    iss: EQUIPE,
    iat: enSecondes(MAINTENANT) - 60,
    nbf: enSecondes(MAINTENANT) - 60,
    exp: enSecondes(MAINTENANT + 24 * MILLISECONDES_PAR_HEURE),
    type: 'app',
    sub: 'personne-inventee',
    ...revendications,
  })}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', signataire.privee, new TextEncoder().encode(debut));
  return `${debut}.${versBase64url(new Uint8Array(signature))}`;
}

/** Un faux Access : ses clés publiques, ses pannes, et les lectures qu'on lui a demandées. */
function fauxAccess(cles: Cle[]) {
  const access = {
    cles,
    reponse: null as unknown,
    panne: 'aucune' as 'aucune' | 'reseau' | 'erreur',
    lectures: [] as string[],
    telecharger: async (adresse: string): Promise<Response> => {
      access.lectures.push(adresse);
      if (access.panne === 'reseau') throw new TypeError('réseau coupé');
      if (access.panne === 'erreur') return new Response('', { status: 500 });
      return Response.json(access.reponse ?? { keys: access.cles.map((cle) => cle.publique) });
    },
  };
  return access;
}

const parEntete = (j: string) => new Request(`${ADRESSE}/api/synchro/recevoir?depuis=0`, { headers: { 'Cf-Access-Jwt-Assertion': j } });
const parCookie = (j: string) => new Request(`${ADRESSE}/api/synchro/recevoir?depuis=0`, { headers: { Cookie: `theme=sombre; CF_Authorization=${j}; autre=1` } });

let A: Cle;
let B: Cle;
let C: Cle;

before(async () => {
  [A, B, C] = await Promise.all([nouvelleCle('cle-a'), nouvelleCle('cle-b'), nouvelleCle('cle-c')]);
});

describe('les secrets saisis par le porteur', () => {
  it('l’équipe s’accepte sous toutes les formes qu’on peut copier ; l’étiquette, en majuscules ou avec des espaces', () => {
    for (const equipe of [
      'ma-ferme',
      'ma-ferme.cloudflareaccess.com',
      'https://ma-ferme.cloudflareaccess.com',
      ' https://Ma-Ferme.cloudflareaccess.com/ ',
      'https://ma-ferme.cloudflareaccess.com/cdn-cgi/access/login/appli?kid=abc#haut',
      'ma-ferme.cloudflareaccess.com/cdn-cgi/access/certs',
    ]) {
      assert.deepEqual(lireLApplicationAccess({ TEAM_DOMAIN: equipe, POLICY_AUD: ` ${AUD.toUpperCase()}\n` }), APPLICATION, equipe);
    }
  });

  it('ce qui manque ou est mal écrit ne vaut rien : le serveur refusera tout', () => {
    const refuses: { TEAM_DOMAIN?: string; POLICY_AUD?: string }[] = [
      {},
      { TEAM_DOMAIN: 'ma-ferme' },
      { POLICY_AUD: AUD },
      { TEAM_DOMAIN: '', POLICY_AUD: AUD },
      { TEAM_DOMAIN: 'ma-ferme', POLICY_AUD: AUD.slice(1) },
      { TEAM_DOMAIN: 'ma-ferme', POLICY_AUD: `${AUD.slice(1)}g` },
      { TEAM_DOMAIN: 'ma ferme', POLICY_AUD: AUD },
      { TEAM_DOMAIN: '-ma-ferme', POLICY_AUD: AUD },
      { TEAM_DOMAIN: 'ma_ferme', POLICY_AUD: AUD },
      { TEAM_DOMAIN: 'pirate.exemple', POLICY_AUD: AUD },
      { TEAM_DOMAIN: 'ma-ferme.cloudflareaccess.com.pirate.exemple', POLICY_AUD: AUD },
      { TEAM_DOMAIN: 'https://quelqu-un@ma-ferme.cloudflareaccess.com', POLICY_AUD: AUD },
    ];
    for (const secrets of refuses) assert.equal(lireLApplicationAccess(secrets), null, JSON.stringify(secrets));
  });
});

describe('le jeton de la connexion par code', () => {
  it('admis : signé par une clé de l’équipe, pour l’appli, en cours ; dans l’en-tête d’Access comme dans le cookie', async () => {
    const access = fauxAccess([A, B]);
    const verificateur = new VerificateurDAcces(access.telecharger, () => MAINTENANT);
    assert.equal(await verificateur.verifier(parEntete(await jeton(A)), APPLICATION), 'admise');
    assert.equal(await verificateur.verifier(parCookie(await jeton(B)), APPLICATION), 'admise');
    assert.equal(await verificateur.verifier(parEntete(await jeton(A, { aud: AUD })), APPLICATION), 'admise', 'une seule audience, sans tableau');
    assert.equal(await verificateur.verifier(parEntete(await jeton(A, { aud: ['autre-appli', AUD] })), APPLICATION), 'admise');
    assert.equal(await verificateur.verifier(parEntete(await jeton(A, { nbf: undefined, iat: undefined })), APPLICATION), 'admise');
    const leger = enSecondes(MAINTENANT + 30 * MILLISECONDES_PAR_SECONDE);
    assert.equal(await verificateur.verifier(parEntete(await jeton(A, { nbf: leger, iat: leger })), APPLICATION), 'admise', 'horloge d’Access un peu en avance');
    assert.deepEqual(access.lectures, [CERTS], 'les clés n’ont été lues qu’une fois');
  });

  it('sans jeton : rien à vérifier, et les clés ne sont pas lues', async () => {
    const access = fauxAccess([A]);
    const verificateur = new VerificateurDAcces(access.telecharger, () => MAINTENANT);
    for (const requete of [new Request(ADRESSE), new Request(ADRESSE, { headers: { Cookie: 'theme=sombre; CF_Authorization=' } })]) {
      assert.equal(await verificateur.verifier(requete, APPLICATION), 'sans-jeton');
    }
    assert.deepEqual(access.lectures, []);
  });

  it('refusé : autre application, autre équipe, périmé, pas encore valable, mal signé ou retouché', async () => {
    const verificateur = new VerificateurDAcces(fauxAccess([A, B]).telecharger, () => MAINTENANT);
    const refuses: [string, string][] = [
      ['autre application', await jeton(A, { aud: ['fedcba9876543210'.repeat(4)] })],
      ['sans audience', await jeton(A, { aud: undefined })],
      ['autre équipe', await jeton(A, { iss: 'https://autre-ferme.cloudflareaccess.com' })],
      ['sans émetteur', await jeton(A, { iss: undefined })],
      ['périmé', await jeton(A, { exp: enSecondes(MAINTENANT) })],
      ['sans fin de validité', await jeton(A, { exp: undefined })],
      ['fin de validité en texte', await jeton(A, { exp: String(enSecondes(MAINTENANT) + 3600) })],
      ['pas encore valable', await jeton(A, { nbf: enSecondes(MAINTENANT + 2 * MILLISECONDES_PAR_MINUTE) })],
      ['émis dans le futur', await jeton(A, { iat: enSecondes(MAINTENANT + 2 * MILLISECONDES_PAR_MINUTE) })],
      ['signé par une autre clé', await jeton(A, {}, {}, B)],
    ];
    const [entete = '', , signature = ''] = (await jeton(A)).split('.');
    refuses.push(['retouché après signature', `${entete}.${enTexte({ aud: [AUD], iss: EQUIPE, exp: enSecondes(MAINTENANT) + 3600, sub: 'quelqu-un-d-autre' })}.${signature}`]);
    for (const [cas, j] of refuses) assert.equal(await verificateur.verifier(parEntete(j), APPLICATION), 'refusee', cas);
  });

  it('refusé sans même lire les clés : mal formé, trop long, ou signé autrement qu’en RS256', async () => {
    const access = fauxAccess([A]);
    const verificateur = new VerificateurDAcces(access.telecharger, () => MAINTENANT);
    const [, corps = '', signature = ''] = (await jeton(A)).split('.');
    const refuses: [string, string][] = [
      ['un mot', 'pas-un-jeton'],
      ['deux morceaux', 'abc.def'],
      ['quatre morceaux', `${await jeton(A)}.abc`],
      ['lettres interdites', '!!.??.**'],
      ['en-tête qui n’est pas un objet', `${enTexte(['RS256'])}.${corps}.${signature}`],
      ['corps qui n’est pas du JSON', `${enTexte({ alg: 'RS256', kid: A.kid })}.${versBase64url(new TextEncoder().encode('{pas du json'))}.${signature}`],
      ['sans algorithme', `${enTexte({ kid: A.kid })}.${corps}.${signature}`],
      ['algorithme « none »', await jeton(A, {}, { alg: 'none' })],
      ['algorithme HS256', await jeton(A, {}, { alg: 'HS256' })],
      ['sans identifiant de clé', await jeton(A, {}, { kid: '' })],
      ['identifiant de clé en nombre', await jeton(A, {}, { kid: 7 })],
      ['trop long', await jeton(A, { bourrage: 'x'.repeat(9000) })],
    ];
    for (const [cas, j] of refuses) assert.equal(await verificateur.verifier(parEntete(j), APPLICATION), 'refusee', cas);
    assert.deepEqual(access.lectures, []);
  });

  it('les clés : gardées une heure ; une clé inconnue (Access en change) les fait relire, au plus une fois par minute', async () => {
    const access = fauxAccess([A]);
    let maintenant = MAINTENANT;
    const verificateur = new VerificateurDAcces(access.telecharger, () => maintenant);
    const verifier = async (cle: Cle) => verificateur.verifier(parEntete(await jeton(cle)), APPLICATION);
    assert.equal(await verifier(A), 'admise');
    assert.equal(await verifier(B), 'refusee', 'clé inconnue, clés relues il y a moins d’une minute');
    assert.equal(access.lectures.length, 1);
    access.cles = [A, B];
    maintenant += MILLISECONDES_PAR_MINUTE;
    assert.equal(await verifier(B), 'admise', 'la nouvelle clé d’Access est lue');
    assert.equal(await verifier(A), 'admise');
    assert.equal(access.lectures.length, 2);
    maintenant += MILLISECONDES_PAR_MINUTE;
    assert.equal(await verifier(C), 'refusee');
    assert.equal(await verifier(C), 'refusee');
    assert.equal(access.lectures.length, 3, 'une seule relecture pour la clé inconnue');
    maintenant += MILLISECONDES_PAR_HEURE;
    assert.equal(await verifier(A), 'admise');
    assert.equal(access.lectures.length, 4, 'au bout d’une heure, les clés sont relues');
  });

  it('Access injoignable : refusé ; les clés déjà lues servent encore', async () => {
    const access = fauxAccess([A]);
    let maintenant = MAINTENANT;
    const verificateur = new VerificateurDAcces(access.telecharger, () => maintenant);
    const verifier = async (cle: Cle) => verificateur.verifier(parEntete(await jeton(cle)), APPLICATION);
    for (const panne of ['reseau', 'erreur'] as const) {
      access.panne = panne;
      assert.equal(await verifier(A), 'refusee', panne);
      maintenant += MILLISECONDES_PAR_MINUTE;
    }
    access.panne = 'aucune';
    assert.equal(await verifier(A), 'admise', 'l’appareil réessaie, Access répond');
    maintenant += 2 * MILLISECONDES_PAR_HEURE;
    access.panne = 'reseau';
    assert.equal(await verifier(A), 'admise', 'les clés d’avant servent encore');
    assert.equal(await verifier(B), 'refusee');
    maintenant += MILLISECONDES_PAR_MINUTE;
    access.panne = 'aucune';
    access.reponse = { pas: 'de clés' };
    assert.equal(await verifier(A), 'admise', 'une réponse sans clés n’efface pas celles d’avant');
    assert.equal(access.lectures.length, 5);
  });

  it('une seule lecture des clés à la fois, même pour des demandes qui arrivent ensemble, même si Access tarde', async () => {
    const access = fauxAccess([A, B]);
    let maintenant = MAINTENANT;
    const reponses: (() => void)[] = [];
    const lente = (adresse: string) => new Promise<Response>((rendre) => reponses.push(() => rendre(access.telecharger(adresse))));
    const verificateur = new VerificateurDAcces(lente, () => maintenant);
    const [jetonA, jetonB] = await Promise.all([jeton(A), jeton(B)]);
    const ensemble = [verificateur.verifier(parEntete(jetonA), APPLICATION), verificateur.verifier(parCookie(jetonB), APPLICATION)];
    maintenant += 2 * MILLISECONDES_PAR_MINUTE;
    const plusTard = verificateur.verifier(parEntete(jetonB), APPLICATION);
    assert.equal(reponses.length, 1, 'la lecture en cours sert à tous');
    for (const rendre of reponses) rendre();
    assert.deepEqual(await Promise.all([...ensemble, plusTard]), ['admise', 'admise', 'admise']);
    assert.deepEqual(access.lectures, [CERTS]);
  });

  it('seules comptent les clés RSA de signature ; une réponse qui n’est pas celle d’Access ne donne rien', async () => {
    const access = fauxAccess([]);
    let maintenant = MAINTENANT;
    const verificateur = new VerificateurDAcces(access.telecharger, () => maintenant);
    access.reponse = {
      keys: [
        'texte',
        { ...B.publique, kty: 'EC' },
        { ...B.publique, alg: 'RS384' },
        { ...B.publique, use: 'enc' },
        { ...B.publique, kid: 42 },
        { ...C.publique, n: 'pas-une-cle' },
        A.publique,
      ],
    };
    assert.equal(await verificateur.verifier(parEntete(await jeton(A)), APPLICATION), 'admise');
    assert.equal(await verificateur.verifier(parEntete(await jeton(B)), APPLICATION), 'refusee');
    assert.equal(await verificateur.verifier(parEntete(await jeton(C)), APPLICATION), 'refusee');
    const autre = new VerificateurDAcces(access.telecharger, () => maintenant);
    for (const reponse of [{ pas: 'de clés' }, { keys: 'A' }, []]) {
      access.reponse = reponse;
      assert.equal(await autre.verifier(parEntete(await jeton(A)), APPLICATION), 'refusee', JSON.stringify(reponse));
      maintenant += MILLISECONDES_PAR_MINUTE;
    }
  });
});

describe('le serveur, derrière la connexion par code', () => {
  it('ouvre la base à une demande admise ; sinon, la refuse et dit pourquoi en un mot', async () => {
    const access = fauxAccess([A]);
    const fermes = espaceDeFermes(() => MAINTENANT);
    const serveur = creerServeur({ horloge: () => MAINTENANT, telecharger: access.telecharger });
    const env: Env = { FERME: fermes, TEAM_DOMAIN: 'ma-ferme.cloudflareaccess.com', POLICY_AUD: AUD };
    const lire = async (requete: Request, autreEnv: Env = env): Promise<[number, unknown]> => {
      const reponse = await serveur.repondre(requete, autreEnv, {});
      return [reponse.status, await reponse.json()];
    };
    assert.deepEqual(await lire(new Request(`${ADRESSE}/api/synchro/recevoir?depuis=0`)), [403, { erreur: 'acces-absent' }]);
    assert.deepEqual(await lire(parEntete(await jeton(A, { aud: ['fedcba9876543210'.repeat(4)] }))), [403, { erreur: 'acces-refuse' }]);
    assert.deepEqual(await lire(parEntete(await jeton(A)), { FERME: fermes }), [503, { erreur: 'acces-a-regler' }], 'sans les secrets du porteur');
    assert.deepEqual(await lire(parEntete(await jeton(A)), { ...env, POLICY_AUD: 'à-copier' }), [503, { erreur: 'acces-a-regler' }], 'secret mal copié');
    assert.deepEqual(fermes.noms(), [], 'la base n’a pas été touchée');
    const [statut, corps] = await lire(parCookie(await jeton(A)));
    assert.equal(statut, 200);
    assert.deepEqual((corps as { lignes: unknown[] }).lignes, []);
    assert.deepEqual(fermes.noms(), ['ferme']);
    assert.deepEqual(access.lectures, [CERTS]);
  });
});
