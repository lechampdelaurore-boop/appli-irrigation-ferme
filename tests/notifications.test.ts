/**
 * Les notifications des alertes (cahier des charges, § 4.7 ; D-035) : ce
 * qu'une notification contient et ce que l'appareil accepte d'en montrer,
 * quelles alertes la méritent, les heures de silence et leurs réglages, puis
 * les adresses du serveur qui servent aux appareils (clé, abonnement, essai,
 * alertes déjà notifiées) et celles des seuls essais locaux (la veille et le
 * réveil de la base).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lireLigne } from '../src/donnees/lignes.ts';
import { alertesANotifier, cleDEnvoi, CULTURES_GEL, type AlerteMeteo } from '../src/metier/alertes.ts';
import { estHeureDuJour } from '../src/metier/calendrier.ts';
import { heureDeLaFerme } from '../src/metier/dates.ts';
import {
  contenuDuRappelDuSoir,
  ETIQUETTE,
  estEnSilence,
  estPageDeLAppli,
  lireUnContenuDeNotification,
  NOTIFICATION_D_ESSAI,
  NOTIFICATION_PAR_DEFAUT,
  type ContenuDeNotification,
} from '../src/metier/notifications.ts';
import { CLE_SILENCE, CLE_SILENCE_A, CLE_SILENCE_DE, estReglageValide, heuresDeSilence } from '../src/metier/reglages.ts';
import { MILLISECONDES_PAR_HEURE, MILLISECONDES_PAR_MINUTE } from '../src/metier/temps.ts';
import type { Telecharger } from '../serveur/web-push.ts';
import { ADRESSE, serveurDeTest } from './ferme-de-test.ts';
import { dechiffrer, nouvelAppareil } from './notifications-de-test.ts';

const MAINTENANT = Date.UTC(2026, 11, 1, 13, 5);
const TOMATE = CULTURES_GEL.find((c) => c.nom === 'Tomate');
assert.ok(TOMATE);

const gel = (jour: string, tMinC: number, niveau: AlerteMeteo['niveau'] = 'alerte'): AlerteMeteo => ({ sorte: 'gel', jour, niveau, tMinC, cultures: [TOMATE!] });
const rafales = (jour: string, rafalesKmH: number): AlerteMeteo => ({ sorte: 'rafales', jour, niveau: 'alerte', rafalesKmH, seuilKmH: 70 });
const purge = (jour: string, tMinC: number): AlerteMeteo => ({ sorte: 'purge', jour, niveau: 'alerte', tMinC });
const orage = (jour: string, code: number, niveau: AlerteMeteo['niveau'] = 'alerte'): AlerteMeteo => ({ sorte: 'orage', jour, niveau, code });

describe('quelles alertes méritent une notification (§ 4.7)', () => {
  it('celles des 3 jours à venir jamais notifiées pour leur jour visé ; jamais « à surveiller »', () => {
    const alertes = [gel('2026-12-03', -1), gel('2026-12-06', -3, 'a-surveiller'), rafales('2026-12-03', 75), purge('2026-12-02', 4)];
    assert.deepEqual(alertesANotifier(alertes, new Map()).map(cleDEnvoi), ['gel-2026-12-03', 'rafales-2026-12-03', 'purge-2026-12-02']);
    assert.deepEqual(alertesANotifier(alertes, new Map([['gel-2026-12-03', -1], ['rafales-2026-12-03', 75], ['purge-2026-12-02', 4]])), []);
    assert.deepEqual(alertesANotifier(alertes, new Map([['gel-2026-12-02', -1]])).length, 3, 'un autre jour visé est une autre alerte');
  });

  it('de nouveau si la prévision s’aggrave nettement : 2 °C plus froid pour le gel et la purge, 10 km/h de plus pour les rafales', () => {
    const notifiees = new Map([['gel-2026-12-03', -0.3], ['purge-2026-12-02', 4], ['rafales-2026-12-03', 75]]);
    const reprises = (alertes: AlerteMeteo[]) => alertesANotifier(alertes, notifiees).map(cleDEnvoi);
    assert.deepEqual(reprises([gel('2026-12-03', -2.2), purge('2026-12-02', 2.1), rafales('2026-12-03', 84.9)]), []);
    // −0,3 puis −2,3 : 2 °C au dixième près, malgré le calcul en virgule flottante.
    assert.deepEqual(reprises([gel('2026-12-03', -2.3), purge('2026-12-02', 2), rafales('2026-12-03', 85)]), ['gel-2026-12-03', 'purge-2026-12-02', 'rafales-2026-12-03']);
    assert.deepEqual(reprises([gel('2026-12-03', 3), purge('2026-12-02', 8), rafales('2026-12-03', 60)]), [], 'plus doux : rien');
  });

  it('un orage des 3 jours à venir, une seule fois par jour visé, même devenu « avec grêle » ; jamais « à surveiller » (D-042)', () => {
    const alertes = [orage('2026-12-02', 95), orage('2026-12-06', 95, 'a-surveiller')];
    assert.deepEqual(alertesANotifier(alertes, new Map()).map(cleDEnvoi), ['orage-2026-12-02']);
    assert.deepEqual(alertesANotifier([orage('2026-12-02', 95)], new Map([['orage-2026-12-02', 95]])), []);
    assert.deepEqual(alertesANotifier([orage('2026-12-02', 99)], new Map([['orage-2026-12-02', 95]])), [], 'la grêle ne change pas la consigne');
    assert.deepEqual(alertesANotifier([orage('2026-12-02', 95)], new Map([['orage-2026-12-02', 99]])), [], 'sans la grêle non plus');
    assert.deepEqual(alertesANotifier([orage('2026-12-03', 95)], new Map([['orage-2026-12-02', 95]])).map(cleDEnvoi), ['orage-2026-12-03'], 'un autre jour visé');
  });

  it('sa clé d’envoi lui sert d’étiquette : un sujet que le service de notification accepte', () => {
    for (const alerte of [gel('2026-12-31', -1), rafales('2026-12-31', 99), purge('2026-12-31', 1), orage('2026-12-31', 99)]) assert.match(cleDEnvoi(alerte), ETIQUETTE);
  });
});

describe('ce que l’appareil accepte de montrer', () => {
  const bonne: ContenuDeNotification = { titre: 'Irrigation', texte: 'Gel demain : −1\u00a0°C. Tomate à protéger.', etiquette: 'gel-2026-12-02', adresse: '/' };

  it('une notification bien formée, l’essai, celle par défaut et le rappel du soir, qui ouvre la Semaine (D-039)', () => {
    const rappel = contenuDuRappelDuSoir('Pensez au programmateur ce soir : 3 vannes, 4 h 10 en tout.');
    assert.equal(rappel.adresse, '/semaine');
    for (const contenu of [bonne, NOTIFICATION_D_ESSAI, NOTIFICATION_PAR_DEFAUT, rappel]) assert.deepEqual(lireUnContenuDeNotification(contenu), contenu);
  });

  it('rien de mal formé, de trop long, ni de lien vers un autre site', () => {
    const refusees: unknown[] = [
      null,
      'texte',
      [bonne],
      { ...bonne, autre: 1 },
      { titre: bonne.titre, texte: bonne.texte, etiquette: bonne.etiquette },
      { ...bonne, titre: '  ' },
      { ...bonne, texte: 'x'.repeat(501) },
      { ...bonne, titre: 'x'.repeat(101) },
      { ...bonne, etiquette: 'gel 2026' },
      { ...bonne, etiquette: 'x'.repeat(33) },
      { ...bonne, adresse: 'https://autre.exemple/' },
      { ...bonne, adresse: '//autre.exemple/' },
      { ...bonne, adresse: '/\\autre.exemple' },
      { ...bonne, adresse: 'javascript:alert(1)' },
    ];
    for (const contenu of refusees) assert.equal(lireUnContenuDeNotification(contenu), null, JSON.stringify(contenu));
    assert.ok(estPageDeLAppli('/reglages'));
    assert.ok(!estPageDeLAppli(`/${'x'.repeat(200)}`));
  });
});

describe('les heures de silence (§ 4.7, maquette)', () => {
  const silence = (de: string, a: string, allumees = true) => ({ allumees, de, a });

  it('de « de » compris à « à » non compris, par-dessus minuit', () => {
    for (const heure of ['21:00', '23:59', '00:00', '05:59']) assert.ok(estEnSilence(heure, silence('21:00', '06:00')), heure);
    for (const heure of ['20:59', '06:00', '14:05']) assert.ok(!estEnSilence(heure, silence('21:00', '06:00')), heure);
    for (const heure of ['12:30', '14:29']) assert.ok(estEnSilence(heure, silence('12:30', '14:30')), heure);
    for (const heure of ['12:29', '14:30', '23:00']) assert.ok(!estEnSilence(heure, silence('12:30', '14:30')), heure);
  });

  it('éteintes, ou « de » égal à « à » : jamais de silence', () => {
    assert.ok(!estEnSilence('23:00', silence('21:00', '06:00', false)));
    assert.ok(!estEnSilence('21:00', silence('21:00', '21:00')));
  });

  it('les réglages : éteintes au départ, de 21 h à 6 h proposé ; une heure de la journée, jamais vide', () => {
    assert.deepEqual(
      heuresDeSilence(() => undefined),
      silence('21:00', '06:00', false),
    );
    const reglees = new Map<string, unknown>([[CLE_SILENCE, true], [CLE_SILENCE_DE, '22:30'], [CLE_SILENCE_A, '07:15']]);
    assert.deepEqual(
      heuresDeSilence((cle) => reglees.get(cle)),
      silence('22:30', '07:15'),
    );
    for (const cle of [CLE_SILENCE_DE, CLE_SILENCE_A]) {
      for (const valide of ['00:00', '06:00', '23:59']) assert.ok(estReglageValide(cle, valide), valide);
      for (const refusee of ['24:00', '6:00', '06:60', '06:00:00', '', null, 600]) assert.ok(!estReglageValide(cle, refusee), String(refusee));
    }
    assert.ok(estReglageValide(CLE_SILENCE, false));
    assert.ok(!estReglageValide(CLE_SILENCE, 'oui'));
    assert.ok(estHeureDuJour('21:00'));
  });

  it('passent d’un appareil à l’autre comme tout réglage', () => {
    const ligne = { collection: 'reglages', id: CLE_SILENCE_DE, valeur: '22:00', efface: false, modifieLe: MAINTENANT, appareil: '6f1c1b5e-2d7a-4c3b', appareilNom: 'téléphone' };
    assert.ok(lireLigne(ligne, MAINTENANT));
    assert.equal(lireLigne({ ...ligne, valeur: '22h' }, MAINTENANT), null);
  });

  it('l’heure à la ferme, hiver comme été', () => {
    assert.equal(heureDeLaFerme(new Date(MAINTENANT)), '14:05');
    assert.equal(heureDeLaFerme(new Date(Date.UTC(2026, 6, 1, 22, 30))), '00:30');
    assert.equal(heureDeLaFerme(new Date(Date.UTC(2026, 11, 31, 23, 0))), '00:00');
  });
});

const ACCES = { access: { aud: 'essai' } };
const SERVICE = 'https://fcm.googleapis.com/fcm/send/appareil-1';

function poster(chemin: string, corps: unknown, entetes: Record<string, string> = {}): Request {
  return new Request(new URL(chemin, ADRESSE), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin', Origin: ADRESSE, ...entetes },
    body: typeof corps === 'string' ? corps : JSON.stringify(corps),
  });
}

async function lire(reponse: Response): Promise<[number, unknown]> {
  return [reponse.status, await reponse.json()];
}

/** Le faux service de notification : il note chaque message reçu et répond 201. */
function fauxService() {
  const recus: { adresse: string; corps: Uint8Array }[] = [];
  const telecharger: Telecharger = async (adresse, init) => {
    recus.push({ adresse, corps: init.body as Uint8Array });
    return new Response(null, { status: 201 });
  };
  return { recus, telecharger };
}

