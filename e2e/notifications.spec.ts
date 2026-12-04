import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { APIRequestContext, Page, TestInfo } from '@playwright/test';
import { NOTIFICATION_D_ESSAI } from '../src/metier/notifications.ts';
import { MILLISECONDES_PAR_MINUTE } from '../src/metier/temps.ts';
import { dechiffrer, nouvelAppareil } from '../tests/notifications-de-test.ts';
import { EXEMPLEVILLE, MAINTENANT, PREVISIONS, simulerOpenMeteo } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, fermeDEssai, ouvrir, surTelephone, test, textesTropPetits } from './outils.ts';
import { carte, ouvrirListe } from './semaine.ts';
import { surLeServeur, type Donnee } from './tableur.ts';

/**
 * Les notifications des alertes (cahier des charges, § 4.7 ; D-035), de bout
 * en bout sur cette machine : l'appli abonne l'appareil auprès du serveur
 * local (`wrangler dev --env essai`), qui chiffre et envoie l'essai, puis les
 * alertes de sa veille, lancée par le réveil de sa base, à un faux service de
 * notification ; le parcours les déchiffre comme le ferait l'appareil. Le
 * serveur lit la prévision simulée
 * du mardi 1er décembre 2026 (e2e/open-meteo.ts) chez un faux Open-Meteo.
 * Rien ne sort de cette machine.
 *
 * Le navigateur des parcours n'a ni service de notification ni service
 * worker (playwright.config.ts) : l'accord et l'abonnement du navigateur sont
 * simulés, tels que Chrome les donne. Le service worker qui montre les
 * notifications a son propre parcours (e2e/notifications-affichees.spec.ts).
 * Puis la pastille « notification envoyée » du bandeau et le rappel du soir
 * « Pensez au programmateur ce soir » (§ 4.2 bis, D-039).
 */

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
});

const COMMUNE: Donnee = { collection: 'reglages', id: 'meteo.commune', valeur: EXEMPLEVILLE };
const TOMATE: Donnee = { collection: 'reglages', id: 'alertes.culture.tomate', valeur: true };

type Recu = { chemin: string; entetes: IncomingHttpHeaders; corps: Buffer };

/** Un faux Open-Meteo et un faux service de notification, sur cette machine, pour le serveur local. */
async function fauxServices() {
  const recus: Recu[] = [];
  const serveur = createServer((demande, reponse) => {
    const morceaux: Buffer[] = [];
    demande.on('data', (morceau: Buffer) => morceaux.push(morceau));
    demande.on('end', () => {
      const chemin = new URL(demande.url ?? '/', 'http://127.0.0.1').pathname;
      if (chemin === '/v1/forecast') {
        reponse.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(PREVISIONS));
        return;
      }
      recus.push({ chemin, entetes: demande.headers, corps: Buffer.concat(morceaux) });
      reponse.writeHead(201).end();
    });
  });
  await new Promise<void>((pret) => serveur.listen(0, '127.0.0.1', pret));
  const adresse = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  return { adresse, recus, fermer: () => new Promise<void>((fini) => serveur.close(() => fini())) };
}

/**
 * Le navigateur de l'appareil, simulé avant l'ouverture de l'appli :
 * l'accord des notifications (« Autoriser » à la demande) et l'abonnement,
 * gardés d'une page à l'autre comme dans Chrome.
 */
async function navigateurQuiNotifie(page: Page, abonnement: { endpoint: string; p256dh: string; auth: string }) {
  await page.addInitScript((a) => {
    const MEMOIRE = 'navigateur-des-essais';
    const lu = (JSON.parse(sessionStorage.getItem(MEMOIRE) ?? 'null') as { permission: NotificationPermission; cle: string | null } | null) ?? { permission: 'default', cle: null };
    const garder = () => sessionStorage.setItem(MEMOIRE, JSON.stringify(lu));
    const octets = (texte: string) => Uint8Array.from(atob(texte.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const actuel = () =>
      lu.cle === null
        ? null
        : {
            endpoint: a.endpoint,
            options: { applicationServerKey: octets(lu.cle).buffer, userVisibleOnly: true },
            toJSON: () => ({ endpoint: a.endpoint, expirationTime: null, keys: { p256dh: a.p256dh, auth: a.auth } }),
            unsubscribe: async () => {
              lu.cle = null;
              garder();
              return true;
            },
          };
    class Notification {
      static get permission() {
        return lu.permission;
      }
      static async requestPermission() {
        lu.permission = 'granted';
        garder();
        return lu.permission;
      }
    }
    const pushManager = {
      getSubscription: async () => actuel(),
      subscribe: async (options: { applicationServerKey: string }) => {
        lu.cle = options.applicationServerKey;
        garder();
        return actuel();
      },
    };
    const inscription = { pushManager, update: async () => undefined };
    Object.defineProperty(window, 'Notification', { value: Notification, configurable: true });
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register: async () => inscription, getRegistration: async () => inscription, ready: Promise.resolve(inscription) },
      configurable: true,
    });
  }, abonnement);
}

