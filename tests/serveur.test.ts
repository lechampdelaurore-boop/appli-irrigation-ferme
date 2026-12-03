/**
 * Le serveur (cahier des charges, § 7 et § 7 quater) : le registre des
 * lignes, sur une vraie base SQLite en mémoire, puis chaque adresse et chaque
 * garde du serveur, comme Cloudflare les appellera.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AVANCE_D_HORLOGE_TOLEREE_MS, LIGNES_PAR_ECHANGE, PREMIERE_DATE_POSSIBLE, type Ligne } from '../src/donnees/lignes.ts';
import { MILLISECONDES_PAR_MINUTE } from '../src/metier/temps.ts';
import { creerServeur, type Env, type FermeDistante } from '../serveur/api.ts';
import { Registre } from '../serveur/registre.ts';
import { ADRESSE, baseEnMemoire, espaceDeFermes, nouveauRegistre, serveurDeTest } from './ferme-de-test.ts';

const MAINTENANT = Date.UTC(2026, 11, 2, 7, 0);
const TELEPHONE = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const ORDINATEUR = 'a9e3d0c4-5b6f-4e1a-8c2d-3f4e5a6b7c8d';

function ligne(modifs: Partial<Ligne> = {}): Ligne {
  return {
    collection: 'reglages',
    id: 'surface-m2.B1n',
    valeur: 110,
    efface: false,
    modifieLe: MAINTENANT,
    appareil: TELEPHONE,
    appareilNom: 'téléphone',
    ...modifs,
  };
}

describe('le registre du serveur', () => {
  it('prépare ses tables une fois, et garde l’identifiant de sa base', () => {
    const { sql, enTransaction } = baseEnMemoire();
    const registre = new Registre(sql, enTransaction, () => MAINTENANT);
    assert.throws(() => registre.base(), 'pas de base avant la préparation');
    registre.preparer(() => 'base-1');
    registre.preparer(() => 'base-2');
    assert.equal(registre.base(), 'base-1');
  });

  it('garde une ligne nouvelle, et la rend avec l’identifiant de la base', () => {
    const registre = nouveauRegistre(() => MAINTENANT, 'base-1');
    assert.deepEqual(registre.envoyer([ligne()]), { refus: [], invalides: [] });
    assert.deepEqual(registre.recevoir(0), { base: 'base-1', lignes: [ligne()], curseur: 1, suite: false });
  });

  it('la plus récente gagne, ligne par ligne, et la version gagnante est rendue (règle b)', () => {
    const registre = nouveauRegistre(() => MAINTENANT);
    const recente = ligne({ modifieLe: MAINTENANT - 10, valeur: 120, appareil: ORDINATEUR, appareilNom: 'ordinateur' });
    registre.envoyer([recente]);
    assert.deepEqual(registre.envoyer([ligne({ modifieLe: MAINTENANT - 20 })]), { refus: [recente], invalides: [] });
    assert.deepEqual(registre.envoyer([ligne({ modifieLe: MAINTENANT - 5, valeur: 130 })]), { refus: [], invalides: [] });
    assert.deepEqual(
      registre.recevoir(0).lignes.map((l) => l.valeur),
      [130],
    );
  });

  it('à la même milliseconde, l’appareil au plus grand identifiant gagne, comme dans l’appli', () => {
    const registre = nouveauRegistre(() => MAINTENANT);
    const ordinateur = ligne({ valeur: 120, appareil: ORDINATEUR, appareilNom: 'ordinateur' });
    registre.envoyer([ordinateur]);
    assert.deepEqual(registre.envoyer([ligne()]).refus, [ordinateur], 'a9e… est plus grand que 6f1…');
  });

  it('un envoi répété ne change rien et ne compte pas comme un refus', () => {
    const registre = nouveauRegistre(() => MAINTENANT);
    registre.envoyer([ligne()]);
    assert.deepEqual(registre.envoyer([ligne()]), { refus: [], invalides: [] });
    assert.deepEqual(registre.recevoir(1).lignes, [], 'aucune nouveauté après le premier envoi');
  });

  it('laisse de côté les lignes mal formées, sans arrêter les autres', () => {
    const registre = nouveauRegistre(() => MAINTENANT);
    const resultat = registre.envoyer([
      ligne({ id: 'mm-par-heure.goutte-a-goutte', valeur: 0 }),
      ligne({ collection: 'inconnue' }),
      ligne({ modifieLe: MAINTENANT + AVANCE_D_HORLOGE_TOLEREE_MS + 1 }),
      ligne({ modifieLe: PREMIERE_DATE_POSSIBLE - 1 }),
      null,
      'texte',
      { collection: 'x'.repeat(500), id: 7 },
      ligne(),
    ]);
    assert.deepEqual(resultat.refus, []);
    assert.deepEqual(resultat.invalides, [
      { collection: 'reglages', id: 'mm-par-heure.goutte-a-goutte' },
      { collection: 'inconnue', id: 'surface-m2.B1n' },
      { collection: 'reglages', id: 'surface-m2.B1n' },
      { collection: 'reglages', id: 'surface-m2.B1n' },
      { collection: 'undefined', id: 'undefined' },
      { collection: 'undefined', id: 'undefined' },
      { collection: 'x'.repeat(100), id: '7' },
    ]);
    assert.deepEqual(registre.recevoir(0).lignes, [ligne()]);
  });

  it('un effacement est une ligne comme une autre', () => {
    const registre = nouveauRegistre(() => MAINTENANT);
    registre.envoyer([ligne()]);
    const effacee = ligne({ modifieLe: MAINTENANT + 1, efface: true, valeur: null });
    registre.envoyer([effacee]);
    assert.deepEqual(registre.recevoir(0).lignes, [effacee]);
  });

  it('rend les lignes par paquets, dans leur ordre d’arrivée ; une ligne modifiée repart en fin de file', () => {
    const registre = nouveauRegistre(() => MAINTENANT);
    const ids = ['surface-m2.B1n', 'surface-m2.B1s', 'surface-m2.B2n', 'surface-m2.B2s', 'surface-m2.T1'];
    for (const id of ids) registre.envoyer([ligne({ id })]);
    const premier = registre.recevoir(0, 2);
    assert.deepEqual([premier.lignes.map((l) => l.id), premier.curseur, premier.suite], [ids.slice(0, 2), 2, true]);
    const second = registre.recevoir(premier.curseur, 2);
    assert.deepEqual([second.lignes.map((l) => l.id), second.curseur, second.suite], [ids.slice(2, 4), 4, true]);
    const dernier = registre.recevoir(second.curseur, 2);
    assert.deepEqual([dernier.lignes.map((l) => l.id), dernier.curseur, dernier.suite], [ids.slice(4), 5, false]);
    assert.deepEqual(registre.recevoir(5), { base: registre.base(), lignes: [], curseur: 5, suite: false });

    registre.envoyer([ligne({ id: 'surface-m2.B1n', modifieLe: MAINTENANT + 1, valeur: 100 })]);
    assert.deepEqual(
      registre.recevoir(5).lignes.map((l) => [l.id, l.valeur]),
      [['surface-m2.B1n', 100]],
    );
  });

  it('borne les paquets et ignore un curseur mal formé', () => {
    const registre = nouveauRegistre(() => MAINTENANT);
    registre.envoyer([ligne()]);
    for (const [depuis, limite] of [
      [Number.NaN, 1],
      [-3, 0],
      [0, Number.NaN],
      [0, 10_000],
    ]) {
      assert.equal(registre.recevoir(depuis as number, limite as number).lignes.length, 1);
    }
  });

  it('un envoi est fait tout ou rien', () => {
    const { sql, enTransaction } = baseEnMemoire();
    let ecritures = 0;
    const fragile = {
      exec: (requete: string, ...parametres: (string | number | null)[]) => {
        if (requete.trim().startsWith('INSERT INTO lignes') && ++ecritures === 2) throw new Error('disque plein');
        return sql.exec(requete, ...parametres);
      },
    };
    const registre = new Registre(fragile, enTransaction, () => MAINTENANT);
    registre.preparer();
    assert.throws(() => registre.envoyer([ligne({ id: 'surface-m2.B1n' }), ligne({ id: 'surface-m2.B1s' })]), /disque plein/);
    assert.deepEqual(registre.recevoir(0).lignes, [], 'la première ligne n’a pas été gardée seule');
  });
});

const ACCES = { access: { aud: 'essai' } };

function demande(chemin: string, init: RequestInit = {}): Request {
  return new Request(new URL(chemin, ADRESSE), init);
}

function envoi(corps: unknown, entetes: Record<string, string> = {}): Request {
  return demande('/api/synchro/envoyer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin', Origin: ADRESSE, ...entetes },
    body: typeof corps === 'string' ? corps : JSON.stringify(corps),
  });
}

async function lire(reponse: Response): Promise<[number, unknown]> {
  return [reponse.status, await reponse.json()];
}

describe('le serveur, adresse par adresse', () => {
  it('« Se reconnecter » : /api/connexion ramène à l’appli', async () => {
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT });
    const reponse = await serveur.repondre(demande('/api/connexion', { headers: { 'Sec-Fetch-Site': 'cross-site' } }), env, ACCES);
    assert.equal(reponse.status, 302);
    assert.equal(reponse.headers.get('Location'), '/');
    assert.equal(reponse.headers.get('Cache-Control'), 'no-store');
  });

  it('reçoit les saisies et rend les nouveautés', async () => {
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT });
    assert.deepEqual(await lire(await serveur.repondre(envoi({ lignes: [ligne()] }), env, ACCES)), [200, { refus: [], invalides: [] }]);
    const [statut, corps] = await lire(await serveur.repondre(demande('/api/synchro/recevoir?depuis=0'), env, ACCES));
    assert.equal(statut, 200);
    assert.deepEqual((corps as { lignes: Ligne[] }).lignes, [ligne()]);
    assert.deepEqual(await lire(await serveur.repondre(demande('/api/synchro/recevoir?depuis=1&limite=10'), env, ACCES)), [
      200,
      { base: (corps as { base: string }).base, lignes: [], curseur: 1, suite: false },
    ]);
  });

  it('jamais en cache, rien à deviner dans les en-têtes', async () => {
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT });
    for (const reponse of [await serveur.repondre(demande('/api/synchro/recevoir'), env, ACCES), await serveur.repondre(demande('/api/inconnue'), env, ACCES)]) {
      assert.equal(reponse.headers.get('Cache-Control'), 'no-store');
      assert.equal(reponse.headers.get('X-Content-Type-Options'), 'nosniff');
      assert.equal(reponse.headers.get('Content-Security-Policy'), "default-src 'none'; frame-ancestors 'none'");
      assert.equal(reponse.headers.get('Content-Type'), 'application/json; charset=utf-8');
    }
  });

  it('refuse une adresse inconnue ou une mauvaise méthode', async () => {
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT });
    assert.deepEqual(await lire(await serveur.repondre(demande('/api/inconnue'), env, ACCES)), [404, { erreur: 'introuvable' }]);
    const reponse = await serveur.repondre(demande('/api/synchro/envoyer'), env, ACCES);
    assert.deepEqual(await lire(reponse), [405, { erreur: 'methode' }]);
    assert.equal(reponse.headers.get('Allow'), 'POST');
    assert.equal((await serveur.repondre(demande('/api/synchro/recevoir', { method: 'POST' }), env, ACCES)).status, 405);
  });

  it('refuse une demande venue d’un autre site', async () => {
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT });
    const autresSites: Record<string, string>[] = [{ 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' }, { 'Sec-Fetch-Site': 'none' }, { Origin: 'https://autre.exemple' }];
    for (const entetes of autresSites) {
      assert.deepEqual(await lire(await serveur.repondre(envoi({ lignes: [ligne()] }, entetes), env, ACCES)), [403, { erreur: 'origine' }], JSON.stringify(entetes));
    }
    assert.equal((await serveur.repondre(demande('/api/synchro/recevoir', { headers: { 'Sec-Fetch-Site': 'cross-site' } }), env, ACCES)).status, 403);
  });

  it('sans la parole de Cloudflare ni les secrets du porteur pour vérifier le jeton, refuse tout : connexion par code « à régler » (D-036, acces.test.ts)', async () => {
    const { serveur, env, fermes } = serveurDeTest({ horloge: () => MAINTENANT });
    assert.deepEqual(await lire(await serveur.repondre(envoi({ lignes: [ligne()] }), env, {})), [503, { erreur: 'acces-a-regler' }]);
    assert.deepEqual(await lire(await serveur.repondre(demande('/api/synchro/recevoir'), env, {})), [503, { erreur: 'acces-a-regler' }]);
    assert.deepEqual(fermes.noms(), [], 'la base n’a pas été touchée');
  });

  it('sans base créée, répond « base absente » (en attente du « vas-y », D-005)', async () => {
    const serveur = creerServeur({ horloge: () => MAINTENANT });
    assert.deepEqual(await lire(await serveur.repondre(demande('/api/synchro/recevoir'), {}, ACCES)), [503, { erreur: 'base-absente' }]);
    assert.deepEqual(await lire(await serveur.repondre(envoi({ lignes: [] }), {}, ACCES)), [503, { erreur: 'base-absente' }]);
  });

  it('refuse un corps mal formé, trop gros ou trop long', async () => {
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT });
    assert.deepEqual(await lire(await serveur.repondre(envoi({ lignes: [] }, { 'Content-Type': 'text/plain' }), env, ACCES)), [415, { erreur: 'format' }]);
    for (const corps of ['{', '[]', 'null', '{"lignes": 3}', JSON.stringify({ lignes: Array.from({ length: LIGNES_PAR_ECHANGE + 1 }, () => ligne()) })]) {
      assert.deepEqual(await lire(await serveur.repondre(envoi(corps), env, ACCES)), [400, { erreur: 'requete' }], corps.slice(0, 30));
    }
    const enorme = JSON.stringify({ lignes: [], bourrage: 'x'.repeat(1_100_000) });
    assert.deepEqual(await lire(await serveur.repondre(envoi(enorme), env, ACCES)), [413, { erreur: 'trop-gros' }]);
    const annonce = envoi({ lignes: [] }, { 'Content-Length': '2000000' });
    assert.deepEqual(await lire(await serveur.repondre(annonce, env, ACCES)), [413, { erreur: 'trop-gros' }]);
  });

  it('refuse un curseur mal écrit', async () => {
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT });
    for (const requete of ['depuis=-1', 'depuis=abc', 'depuis=1.5', 'limite=0', `limite=${LIGNES_PAR_ECHANGE + 1}`, 'depuis=1234567890123456']) {
      assert.deepEqual(await lire(await serveur.repondre(demande(`/api/synchro/recevoir?${requete}`), env, ACCES)), [400, { erreur: 'requete' }], requete);
    }
  });

  it('freine au-delà de 120 demandes par minute', async () => {
    let maintenant = MAINTENANT;
    const fermes = espaceDeFermes(() => maintenant);
    const serveur = creerServeur({ horloge: () => maintenant });
    const env: Env = { FERME: fermes };
    for (let i = 0; i < 120; i += 1) assert.equal((await serveur.repondre(demande('/api/synchro/recevoir'), env, ACCES)).status, 200);
    assert.deepEqual(await lire(await serveur.repondre(demande('/api/synchro/recevoir'), env, ACCES)), [429, { erreur: 'trop-de-demandes' }]);
    maintenant += MILLISECONDES_PAR_MINUTE;
    assert.equal((await serveur.repondre(demande('/api/synchro/recevoir'), env, ACCES)).status, 200);
  });

  it('le plafond vaut pour chaque ferme : un parcours d’essai ne freine pas les autres', async () => {
    let maintenant = MAINTENANT;
    const serveur = creerServeur({ horloge: () => maintenant });
    const essai: Env = { FERME: espaceDeFermes(() => maintenant), FERMES_D_ESSAI: 'oui' };
    const recevoir = (ferme: string) => serveur.repondre(demande('/api/synchro/recevoir', { headers: { 'X-Essai-Ferme': ferme } }), essai, ACCES);
    for (let i = 0; i < 120; i += 1) assert.equal((await recevoir('parcours-1')).status, 200);
    assert.equal((await recevoir('parcours-1')).status, 429);
    assert.equal((await recevoir('parcours-2')).status, 200, 'une autre ferme a son propre plafond');
    maintenant += MILLISECONDES_PAR_MINUTE;
    assert.equal((await recevoir('parcours-1')).status, 200, 'une minute plus tard, la ferme est de nouveau servie');
  });

  it('une panne de la base ne dit rien de technique', async () => {
    const panne = () => Promise.reject(new Error('SQLITE_FULL: database or disk is full'));
    const enPanne: FermeDistante = {
      envoyer: panne,
      recevoir: panne,
      veiller: panne,
      cleDesNotifications: panne,
      alertesNotifiees: panne,
      abonner: panne,
      desabonner: panne,
      essayerLesNotifications: panne,
      copies: panne,
      sauvegarder: panne,
      lignesDeLaCopie: panne,
      reveilPourEssai: panne,
      sonnerPourEssai: panne,
    };
    const serveur = creerServeur({ horloge: () => MAINTENANT });
    const env: Env = { FERME: { idFromName: (nom) => nom, get: () => enPanne } };
    assert.deepEqual(await lire(await serveur.repondre(envoi({ lignes: [ligne()] }), env, ACCES)), [500, { erreur: 'serveur' }]);
    assert.deepEqual(await lire(await serveur.repondre(demande('/api/synchro/recevoir'), env, ACCES)), [500, { erreur: 'serveur' }]);
    assert.deepEqual(await lire(await serveur.repondre(demande('/api/notifications/envoyees'), env, ACCES)), [500, { erreur: 'serveur' }]);
    assert.deepEqual(await lire(await serveur.repondre(demande('/api/sauvegardes'), env, ACCES)), [500, { erreur: 'serveur' }]);
  });

  it('une ferme par essai local, et seulement dans l’environnement d’essai', async () => {
    const fermes = espaceDeFermes(() => MAINTENANT);
    const serveur = creerServeur({ horloge: () => MAINTENANT });
    const essai: Env = { FERME: fermes, FERMES_D_ESSAI: 'oui' };
    await serveur.repondre(demande('/api/synchro/recevoir', { headers: { 'X-Essai-Ferme': 'parcours-1' } }), essai, ACCES);
    await serveur.repondre(demande('/api/synchro/recevoir', { headers: { 'X-Essai-Ferme': 'Pas Permis!' } }), essai, ACCES);
    await serveur.repondre(demande('/api/synchro/recevoir', { headers: { 'X-Essai-Ferme': 'parcours-2' } }), { FERME: fermes }, ACCES);
    assert.deepEqual(fermes.noms().sort(), ['essai-parcours-1', 'ferme']);
  });
});
