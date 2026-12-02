import type { Browser, BrowserContext } from '@playwright/test';
import { expect, fermeDEssai, ouvrir, saisir, surTelephone, test } from './outils.ts';

/**
 * La synchronisation (cahier des charges, § 7), avec le vrai serveur local et
 * sa base : mêmes données sur le téléphone et l'ordinateur ; une saisie faite
 * sans réseau ou connexion expirée n'est jamais perdue (règle a) ; en cas de
 * double modification, la plus récente gagne et l'appli le dit (règle b).
 */

const MM_H_BLOCS = 'mm/h : Aspersion des blocs B et BF';
const MM_H_GOUTTE = 'mm/h : Goutte-à-goutte';

/** Une valeur d'état gardée dans la mémoire de l'appareil (src/donnees/indexeddb.ts) ; `null` avant. */
function lireEtatGarde(cle: string): Promise<unknown> {
  return new Promise((ok, echec) => {
    const ouverture = indexedDB.open('irrigation-ferme');
    ouverture.onerror = () => echec(ouverture.error);
    ouverture.onsuccess = () => {
      const base = ouverture.result;
      const lecture = base.transaction('etat').objectStore('etat').get(cle);
      lecture.onerror = () => echec(lecture.error);
      lecture.onsuccess = () => {
        base.close();
        ok(lecture.result ?? null);
      };
    };
  });
}

/** Un ordinateur et un téléphone (écran tactile), sur la même ferme. */
async function deuxAppareils(browser: Browser, ferme: string): Promise<{ ordinateur: BrowserContext; telephone: BrowserContext }> {
  const commun = {
    baseURL: test.info().project.use.baseURL,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    extraHTTPHeaders: { 'X-Essai-Ferme': ferme },
  };
  const ordinateur = await browser.newContext({ ...commun, viewport: { width: 1280, height: 900 } });
  const telephone = await browser.newContext({ ...commun, viewport: { width: 384, height: 832 }, isMobile: true, hasTouch: true });
  return { ordinateur, telephone };
}