/** Une veille du serveur local, à l'heure dite, avec le faux Open-Meteo. */
async function veiller(request: APIRequestContext, info: TestInfo, quand: Date, openMeteo: string): Promise<unknown> {
  const reponse = await request.post('/api/essai/veiller', { headers: { 'X-Essai-Ferme': fermeDEssai(info) }, data: { maintenant: quand.getTime(), openMeteo } });
  expect(reponse.status()).toBe(200);
  return reponse.json();
}

/** Le réveil de la base du serveur local sonne tout de suite ; sa veille croit être à l'heure dite. */
async function sonner(request: APIRequestContext, info: TestInfo, quand: Date, openMeteo: string): Promise<void> {
  const reponse = await request.post('/api/essai/sonner', { headers: { 'X-Essai-Ferme': fermeDEssai(info) }, data: { maintenant: quand.getTime(), openMeteo } });
  expect(reponse.status()).toBe(200);
}

/** L'heure du prochain réveil de la base du serveur local ; `null` s'il n'y en a pas. */
async function reveil(request: APIRequestContext, info: TestInfo): Promise<number | null> {
  const reponse = await request.get('/api/essai/reveil', { headers: { 'X-Essai-Ferme': fermeDEssai(info) } });
  expect(reponse.status()).toBe(200);
  return ((await reponse.json()) as { reveil: number | null }).reveil;
}

const CINQ_MINUTES = 5 * MILLISECONDES_PAR_MINUTE;
/** Au plus, le temps que le rappel de l'abonnement est retenu, à l'ouverture, en attendant « Ne plus les recevoir ici ». */
const RETENUE_DU_RAPPEL_MS = 2000;

/** Les réglages tels que le serveur les a reçus de l'appli. */
async function reglagesSurLeServeur(request: APIRequestContext, info: TestInfo): Promise<Record<string, unknown>> {
  const recu = await request.get('/api/synchro/recevoir', { headers: { 'X-Essai-Ferme': fermeDEssai(info) } });
  const { lignes } = (await recu.json()) as { lignes: { collection: string; id: string; valeur: unknown }[] };
  return Object.fromEntries(lignes.filter((ligne) => ligne.collection === 'reglages').map((ligne) => [ligne.id, ligne.valeur]));
}

