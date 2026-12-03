/**
 * La synchronisation (cahier des charges, § 7) de bout en bout : deux
 * appareils, le vrai moteur, le vrai transport, le vrai serveur et sa base
 * SQLite en mémoire ; seul le réseau est simulé.
 * (a) une saisie n'est jamais perdue ; (b) la plus récente gagne, ligne par
 * ligne, et l'appli le dit.
 */
import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import type { Ligne, NomAppareil } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { Synchro } from '../src/donnees/synchro.ts';
import { EchecDEchange, transportHttp, type Transport } from '../src/donnees/transport.ts';
import { ecrireQuand } from '../src/metier/dates.ts';
import { cleMmParHeure, MATERIELS } from '../src/metier/reglages.ts';
import { MILLISECONDES_PAR_JOUR, MILLISECONDES_PAR_MINUTE, MILLISECONDES_PAR_SECONDE, MINUTES_PAR_HEURE } from '../src/metier/temps.ts';
import { serveurDeTest } from './ferme-de-test.ts';

const DEPART = Date.UTC(2026, 11, 2, 7, 0);
const MM_H_BLOCS = cleMmParHeure(MATERIELS[0]!);
const MM_H_GOUTTE = cleMmParHeure(MATERIELS.at(-1)!);

/** Une horloge qu'on avance à la main. */
function horloge(depart = DEPART) {
  let maintenant = depart;
  return { lire: () => maintenant, avancer: (ms: number) => void (maintenant += ms) };
}

/** Un « réseau » qu'on coupe et rétablit, devant un `fetch`. */
function reseau(recuperer: typeof fetch) {
  let coupe = false;
  const demandes: string[] = [];
  const fetchSimule = ((entree: RequestInfo | URL, init?: RequestInit) => {
    demandes.push(`${init?.method ?? 'GET'} ${String(entree)}`);
    return coupe ? Promise.reject(new TypeError('Failed to fetch')) : recuperer(entree, init);
  }) as typeof fetch;
  return { fetch: fetchSimule, demandes, couper: () => void (coupe = true), retablir: () => void (coupe = false) };
}

async function appareil(nom: NomAppareil, id: string, recuperer: typeof fetch, montre = horloge()) {
  const persistance = persistanceEnMemoire();
  const magasin = await Magasin.ouvrir(persistance, nom, { horloge: montre.lire, nouvelIdentifiant: () => id });
  const synchro = new Synchro(magasin, transportHttp(recuperer), montre.lire);
  return { magasin, synchro, persistance, montre };
}

const ID_TELEPHONE = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const ID_ORDINATEUR = 'a9e3d0c4-5b6f-4e1a-8c2d-3f4e5a6b7c8d';