/** Ce que donne `PushSubscription.toJSON()` dans le navigateur. */
async function abonnementDuNavigateur(endpoint = SERVICE) {
  const appareil = await nouvelAppareil();
  return { appareil, abonnement: { endpoint, expirationTime: null, keys: { p256dh: appareil.p256dh, auth: appareil.auth } } };
}

describe('les adresses du serveur pour les notifications (D-035)', () => {
  it('la clé publique de l’appli : la même à chaque demande', async () => {
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT });
    const cle = () => serveur.repondre(new Request(new URL('/api/notifications/cle', ADRESSE)), env, ACCES);
    const [statut, corps] = await lire(await cle());
    assert.equal(statut, 200);
    assert.match((corps as { cle: string }).cle, /^B[A-Za-z0-9_-]{86}$/);
    assert.deepEqual(await lire(await cle()), [200, corps]);
  });

  it('s’abonner, recevoir l’essai, chiffré pour cet appareil, puis « Ne plus les recevoir ici »', async () => {
    const { recus, telecharger } = fauxService();
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT, ferme: { telecharger } });
    const { appareil, abonnement } = await abonnementDuNavigateur();
    assert.deepEqual(await lire(await serveur.repondre(poster('/api/notifications/abonnement', { abonnement }), env, ACCES)), [200, { abonne: true }]);
    assert.deepEqual(await lire(await serveur.repondre(poster('/api/notifications/essai', { adresse: SERVICE }), env, ACCES)), [200, { envoyee: true }]);
    assert.equal(recus.length, 1);
    assert.deepEqual(JSON.parse(await dechiffrer(recus[0]!.corps, appareil)), NOTIFICATION_D_ESSAI);
    assert.deepEqual(await lire(await serveur.repondre(poster('/api/notifications/desabonnement', { adresse: SERVICE }), env, ACCES)), [200, { desabonne: true }]);
    assert.deepEqual(await lire(await serveur.repondre(poster('/api/notifications/essai', { adresse: SERVICE }), env, ACCES)), [200, { envoyee: false }]);
    assert.equal(recus.length, 1);
  });

  it('refuse un abonnement mal formé, hors courbe, ou chez un service inconnu ; et une adresse inconnue', async () => {
    const { recus, telecharger } = fauxService();
    const { serveur, env } = serveurDeTest({ horloge: () => MAINTENANT, ferme: { telecharger } });
    const { abonnement } = await abonnementDuNavigateur();
    const refuses: unknown[] = [
      {},
      { abonnement: null },
      { abonnement: { ...abonnement, endpoint: 'https://pirate.exemple/push' } },
      { abonnement: { ...abonnement, endpoint: 'http://127.0.0.1:9999/push' } },
      { abonnement: { ...abonnement, keys: { auth: abonnement.keys.auth } } },
      { abonnement: { ...abonnement, keys: { ...abonnement.keys, p256dh: `BA${'A'.repeat(85)}` } } },
    ];
    for (const corps of refuses) {
      assert.deepEqual(await lire(await serveur.repondre(poster('/api/notifications/abonnement', corps), env, ACCES)), [400, { erreur: 'requete' }], JSON.stringify(corps).slice(0, 80));
    }
    for (const chemin of ['/api/notifications/essai', '/api/notifications/desabonnement']) {
      for (const adresse of [undefined, 'https://pirate.exemple/push', 42]) {
        assert.deepEqual(await lire(await serveur.repondre(poster(chemin, { adresse }), env, ACCES)), [400, { erreur: 'requete' }], `${chemin} ${String(adresse)}`);
      }
    }
    assert.deepEqual(await lire(await serveur.repondre(poster('/api/notifications/essai', '{'), env, ACCES)), [400, { erreur: 'requete' }]);
    assert.equal(recus.length, 0, 'rien n’est jamais envoyé à une adresse inconnue');
  });

  it('les gardes de toutes les adresses valent aussi ici : autre site, connexion par code, méthode', async () => {
    const { serveur, env, fermes } = serveurDeTest({ horloge: () => MAINTENANT });
    const { abonnement } = await abonnementDuNavigateur();
    assert.deepEqual(await lire(await serveur.repondre(poster('/api/notifications/abonnement', { abonnement }, { 'Sec-Fetch-Site': 'cross-site' }), env, ACCES)), [403, { erreur: 'origine' }]);
    assert.deepEqual(await lire(await serveur.repondre(poster('/api/notifications/abonnement', { abonnement }), env, {})), [503, { erreur: 'acces-a-regler' }]);
    assert.deepEqual(await lire(await serveur.repondre(new Request(new URL('/api/notifications/abonnement', ADRESSE)), env, ACCES)), [405, { erreur: 'methode' }]);
    assert.deepEqual(fermes.noms(), [], 'la base n’a pas été touchée');
  });

  it('la veille à la demande : introuvable en ligne ; en essai local, à l’heure donnée, avec un faux Open-Meteo sur cette machine', async () => {
    const enLigne = serveurDeTest({ horloge: () => MAINTENANT });
    assert.deepEqual(await lire(await enLigne.serveur.repondre(poster('/api/essai/veiller', { maintenant: MAINTENANT }), enLigne.env, ACCES)), [404, { erreur: 'introuvable' }]);
    const essai = serveurDeTest({ horloge: () => MAINTENANT, ferme: { essai: true } });
    const veiller = (corps: unknown) => essai.serveur.repondre(poster('/api/essai/veiller', corps, { 'X-Essai-Ferme': 'parcours-1' }), essai.env, ACCES);
    assert.deepEqual(await lire(await veiller({ maintenant: MAINTENANT, openMeteo: 'http://127.0.0.1:9999/previsions' })), [200, { etat: 'sans-abonnement', notifiees: [] }]);
    for (const corps of [{}, { maintenant: '2026-12-01' }, { maintenant: 1.5 }, { maintenant: Date.UTC(2026, 0, 1) }, { maintenant: MAINTENANT, openMeteo: 'https://api.open-meteo.com/v1/forecast' }]) {
      assert.deepEqual(await lire(await veiller(corps)), [400, { erreur: 'requete' }], JSON.stringify(corps));
    }
    assert.deepEqual(essai.fermes.noms(), ['essai-parcours-1']);
  });

  it('un faux service de notification sur cette machine n’est accepté qu’en essai local', async () => {
    const { abonnement } = await abonnementDuNavigateur('http://127.0.0.1:9999/push/1');
    const enLigne = serveurDeTest({ horloge: () => MAINTENANT });
    assert.equal((await enLigne.serveur.repondre(poster('/api/notifications/abonnement', { abonnement }), enLigne.env, ACCES)).status, 400);
    const essai = serveurDeTest({ horloge: () => MAINTENANT, ferme: { essai: true } });
    assert.deepEqual(await lire(await essai.serveur.repondre(poster('/api/notifications/abonnement', { abonnement }), essai.env, ACCES)), [200, { abonne: true }]);
  });
});