test('recevoir les notifications ici : l’essai, puis les alertes de la veille du serveur, lancée par le réveil de sa base, qui disent ce que dit le bandeau ; heures de silence ; « Ne plus les recevoir ici »', async ({
  page,
  request,
}, info) => {
  const services = await fauxServices();
  try {
    const appareil = await nouvelAppareil();
    await navigateurQuiNotifie(page, { endpoint: `${services.adresse}/push/appareil-1`, p256dh: appareil.p256dh, auth: appareil.auth });
    await surLeServeur(request, info, [COMMUNE, TOMATE]);
    await simulerOpenMeteo(page);
    const ici = surTelephone() ? 'ce téléphone' : 'cet ordinateur';
    const { erreurs, ailleurs } = await ouvrir(page, '/reglages', 'Réglages');

    // « Recevoir les notifications » : l'accord du navigateur, puis l'abonnement chez le serveur.
    const bloc = page.getByRole('group', { name: `Notifications sur ${ici}` });
    await expect(bloc).toContainText(`Éteintes sur ${ici}. Une fois allumées, les alertes arrivent même appli fermée, comme un message.`);
    await bloc.getByRole('button', { name: `Recevoir les notifications sur ${ici}` }).click();
    await expect(bloc.getByRole('status')).toHaveText(
      'C’est fait : les alertes arriveront sur cet appareil, même appli fermée. « Envoyer une notification d’essai » permet de le vérifier.',
    );
    await expect(bloc).toContainText(`Allumées sur ${ici} : les alertes arrivent même appli fermée.`);
    // Le réveil de la base est posé : sa veille partira dans 5 minutes, même appli fermée.
    const premierReveil = await reveil(request, info);
    expect(premierReveil).toBeGreaterThan(Date.now());
    expect(premierReveil).toBeLessThanOrEqual(Date.now() + CINQ_MINUTES);

    // L'essai, à cet appareil seul : chiffré pour lui, signé au nom de l'appli.
    await bloc.getByRole('button', { name: 'Envoyer une notification d’essai' }).click();
    await expect(bloc.getByRole('status')).toHaveText('Notification d’essai envoyée : elle arrive dans quelques secondes.');
    expect(services.recus).toHaveLength(1);
    const [essai] = services.recus;
    expect(essai?.chemin).toBe('/push/appareil-1');
    expect(essai?.entetes).toMatchObject({ 'content-encoding': 'aes128gcm', ttl: '600', urgency: 'high', topic: 'essai' });
    expect(essai?.entetes.authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=B[\w-]{86}$/);
    expect(JSON.parse(await dechiffrer(essai!.corps, appareil))).toEqual(NOTIFICATION_D_ESSAI);

    // Heures de silence de 12 h à 15 h, communes aux deux appareils : rien ne part à 14 h 05.
    const silence = page.getByRole('group', { name: 'Heures de silence' });
    await silence.getByRole('switch', { name: 'Heures de silence' }).check();
    await expect(silence).toContainText('Allumées. Pendant ces heures, pas de notification : elles partent à la fin du silence');
    await expect(silence.getByLabel('De', { exact: true })).toHaveValue('21:00');
    await expect(silence.getByLabel('À', { exact: true })).toHaveValue('06:00');
    await silence.getByLabel('De', { exact: true }).fill('12:00');
    await silence.getByLabel('À', { exact: true }).fill('15:00');
    expect(await textesTropPetits(page)).toEqual([]);
    expect(await ciblesTropPetites(page)).toEqual([]);
    expect(await debordement(page)).toBe(0);
    await expect
      .poll(() => reglagesSurLeServeur(request, info))
      .toMatchObject({ 'notifications.silence': true, 'notifications.silence-de': '12:00', 'notifications.silence-a': '15:00' });
    const openMeteo = `${services.adresse}/v1/forecast`;
    expect(await veiller(request, info, MAINTENANT, openMeteo)).toEqual({ etat: 'silence', notifiees: [] });
    expect(services.recus).toHaveLength(1);

    // À 15 h, le silence fini, le réveil de la base sonne : une notification par alerte des 3 jours à venir, puis le réveil suivant.
    await sonner(request, info, new Date('2026-12-01T15:00:00+01:00'), openMeteo);
    await expect.poll(() => services.recus.length).toBe(5);
    const reveilSuivant = await reveil(request, info);
    expect(reveilSuivant).toBeGreaterThan(Date.now());
    expect(reveilSuivant).toBeLessThanOrEqual(Date.now() + CINQ_MINUTES);
    const alertes = services.recus.slice(1);
    expect(alertes.map((recu) => [recu.chemin, recu.entetes.ttl, recu.entetes.topic])).toEqual(
      ['gel-2026-12-01', 'purge-2026-12-01', 'gel-2026-12-02', 'gel-2026-12-03'].map((sujet) => ['/push/appareil-1', '43200', sujet]),
    );
    const contenus = await Promise.all(alertes.map(async (recu) => JSON.parse(await dechiffrer(recu.corps, appareil)) as { titre: string; texte: string; adresse: string }));
    expect(contenus.every((contenu) => contenu.titre === 'Irrigation' && contenu.adresse === '/')).toBe(true);
    // Chacune dit ce que dit sa ligne du bandeau rouge de la Météo.
    await page.getByRole('button', { name: 'Retour' }).click();
    const bandeau = page.getByRole('region', { name: 'Alerte météo' });
    await expect(bandeau.locator('.texte-d-alerte')).toHaveText(contenus.map((contenu) => `${contenu.texte} Régler`));
    // Le serveur dit les avoir toutes notifiées : la pastille « notification envoyée » (D-039).
    await expect(bandeau.locator('.etiquette')).toHaveText('notification envoyée');

    // Une seule fois par alerte et par jour visé : la veille suivante n'envoie rien.
    expect(await veiller(request, info, new Date('2026-12-01T15:05:00+01:00'), openMeteo)).toEqual({ etat: 'fait', notifiees: [] });
    expect(services.recus).toHaveLength(5);

    // « Ne plus les recevoir ici », touché dès l'ouverture : le serveur oublie l'appareil, même si le rappel de
    // l'abonnement, parti à l'ouverture, tarde. Ce rappel est retenu jusqu'à l'oubli, ou au plus quelques secondes.
    const oubliFait = page.waitForEvent('requestfinished', { predicate: (requete) => requete.url().endsWith('/api/notifications/desabonnement') });
    await page.route('**/api/notifications/abonnement', async (route) => {
      await Promise.race([oubliFait, new Promise((fini) => setTimeout(fini, RETENUE_DU_RAPPEL_MS))]);
      await route.continue();
    });
    const rappelFait = page.waitForEvent('requestfinished', { predicate: (requete) => requete.url().endsWith('/api/notifications/abonnement') });
    await page.goto('/reglages');
    await bloc.getByRole('button', { name: 'Ne plus les recevoir ici' }).click();
    await expect(bloc.getByRole('status')).toHaveText('Cet appareil ne recevra plus les notifications. Les bandeaux restent visibles dans l’appli.');
    await expect(bloc.getByRole('button', { name: `Recevoir les notifications sur ${ici}` })).toBeVisible();
    await rappelFait;
    const oubli = await request.post('/api/notifications/essai', { headers: { 'X-Essai-Ferme': fermeDEssai(info) }, data: { adresse: `${services.adresse}/push/appareil-1` } });
    expect(await oubli.json()).toEqual({ envoyee: false });
    // Sans appareil abonné, le réveil qui sonne ne se repose plus.
    await sonner(request, info, new Date('2026-12-01T15:10:00+01:00'), openMeteo);
    await expect.poll(() => reveil(request, info)).toBeNull();
    expect(services.recus).toHaveLength(5);
    expect(erreurs).toEqual([]);
    // La page elle-même ne joint qu'Open-Meteo (simulé) : jamais le service de notification.
    expect(ailleurs.filter((adresse) => new URL(adresse).hostname !== 'api.open-meteo.com')).toEqual([]);
  } finally {
    await services.fermer();
  }
});