describe('synchroniser deux appareils', () => {
  it('une saisie part au serveur et arrive sur l’autre appareil', async () => {
    const { recuperer } = serveurDeTest();
    const telephone = await appareil('téléphone', ID_TELEPHONE, recuperer);
    const ordinateur = await appareil('ordinateur', ID_ORDINATEUR, recuperer);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    assert.equal(telephone.synchro.etat, 'jamais');
    const vus: string[] = [];
    telephone.synchro.ecouter(() => vus.push(`${telephone.synchro.version} ${telephone.synchro.etat}`));

    await telephone.synchro.synchroniser();
    assert.equal(telephone.synchro.etat, 'a-jour');
    assert.deepEqual(vus, ['1 en-cours', '2 a-jour'], 'chaque changement d’état est compté et annoncé à l’écran');
    assert.deepEqual(telephone.magasin.envoisEnAttente(), [], 'reçue par le serveur, elle quitte l’attente');
    assert.equal(telephone.synchro.dernierEchange, DEPART);
    assert.deepEqual(telephone.persistance.contenu().envois, [], 'et la copie durable le sait');

    await ordinateur.synchro.synchroniser();
    assert.equal(ordinateur.magasin.valeur('reglages', MM_H_BLOCS), 6.5);
    assert.deepEqual(ordinateur.magasin.envoisEnAttente(), []);
    assert.deepEqual(ordinateur.synchro.remplacements, [], 'rien n’a remplacé une saisie de l’ordinateur');
  });

  it('sans réseau, la saisie reste en attente et part au retour du réseau (règle a)', async () => {
    const { recuperer } = serveurDeTest();
    const lien = reseau(recuperer);
    const telephone = await appareil('téléphone', ID_TELEPHONE, lien.fetch);
    lien.couper();
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await telephone.synchro.synchroniser();
    assert.equal(telephone.synchro.etat, 'hors-reseau');
    assert.equal(telephone.magasin.envoisEnAttente().length, 1);
    assert.equal(telephone.synchro.dernierEchange, null);

    lien.retablir();
    await telephone.synchro.synchroniser();
    assert.equal(telephone.synchro.etat, 'a-jour');
    assert.deepEqual(telephone.magasin.envoisEnAttente(), []);
  });

  it('double modification : la plus récente gagne, et l’appareil remplacé le dit (règle b)', async () => {
    const { recuperer } = serveurDeTest();
    const montreT = horloge();
    const montreO = horloge();
    const telephone = await appareil('téléphone', ID_TELEPHONE, recuperer, montreT);
    const ordinateur = await appareil('ordinateur', ID_ORDINATEUR, recuperer, montreO);
    // Sur le téléphone, hors réseau à 8 h ; sur l'ordinateur, à 8 h 02.
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6);
    montreO.avancer(2 * MILLISECONDES_PAR_MINUTE);
    await ordinateur.magasin.modifier('reglages', MM_H_BLOCS, 7);
    await ordinateur.synchro.synchroniser();

    await telephone.synchro.synchroniser();
    assert.equal(telephone.magasin.valeur('reglages', MM_H_BLOCS), 7, 'la plus récente, celle de l’ordinateur');
    assert.deepEqual(telephone.magasin.envoisEnAttente(), [], 'la saisie remplacée n’est plus à envoyer');
    assert.deepEqual(telephone.synchro.remplacements, [
      { collection: 'reglages', id: MM_H_BLOCS, appareilNom: 'ordinateur', modifieLe: DEPART + 2 * MILLISECONDES_PAR_MINUTE },
    ]);
    assert.equal(ecrireQuand(new Date(telephone.synchro.remplacements[0]!.modifieLe), new Date(DEPART)), 'à 8 h 02');

    await ordinateur.synchro.synchroniser();
    assert.equal(ordinateur.magasin.valeur('reglages', MM_H_BLOCS), 7);
    assert.deepEqual(ordinateur.synchro.remplacements, [], 'l’ordinateur a gagné : rien à lui dire');

    await telephone.synchro.oublierRemplacements();
    assert.deepEqual(telephone.synchro.remplacements, [], '« Compris » efface le message');
  });

  it('la plus récente gagne aussi quand elle arrive au serveur pendant l’envoi de l’autre', async () => {
    const { recuperer } = serveurDeTest();
    const montreO = horloge();
    const ordinateur = await appareil('ordinateur', ID_ORDINATEUR, recuperer, montreO);
    montreO.avancer(MILLISECONDES_PAR_SECONDE);
    await ordinateur.magasin.modifier('reglages', MM_H_BLOCS, 7);
    // Le téléphone reçoit (rien de neuf), puis l'ordinateur envoie juste avant lui.
    const glisse = (async (entree: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'POST' && ordinateur.magasin.envoisEnAttente().length > 0) await ordinateur.synchro.synchroniser();
      return recuperer(entree, init);
    }) as typeof fetch;
    const telephone = await appareil('téléphone', ID_TELEPHONE, glisse);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6);
    await telephone.synchro.synchroniser();
    assert.equal(telephone.magasin.valeur('reglages', MM_H_BLOCS), 7, 'le serveur a rendu la version gagnante');
    assert.deepEqual(telephone.magasin.envoisEnAttente(), []);
    assert.equal(telephone.synchro.remplacements.length, 1);
    assert.equal(telephone.synchro.etat, 'a-jour');
  });

  it('chaque ligne est départagée seule : deux réglages différents ne s’écrasent pas', async () => {
    const { recuperer } = serveurDeTest();
    const telephone = await appareil('téléphone', ID_TELEPHONE, recuperer);
    const ordinateur = await appareil('ordinateur', ID_ORDINATEUR, recuperer);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await ordinateur.magasin.modifier('reglages', MM_H_GOUTTE, 2);
    await telephone.synchro.synchroniser();
    await ordinateur.synchro.synchroniser();
    await telephone.synchro.synchroniser();
    for (const { magasin } of [telephone, ordinateur]) {
      assert.equal(magasin.valeur('reglages', MM_H_BLOCS), 6.5);
      assert.equal(magasin.valeur('reglages', MM_H_GOUTTE), 2);
    }
    assert.deepEqual(telephone.synchro.remplacements, []);
  });

  it('un effacement voyage comme une saisie', async () => {
    const { recuperer } = serveurDeTest();
    const montre = horloge();
    const telephone = await appareil('téléphone', ID_TELEPHONE, recuperer, montre);
    const ordinateur = await appareil('ordinateur', ID_ORDINATEUR, recuperer);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await telephone.synchro.synchroniser();
    await ordinateur.synchro.synchroniser();
    montre.avancer(MILLISECONDES_PAR_SECONDE);
    await telephone.magasin.effacer('reglages', MM_H_BLOCS);
    await telephone.synchro.synchroniser();
    await ordinateur.synchro.synchroniser();
    assert.equal(ordinateur.magasin.valeur('reglages', MM_H_BLOCS), undefined);
  });

  it('les lignes du serveur ne dépendent pas de l’horloge de cet appareil', async () => {
    const { recuperer } = serveurDeTest();
    const telephone = await appareil('téléphone', ID_TELEPHONE, recuperer);
    // L'ordinateur a une heure d'avance (le serveur l'accepte) ; un autre téléphone retarde de deux jours.
    const ordinateur = await appareil('ordinateur', ID_ORDINATEUR, recuperer, horloge(DEPART + MINUTES_PAR_HEURE * MILLISECONDES_PAR_MINUTE));
    await ordinateur.magasin.modifier('reglages', MM_H_GOUTTE, 2);
    await ordinateur.synchro.synchroniser();
    const enRetard = await appareil('téléphone', 'c0ffee00-1111-4222-8333-444455556666', recuperer, horloge(DEPART - 2 * MILLISECONDES_PAR_JOUR));
    await enRetard.synchro.synchroniser();
    assert.equal(enRetard.magasin.valeur('reglages', MM_H_GOUTTE), 2);
    await telephone.synchro.synchroniser();
    assert.equal(telephone.magasin.valeur('reglages', MM_H_GOUTTE), 2);
  });
});