const CINQ_MINUTES = 5 * MILLISECONDES_PAR_MINUTE;
const APPAREIL = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const EXEMPLEVILLE = { nom: 'Exempleville', precision: 'Exemple-Atlantique', latitude: 46.5, longitude: 2.5 };

describe('le réveil de la base, vu des adresses des essais locaux', () => {
  it('introuvable en ligne ; en essai : posé à l’abonnement, il sonne, la veille part, le réveil suivant aussi ; sans appareil, plus de réveil', async () => {
    const enLigne = serveurDeTest({ horloge: () => MAINTENANT });
    assert.deepEqual(await lire(await enLigne.serveur.repondre(new Request(new URL('/api/essai/reveil', ADRESSE)), enLigne.env, ACCES)), [404, { erreur: 'introuvable' }]);
    assert.deepEqual(await lire(await enLigne.serveur.repondre(poster('/api/essai/sonner', { maintenant: MAINTENANT }), enLigne.env, ACCES)), [404, { erreur: 'introuvable' }]);

    const recus: string[] = [];
    const telecharger: Telecharger = async (adresse, init) => {
      if (new URL(adresse).pathname === '/previsions') return Response.json({ timezone: 'Europe/Paris', daily: { time: ['2026-12-01'], temperature_2m_min: [-1], wind_gusts_10m_max: [20] } });
      recus.push(new Headers(init.headers).get('Topic') ?? '');
      return new Response(null, { status: 201 });
    };
    const horloge = { maintenant: Date.UTC(2027, 0, 15, 9, 0) };
    const essai = serveurDeTest({ horloge: () => horloge.maintenant, ferme: { essai: true, telecharger } });
    const entetes = { 'X-Essai-Ferme': 'parcours-1' };
    const reveil = async () => lire(await essai.serveur.repondre(new Request(new URL('/api/essai/reveil', ADRESSE), { headers: entetes }), essai.env, ACCES));
    const sonner = async (corps: unknown) => lire(await essai.serveur.repondre(poster('/api/essai/sonner', corps, entetes), essai.env, ACCES));
    assert.deepEqual(await reveil(), [200, { reveil: null }]);
    // La commune et la tomate cochées, le rappel de purge éteint, comme l'appli les envoie.
    const reglage = (id: string, valeur: unknown) => ({ collection: 'reglages', id, valeur, efface: false, modifieLe: Date.UTC(2026, 10, 30), appareil: APPAREIL, appareilNom: 'téléphone' });
    const lignes = [reglage('meteo.commune', EXEMPLEVILLE), reglage('alertes.culture.tomate', true), reglage('alertes.purge', false)];
    assert.deepEqual(await lire(await essai.serveur.repondre(poster('/api/synchro/envoyer', { lignes }, entetes), essai.env, ACCES)), [200, { invalides: [], refus: [] }]);
    const { abonnement } = await abonnementDuNavigateur('http://127.0.0.1:9999/push/1');
    assert.equal((await essai.serveur.repondre(poster('/api/notifications/abonnement', { abonnement }, entetes), essai.env, ACCES)).status, 200);
    assert.deepEqual(await reveil(), [200, { reveil: horloge.maintenant + CINQ_MINUTES }]);

    horloge.maintenant += CINQ_MINUTES;
    const veille = { maintenant: MAINTENANT, openMeteo: 'http://127.0.0.1:9999/previsions' };
    assert.deepEqual(await sonner(veille), [200, { sonne: true }]);
    assert.deepEqual(recus, ['gel-2026-12-01'], 'la veille du réveil, à l’heure dite, avec le faux Open-Meteo');
    assert.deepEqual(await reveil(), [200, { reveil: horloge.maintenant + CINQ_MINUTES }], 'le réveil suivant, à la vraie heure');

    await essai.serveur.repondre(poster('/api/notifications/desabonnement', { adresse: abonnement.endpoint }, entetes), essai.env, ACCES);
    assert.deepEqual(await sonner(veille), [200, { sonne: true }]);
    assert.deepEqual(await reveil(), [200, { reveil: null }]);
    for (const corps of [{}, { maintenant: MAINTENANT, openMeteo: 'https://api.open-meteo.com/v1/forecast' }]) {
      assert.deepEqual(await sonner(corps), [400, { erreur: 'requete' }], JSON.stringify(corps));
    }
  });
});