const RAPPEL = 'Rappel « Pensez au programmateur ce soir »';

test('le rappel du soir : allumé dans les réglages, à l’heure choisie, il part une fois par soir quand des vannes sont à régler, à chaque appareil abonné ; son interrupteur est aussi dans « Ce soir, au programmateur »', async ({
  page,
  request,
}, info) => {
  const services = await fauxServices();
  try {
    const appareil = await nouvelAppareil();
    await navigateurQuiNotifie(page, { endpoint: `${services.adresse}/push/appareil-1`, p256dh: appareil.p256dh, auth: appareil.auth });
    // B1 nord mardi et mercredi : 12 mm en deux nuits, 6 mm à 6 mm/h, 1 h 00 chaque soir au programmateur.
    await surLeServeur(request, info, [
      { collection: 'reglages', id: 'mm-par-heure.aspersion.blocs', valeur: 6 },
      { collection: 'planning', id: '2026-11-30.aspersion.B1n', valeur: { jours: [false, true, true, false, false, false, false], mm: 12 } },
    ]);
    const ici = surTelephone() ? 'ce téléphone' : 'cet ordinateur';
    const { erreurs, ailleurs } = await ouvrir(page, '/reglages', 'Réglages');

    // Éteint au départ ; allumé, son heure, 18 h 30 proposé ; sans notifications ici, l'appli dit où les allumer.
    const rappel = page.getByRole('group', { name: 'Rappel du soir' });
    const interrupteur = rappel.getByRole('switch', { name: RAPPEL });
    await expect(interrupteur).not.toBeChecked();
    await expect(rappel).toContainText('Éteint. Facultatif : une notification en fin de journée, les soirs où des vannes sont à régler.');
    await interrupteur.check();
    await expect(rappel).toContainText('Allumé : une notification à l’heure choisie, les soirs où « Ce soir, au programmateur » a des vannes à régler.');
    const heure = rappel.getByLabel('Heure du rappel');
    await expect(heure).toHaveValue('18:30');
    await expect(rappel).toContainText(`Sur ${ici}, les notifications sont éteintes : « Recevoir les notifications », dans la rubrique « Alertes météo », les allume.`);
    await page.getByRole('group', { name: `Notifications sur ${ici}` }).getByRole('button', { name: `Recevoir les notifications sur ${ici}` }).click();
    await expect(rappel).toContainText('Il arrive sur chaque appareil qui reçoit les notifications.');
    await expect(rappel).not.toContainText('éteintes');
    await heure.fill('18:45');
    expect(await textesTropPetits(page)).toEqual([]);
    expect(await ciblesTropPetites(page)).toEqual([]);
    expect(await debordement(page)).toBe(0);
    await expect.poll(() => reglagesSurLeServeur(request, info)).toMatchObject({ 'programmateur.rappel': true, 'programmateur.rappel-heure': '18:45' });

    // 18 h 44 : pas encore. 18 h 45 : il part, avec la liste du soir. 18 h 50 : déjà parti ce soir.
    const openMeteo = `${services.adresse}/v1/forecast`;
    expect(await veiller(request, info, new Date('2026-12-01T18:44:00+01:00'), openMeteo)).toEqual({ etat: 'sans-commune', notifiees: [] });
    expect(services.recus).toHaveLength(0);
    expect(await veiller(request, info, new Date('2026-12-01T18:45:00+01:00'), openMeteo)).toEqual({ etat: 'sans-commune', notifiees: [], rappel: true });
    expect(services.recus).toHaveLength(1);
    const [recu] = services.recus;
    expect(recu?.chemin).toBe('/push/appareil-1');
    expect(recu?.entetes).toMatchObject({ 'content-encoding': 'aes128gcm', ttl: '10800', topic: 'rappel-du-soir' });
    expect(JSON.parse(await dechiffrer(recu!.corps, appareil))).toEqual({
      titre: 'Irrigation',
      texte: 'Pensez au programmateur ce soir : 1 vanne, 1 h 00.',
      etiquette: 'rappel-du-soir',
      adresse: '/semaine',
    });
    expect(await veiller(request, info, new Date('2026-12-01T18:50:00+01:00'), openMeteo)).toEqual({ etat: 'sans-commune', notifiees: [] });
    expect(services.recus).toHaveLength(1);

    // Dans « Ce soir, au programmateur » : le même interrupteur, avec l'heure choisie.
    await page.goto('/semaine');
    await expect(page.getByRole('heading', { level: 1, name: 'Semaine' })).toBeVisible();
    await ouvrirListe(page, 'Toute la semaine');
    const soir = carte(page, 'Ce soir, au programmateur');
    await expect(soir.getByRole('switch', { name: RAPPEL })).toBeChecked();
    await expect(soir).toContainText('à 18 h 45');
    await soir.getByRole('switch', { name: RAPPEL }).uncheck();
    await expect(soir).toContainText('éteint (heure dans les réglages)');
    await expect.poll(() => reglagesSurLeServeur(request, info)).toMatchObject({ 'programmateur.rappel': false });
    // Éteint : mercredi soir, B1 nord à régler, mais pas de rappel.
    expect(await veiller(request, info, new Date('2026-12-02T18:45:00+01:00'), openMeteo)).toEqual({ etat: 'sans-commune', notifiees: [] });
    expect(services.recus).toHaveLength(1);
    expect(erreurs).toEqual([]);
    expect(ailleurs.filter((adresse) => new URL(adresse).hostname !== 'api.open-meteo.com')).toEqual([]);
  } finally {
    await services.fermer();
  }
});