describe('quand le serveur ne répond pas comme prévu', () => {
  it('connexion expirée : l’état le dit, la saisie reste', async () => {
    const renvoi = (() => Promise.resolve({ type: 'opaqueredirect', status: 0, ok: false, json: () => Promise.reject(new SyntaxError('vide')) })) as unknown as typeof fetch;
    const telephone = await appareil('téléphone', ID_TELEPHONE, renvoi);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await telephone.synchro.synchroniser();
    assert.equal(telephone.synchro.etat, 'connexion');
    assert.equal(telephone.magasin.envoisEnAttente().length, 1);
  });

  it('base pas encore créée, ou connexion par code pas encore posée : « pas encore en service »', async () => {
    const sansBase = serveurDeTest({ env: {} });
    const telephone = await appareil('téléphone', ID_TELEPHONE, sansBase.recuperer);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await telephone.synchro.synchroniser();
    assert.equal(telephone.synchro.etat, 'serveur-absent');
    assert.equal(telephone.magasin.envoisEnAttente().length, 1);

    const { serveur, env } = serveurDeTest();
    const sansAcces = ((entree: RequestInfo | URL, init?: RequestInit) => serveur.repondre(new Request(new URL(String(entree), 'https://a.test'), init), env, {})) as typeof fetch;
    const ordinateur = await appareil('ordinateur', ID_ORDINATEUR, sansAcces);
    await ordinateur.synchro.synchroniser();
    assert.equal(ordinateur.synchro.etat, 'serveur-absent');
  });

  it('une réponse illisible ou une panne : « erreur », et rien n’est perdu', async () => {
    for (const reponse of [new Response('pas du JSON', { status: 200 }), new Response('{"base": 3}', { status: 200 }), Response.json({ erreur: 'serveur' }, { status: 500 })]) {
      const telephone = await appareil('téléphone', ID_TELEPHONE, (() => Promise.resolve(reponse.clone())) as typeof fetch);
      await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
      await telephone.synchro.synchroniser();
      assert.equal(telephone.synchro.etat, 'erreur');
      assert.equal(telephone.magasin.envoisEnAttente().length, 1);
    }
  });

  it('une saisie refusée comme invalide par le serveur reste en attente', async () => {
    const { recuperer } = serveurDeTest();
    const refuseTout = (async (entree: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method !== 'POST') return recuperer(entree, init);
      const { lignes } = JSON.parse(String(init.body)) as { lignes: Ligne[] };
      return Response.json({ refus: [], invalides: lignes.map(({ collection, id }) => ({ collection, id })) });
    }) as typeof fetch;
    const telephone = await appareil('téléphone', ID_TELEPHONE, refuseTout);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await telephone.synchro.synchroniser();
    assert.equal(telephone.synchro.etat, 'erreur');
    assert.equal(telephone.magasin.envoisEnAttente().length, 1);
  });

  it('base recréée : l’appareil lui renvoie tout ce qu’il a, puis relit depuis le début', async () => {
    const { recuperer, fermes } = serveurDeTest();
    const telephone = await appareil('téléphone', ID_TELEPHONE, recuperer);
    const ordinateur = await appareil('ordinateur', ID_ORDINATEUR, recuperer);
    await ordinateur.magasin.modifier('reglages', MM_H_GOUTTE, 2);
    await ordinateur.synchro.synchroniser();
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await telephone.synchro.synchroniser();
    assert.equal(telephone.magasin.valeur('reglages', MM_H_GOUTTE), 2);

    fermes.recreer('ferme');
    await telephone.synchro.synchroniser();
    assert.equal(telephone.synchro.etat, 'a-jour');
    const nouvelle = await appareil('ordinateur', 'b1b2b3b4-0000-4000-8000-000000000001', recuperer);
    await nouvelle.synchro.synchroniser();
    assert.equal(nouvelle.magasin.valeur('reglages', MM_H_BLOCS), 6.5);
    assert.equal(nouvelle.magasin.valeur('reglages', MM_H_GOUTTE), 2, 'même la ligne venue de l’ordinateur est revenue');
  });

  it('après une mise à jour de l’appli qui connaît de nouvelles lignes, tout est relu', async () => {
    const { recuperer } = serveurDeTest();
    const lien = reseau(recuperer);
    const telephone = await appareil('téléphone', ID_TELEPHONE, lien.fetch);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await telephone.synchro.synchroniser();
    await telephone.synchro.synchroniser();
    assert.equal(telephone.magasin.etat('synchro.curseur'), 1, 'le curseur avance');
    await telephone.magasin.ecrireEtat('synchro.regles', '0:ancienne');
    lien.demandes.length = 0;
    await telephone.synchro.synchroniser();
    assert.equal(lien.demandes[0], 'GET /api/synchro/recevoir?depuis=0');
  });
});