describe('l’orage, de la prévision jusqu’à l’appareil (D-042)', () => {
  it('la veille l’envoie une fois par jour visé, avec quoi faire, chiffré pour l’appareil ; éteint dans les réglages, plus rien', async () => {
    const codes = { valeur: [3, 95, 3] };
    const { recus, telecharger: service } = fauxService();
    const telecharger: Telecharger = async (adresse, init) =>
      new URL(adresse).pathname === '/previsions'
        ? Response.json({ timezone: 'Europe/Paris', daily: { time: ['2026-12-01', '2026-12-02', '2026-12-03'], temperature_2m_min: [8, 9, 9], weather_code: codes.valeur } })
        : service(adresse, init);
    const essai = serveurDeTest({ horloge: () => MAINTENANT, ferme: { essai: true, telecharger } });
    const entetes = { 'X-Essai-Ferme': 'parcours-1' };
    const envoyer = async (lignes: unknown[]) => (await essai.serveur.repondre(poster('/api/synchro/envoyer', { lignes }, entetes), essai.env, ACCES)).status;
    const reglage = (id: string, valeur: unknown, modifieLe = Date.UTC(2026, 10, 30)) => ({ collection: 'reglages', id, valeur, efface: false, modifieLe, appareil: APPAREIL, appareilNom: 'téléphone' });
    assert.equal(await envoyer([reglage('meteo.commune', EXEMPLEVILLE)]), 200);
    const { appareil, abonnement } = await abonnementDuNavigateur('http://127.0.0.1:9999/push/1');
    assert.equal((await essai.serveur.repondre(poster('/api/notifications/abonnement', { abonnement }, entetes), essai.env, ACCES)).status, 200);
    const veiller = async (maintenant: number) => lire(await essai.serveur.repondre(poster('/api/essai/veiller', { maintenant, openMeteo: 'http://127.0.0.1:9999/previsions' }, entetes), essai.env, ACCES));

    assert.deepEqual(await veiller(MAINTENANT), [200, { etat: 'fait', notifiees: ['orage-2026-12-02'] }]);
    assert.deepEqual(JSON.parse(await dechiffrer(recus[0]!.corps, appareil)), {
      titre: 'Irrigation',
      texte: 'Orage annoncé demain. Débranchez la pompe d’irrigation et coupez le disjoncteur de la pompe du forage au tableau électrique.',
      etiquette: 'orage-2026-12-02',
      adresse: '/',
    });
    // Deux heures plus tard, la prévision relue annonce de la grêle demain : la consigne est la même, rien ne repart.
    codes.valeur = [3, 99, 3];
    assert.deepEqual(await veiller(MAINTENANT + 2 * MILLISECONDES_PAR_HEURE), [200, { etat: 'fait', notifiees: [] }]);
    // L'alerte éteinte dans les réglages : l'orage d'après-demain ne part pas.
    assert.equal(await envoyer([reglage('alertes.orage', false, Date.UTC(2026, 11, 1))]), 200);
    codes.valeur = [3, 99, 95];
    assert.deepEqual(await veiller(MAINTENANT + 4 * MILLISECONDES_PAR_HEURE), [200, { etat: 'fait', notifiees: [] }]);
    assert.equal(recus.length, 1);
  });
});