test('notifications bloquées dans le navigateur : l’appli dit comment les permettre', async ({ page }) => {
  await page.addInitScript(() => {
    class Notification {
      static readonly permission = 'denied';
      static async requestPermission() {
        return 'denied';
      }
    }
    const inscription = { pushManager: { getSubscription: async () => null }, update: async () => undefined };
    Object.defineProperty(window, 'Notification', { value: Notification, configurable: true });
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register: async () => inscription, getRegistration: async () => inscription, ready: Promise.resolve(inscription) },
      configurable: true,
    });
  });
  const ici = surTelephone() ? 'ce téléphone' : 'cet ordinateur';
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const bloc = page.getByRole('group', { name: `Notifications sur ${ici}` });
  await expect(bloc).toContainText(`Bloquées pour l’appli sur ${ici}. Pour les permettre, dans Chrome`);
  await expect(bloc.getByRole('button')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('sans service worker ni notifications dans ce navigateur : l’appli le dit, les bandeaux restent', async ({ page }) => {
  const ici = surTelephone() ? 'ce téléphone' : 'cet ordinateur';
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const bloc = page.getByRole('group', { name: `Notifications sur ${ici}` });
  await expect(bloc).toContainText('Ce navigateur ne peut pas recevoir les notifications de l’appli. Les bandeaux de la Météo restent visibles à l’ouverture.');
  await expect(bloc.getByRole('button')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});