describe('le rythme des échanges', () => {
  it('un seul échange à la fois ; un appel pendant un échange en relance un juste après', async () => {
    const { recuperer } = serveurDeTest();
    let enCours = 0;
    let auPlus = 0;
    const lent = (async (entree: RequestInfo | URL, init?: RequestInit) => {
      enCours += 1;
      auPlus = Math.max(auPlus, enCours);
      await new Promise((fin) => setImmediate(fin));
      enCours -= 1;
      return recuperer(entree, init);
    }) as typeof fetch;
    const lien = reseau(lent);
    const telephone = await appareil('téléphone', ID_TELEPHONE, lien.fetch);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6.5);
    await Promise.all([telephone.synchro.synchroniser(), telephone.synchro.synchroniser(), telephone.synchro.synchroniser()]);
    assert.equal(auPlus, 1);
    // Le second échange reçoit la saisie envoyée par le premier, et n'a plus rien à envoyer.
    assert.deepEqual(lien.demandes, ['GET /api/synchro/recevoir?depuis=0', 'POST /api/synchro/envoyer', 'GET /api/synchro/recevoir?depuis=0']);
    assert.equal(telephone.magasin.etat('synchro.curseur'), 1);
  });

  it('plusieurs saisies rapprochées partent ensemble, deux secondes après la dernière', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const { recuperer } = serveurDeTest();
      const lien = reseau(recuperer);
      const telephone = await appareil('téléphone', ID_TELEPHONE, lien.fetch);
      for (const valeur of [6, 6.5, 7]) {
        await telephone.magasin.modifier('reglages', MM_H_BLOCS, valeur);
        telephone.synchro.apresSaisie();
        mock.timers.tick(MILLISECONDES_PAR_SECONDE);
      }
      assert.equal(lien.demandes.length, 0, 'rien n’est parti pendant la frappe');
      mock.timers.tick(MILLISECONDES_PAR_SECONDE);
      await telephone.synchro.synchroniser();
      assert.equal(lien.demandes.filter((d) => d.startsWith('POST')).length, 1);
    } finally {
      mock.timers.reset();
    }
  });

  it('les échecs sont dits en mots simples, sans détail technique', async () => {
    const echec = new EchecDEchange('hors-reseau');
    assert.equal(echec.raison, 'hors-reseau');
    const transport: Transport = { envoyer: () => Promise.reject(new Error('bogue')), recevoir: () => Promise.reject(new Error('bogue')) };
    const persistance = persistanceEnMemoire();
    const magasin = await Magasin.ouvrir(persistance, 'téléphone', { horloge: () => DEPART, nouvelIdentifiant: () => ID_TELEPHONE });
    const synchro = new Synchro(magasin, transport, () => DEPART);
    let changements = 0;
    const arreter = synchro.ecouter(() => (changements += 1));
    await synchro.synchroniser();
    assert.equal(synchro.etat, 'erreur', 'une panne imprévue reste une « erreur »');
    assert.equal(changements, 2, 'en cours, puis erreur');
    arreter();
  });
});