test('ce qui est noté sur l’ordinateur arrive sur le téléphone', async ({ browser }, info) => {
  test.skip(surTelephone(), 'les deux appareils sont simulés dans le même parcours');
  const { ordinateur, telephone } = await deuxAppareils(browser, fermeDEssai(info));
  const surOrdinateur = await ordinateur.newPage();
  await ouvrir(surOrdinateur, '/reglages', 'Réglages');
  await expect(surOrdinateur.getByText('À jour avec le serveur.')).toBeVisible();
  await saisir(surOrdinateur, MM_H_BLOCS, '6,5');
  await expect(surOrdinateur.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();
  await expect(surOrdinateur.getByText(/^Dernier échange avec le serveur à \d{1,2} h \d{2}\.$/)).toBeVisible();

  const surTelephoneSimule = await telephone.newPage();
  const { erreurs } = await ouvrir(surTelephoneSimule, '/reglages', 'Réglages');
  await expect(surTelephoneSimule.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('6,5');
  await expect(surTelephoneSimule.getByText('10 mm à 6,5 mm/h = 1 h 32.')).toBeVisible();
  await expect(surTelephoneSimule.getByText('modifié sur')).toHaveCount(0);
  expect(erreurs).toEqual([]);
  await ordinateur.close();
  await telephone.close();
});

test('un échange fini avant que l’écran n’écoute se voit quand même', async ({ page, request }, info) => {
  // Sur le serveur, une valeur notée sur un autre appareil.
  const ligne = { collection: 'reglages', id: 'mm-par-heure.goutte-a-goutte', valeur: 2, efface: false, modifieLe: Date.now(), appareil: 'autre-appareil', appareilNom: 'ordinateur' };
  const envoi = await request.post('/api/synchro/envoyer', { headers: { 'X-Essai-Ferme': fermeDEssai(info) }, data: { lignes: [ligne] } });
  expect(await envoi.json()).toEqual({ refus: [], invalides: [] });
  // Horloge de la page arrêtée : l'écran s'affiche et l'échange se fait, mais l'écran ne commence à écouter qu'à la reprise de l'horloge.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
  await page.goto('/reglages');
  await expect.poll(() => page.evaluate(lireEtatGarde, 'synchro.dernier-echange'), { message: 'l’échange est fini' }).not.toBeNull();
  await expect(page.getByText('Pas encore d’échange avec le serveur.'), 'l’écran n’a pas encore été redessiné').toBeVisible();
  await page.clock.resume();
  await expect(page.getByText('À jour avec le serveur.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: MM_H_GOUTTE })).toHaveValue('2');
});

test('sans réseau, la saisie attend dans l’appareil, puis part au retour du réseau', async ({ page, context }) => {
  await ouvrir(page, '/reglages', 'Réglages');
  await expect(page.getByText('À jour avec le serveur.')).toBeVisible();
  const pastille = page.locator('.pastille');
  await expect(pastille).toHaveCount(0);

  await context.setOffline(true);
  await expect(pastille).toHaveText('Hors réseau');
  await saisir(page, MM_H_GOUTTE, '2');
  await expect(page.getByText('1 saisie en attente d’envoi au serveur.')).toBeVisible();
  await expect(page.getByText('Hors réseau : vos saisies partiront au retour du réseau.')).toBeVisible();
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  await expect(pastille, 'la pastille est aussi sur les onglets').toHaveText('Hors réseau');

  // Le retour du réseau relance l'échange de lui-même.
  await context.setOffline(false);
  await expect(pastille).toHaveCount(0);
  await page.goto('/reglages');
  await expect(page.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();
  await expect(page.getByText('À jour avec le serveur.')).toBeVisible();
});

test('double modification : la plus récente gagne, et le téléphone le dit', async ({ browser }, info) => {
  test.skip(surTelephone(), 'les deux appareils sont simulés dans le même parcours');
  const { ordinateur, telephone } = await deuxAppareils(browser, fermeDEssai(info));
  const surTel = await telephone.newPage();
  await ouvrir(surTel, '/reglages', 'Réglages');
  await expect(surTel.getByText('À jour avec le serveur.')).toBeVisible();
  // Le téléphone, sans réseau, note 6 mm/h…
  await telephone.setOffline(true);
  await saisir(surTel, MM_H_BLOCS, '6');
  await expect(surTel.getByText('1 saisie en attente d’envoi au serveur.')).toBeVisible();
  // … puis l'ordinateur note 7 mm/h, plus tard.
  const surOrdi = await ordinateur.newPage();
  await ouvrir(surOrdi, '/reglages', 'Réglages');
  await saisir(surOrdi, MM_H_BLOCS, '7');
  await expect(surOrdi.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();

  await telephone.setOffline(false);
  await expect(surTel.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('7');
  await expect(surTel.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();
  const message = surTel.getByRole('status').filter({ hasText: 'la modification la plus récente est gardée' });
  await expect(message).toContainText(/Réglage « mm\/h : aspersion des blocs B et BF » modifié sur l’ordinateur à \d{1,2} h \d{2}\./);
  await message.getByRole('button', { name: 'Compris' }).click();
  await expect(message).toHaveCount(0);
  // « Compris » est gardé dans l'appareil juste après l'écran : un rechargement trop rapide le perdrait.
  await expect.poll(() => surTel.evaluate(lireEtatGarde, 'synchro.remplacements')).toEqual([]);
  await surTel.reload();
  await expect(surTel.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
  await expect(surTel.getByText('modifié sur')).toHaveCount(0);

  await surOrdi.reload();
  await expect(surOrdi.getByText('À jour avec le serveur.')).toBeVisible();
  await expect(surOrdi.getByText('modifié sur'), 'l’ordinateur a gagné : rien à lui dire').toHaveCount(0);
  await ordinateur.close();
  await telephone.close();
});

test('connexion expirée : la saisie reste, « Se reconnecter » ramène à la connexion puis à l’appli', async ({ page }) => {
  // Cloudflare Access renvoie vers sa page de connexion ; l'appli ne suit pas ce renvoi.
  await page.route('**/api/synchro/**', (route) => route.fulfill({ status: 302, headers: { Location: 'https://exemple.cloudflareaccess.com/cdn-cgi/access/login' } }));
  const { ailleurs } = await ouvrir(page, '/reglages', 'Réglages');
  const bandeau = page.getByRole('alert').filter({ hasText: 'Connexion expirée.' });
  await expect(bandeau).toContainText('Vos saisies restent dans cet appareil ; elles partiront après la reconnexion.');
  await saisir(page, MM_H_GOUTTE, '2');
  await expect(page.getByText('1 saisie en attente d’envoi au serveur.')).toBeVisible();
  expect(ailleurs, 'le renvoi n’est pas suivi').toEqual([]);

  await page.unroute('**/api/synchro/**');
  const lien = bandeau.getByRole('link', { name: 'Se reconnecter' });
  await expect(lien).toHaveAttribute('href', '/api/connexion');
  await lien.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
  await page.goto('/reglages');
  await expect(page.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('serveur pas encore en service : l’appli le dit dans les réglages, et garde tout', async ({ page }) => {
  await page.route('**/api/synchro/**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"erreur":"base-absente"}' }));
  await ouvrir(page, '/reglages', 'Réglages');
  await expect(page.getByText('Le serveur n’est pas encore en service : vos saisies restent dans cet appareil et partiront dès qu’il le sera.')).toBeVisible();
  await saisir(page, MM_H_GOUTTE, '2');
  await expect(page.getByText('1 saisie en attente d’envoi au serveur.')).toBeVisible();
  await expect(page.getByRole('alert'), 'pas d’alarme : ce n’est pas une panne').toHaveCount(0);
  await expect(page.locator('.pastille')).toHaveCount(0);
});

test('le serveur refuse ce qui ne vient pas de l’appli, et ne se met jamais en cache', async ({ request }, info) => {
  const entetes = { 'X-Essai-Ferme': fermeDEssai(info) };
  const recu = await request.get('/api/synchro/recevoir', { headers: entetes });
  expect(recu.status()).toBe(200);
  expect(await recu.json()).toMatchObject({ lignes: [], curseur: 0, suite: false });
  expect(recu.headers()['cache-control']).toBe('no-store');
  expect(recu.headers()['x-content-type-options']).toBe('nosniff');
  expect(recu.headers()['content-security-policy']).toBe("default-src 'none'; frame-ancestors 'none'");

  const texte = await request.post('/api/synchro/envoyer', { headers: { ...entetes, 'Content-Type': 'text/plain' }, data: 'bonjour' });
  expect([texte.status(), await texte.json()]).toEqual([415, { erreur: 'format' }]);
  const autreSite = await request.post('/api/synchro/envoyer', { headers: { ...entetes, 'Sec-Fetch-Site': 'cross-site' }, data: { lignes: [] } });
  expect([autreSite.status(), await autreSite.json()]).toEqual([403, { erreur: 'origine' }]);
  const malFormee = await request.post('/api/synchro/envoyer', { headers: entetes, data: { lignes: [{ collection: 'reglages', id: 'mm-par-heure.goutte-a-goutte', valeur: 0 }] } });
  expect(await malFormee.json()).toEqual({ refus: [], invalides: [{ collection: 'reglages', id: 'mm-par-heure.goutte-a-goutte' }] });

  const connexion = await request.get('/api/connexion', { maxRedirects: 0 });
  expect([connexion.status(), connexion.headers()['location']]).toEqual([302, '/']);
  const inconnue = await request.get('/api/inconnue');
  expect([inconnue.status(), await inconnue.json()]).toEqual([404, { erreur: 'introuvable' }]);
});