describe('les alertes déjà notifiées, pour la pastille « notification envoyée » (D-039)', () => {
  it('aucune avant la première notification, puis celles que la veille a envoyées ; les gardes de toutes les adresses', async () => {
    const telecharger: Telecharger = async (adresse) =>
      new URL(adresse).pathname === '/previsions'
        ? Response.json({ timezone: 'Europe/Paris', daily: { time: ['2026-12-01', '2026-12-02'], temperature_2m_min: [-1, -4], wind_gusts_10m_max: [20, 85] } })
        : new Response(null, { status: 201 });
    const essai = serveurDeTest({ horloge: () => MAINTENANT, ferme: { essai: true, telecharger } });
    const entetes = { 'X-Essai-Ferme': 'parcours-1' };
    const envoyees = async (init: RequestInit = {}) =>
      lire(await essai.serveur.repondre(new Request(new URL('/api/notifications/envoyees', ADRESSE), { ...init, headers: { ...entetes, ...init.headers } }), essai.env, ACCES));
    assert.deepEqual(await envoyees(), [200, { envoyees: [] }]);

    const reglage = (id: string, valeur: unknown) => ({ collection: 'reglages', id, valeur, efface: false, modifieLe: Date.UTC(2026, 10, 30), appareil: APPAREIL, appareilNom: 'téléphone' });
    const lignes = [reglage('meteo.commune', EXEMPLEVILLE), reglage('alertes.culture.tomate', true), reglage('alertes.purge', false), reglage('alertes.rafales-seuil', 70)];
    assert.equal((await essai.serveur.repondre(poster('/api/synchro/envoyer', { lignes }, entetes), essai.env, ACCES)).status, 200);
    const { abonnement } = await abonnementDuNavigateur('http://127.0.0.1:9999/push/1');
    assert.equal((await essai.serveur.repondre(poster('/api/notifications/abonnement', { abonnement }, entetes), essai.env, ACCES)).status, 200);
    const [statut, bilan] = await lire(await essai.serveur.repondre(poster('/api/essai/veiller', { maintenant: MAINTENANT, openMeteo: 'http://127.0.0.1:9999/previsions' }, entetes), essai.env, ACCES));
    assert.equal(statut, 200);
    assert.deepEqual([...(bilan as { notifiees: string[] }).notifiees].sort(), ['gel-2026-12-01', 'gel-2026-12-02', 'rafales-2026-12-02']);
    assert.deepEqual(await envoyees(), [200, { envoyees: ['gel-2026-12-01', 'gel-2026-12-02', 'rafales-2026-12-02'] }], 'à cet appareil comme à l’autre');

    assert.deepEqual(await envoyees({ headers: { 'Sec-Fetch-Site': 'cross-site' } }), [403, { erreur: 'origine' }]);
    assert.deepEqual(await envoyees({ method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } }), [405, { erreur: 'methode' }]);
    assert.deepEqual(await lire(await essai.serveur.repondre(new Request(new URL('/api/notifications/envoyees', ADRESSE), { headers: entetes }), essai.env, {})), [503, { erreur: 'acces-a-regler' }]);
  });
});