describe('le transport', () => {
  async function raison(reponse: Response | Promise<Response>): Promise<string> {
    const transport = transportHttp((() => Promise.resolve(reponse)) as typeof fetch);
    try {
      await transport.recevoir(0);
      return 'ok';
    } catch (e) {
      return e instanceof EchecDEchange ? e.raison : 'autre';
    }
  }

  it('traduit chaque réponse en une raison simple', async () => {
    assert.equal(await raison(Response.json({ base: 'b', lignes: [], curseur: 0, suite: false })), 'ok');
    assert.equal(await raison(new Response('<html>Connexion</html>', { status: 403 })), 'connexion');
    assert.equal(await raison(new Response('<html>Connexion</html>', { status: 401 })), 'connexion');
    assert.equal(await raison(Response.json({ erreur: 'base-absente' }, { status: 503 })), 'serveur-absent');
    assert.equal(await raison(Response.json({ erreur: 'acces-absent' }, { status: 403 })), 'serveur-absent');
    // Connexion par code pas encore (ou mal) réglée côté serveur (D-036) : se reconnecter n'y changerait rien.
    assert.equal(await raison(Response.json({ erreur: 'acces-a-regler' }, { status: 503 })), 'serveur-absent');
    assert.equal(await raison(Response.json({ erreur: 'acces-refuse' }, { status: 403 })), 'serveur-absent');
    assert.equal(await raison(Response.json({ erreur: 'trop-de-demandes' }, { status: 429 })), 'erreur');
    assert.equal(await raison(Response.json({ erreur: 'origine' }, { status: 403 })), 'erreur');
    assert.equal(await raison(new Response('', { status: 502 })), 'erreur');
    const transport = transportHttp((() => Promise.reject(new DOMException('délai dépassé', 'TimeoutError'))) as typeof fetch);
    await assert.rejects(transport.envoyer([]), (e) => e instanceof EchecDEchange && e.raison === 'hors-reseau');
  });

  it('ne suit jamais un renvoi, n’emploie aucun cache, et envoie du JSON', async () => {
    const vus: RequestInit[] = [];
    const transport = transportHttp(((_: unknown, init: RequestInit) => {
      vus.push(init);
      return Promise.resolve(Response.json({ refus: [], invalides: [] }));
    }) as unknown as typeof fetch);
    await transport.envoyer([]);
    const [init] = vus;
    assert.equal(init?.redirect, 'manual');
    assert.equal(init?.credentials, 'same-origin');
    assert.equal(init?.cache, 'no-store');
    assert.equal(init?.method, 'POST');
    assert.deepEqual(init?.headers, { 'Content-Type': 'application/json' });
    assert.equal(init?.body, '{"lignes":[]}');
    assert.ok(init?.signal instanceof AbortSignal, 'un délai maximal');
  });
});
