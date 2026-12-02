import type { Page } from '@playwright/test';
import { expect, ouvrir, test } from './outils.ts';

/**
 * L'ouverture sans réseau (cahier des charges, § 7 ; § 7 quinquies :
 * « ouverture sans réseau ≤ 1 s »), avec le vrai service worker de l'appli
 * compilée : après une première visite, l'appli s'ouvre depuis l'appareil,
 * sans réseau, à toutes ses adresses ; le serveur et la connexion par code ne
 * passent jamais par la réserve de l'appareil.
 */

// Ces parcours seuls laissent le navigateur installer le service worker (voir playwright.config.ts).
test.use({ serviceWorkers: 'allow' });

/** Attend que le service worker ait gardé les fichiers de l'appli et serve cette page. */
async function reserveEnPlace(page: Page): Promise<void> {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { message: 'la page est servie par le service worker' }).toBe(true);
}

test('sans réseau, l’appli s’ouvre depuis l’appareil, en moins d’une seconde, à toutes ses adresses', async ({ page, context }) => {
  const { erreurs } = await ouvrir(page, '/', 'Météo');
  await reserveEnPlace(page);
  const reserve = await page.evaluate(async () => {
    const noms = await caches.keys();
    const adresses = (await (await caches.open(noms[0] ?? '')).keys()).map((demande) => new URL(demande.url).pathname);
    return { noms, adresses };
  });
  expect(reserve.noms).toEqual([expect.stringMatching(/^irrigation-[0-9a-f]{12}$/)]);
  expect(reserve.adresses).toEqual(expect.arrayContaining(['/', '/favicon.svg', '/manifest.webmanifest']));
  expect(reserve.adresses.filter((adresse) => adresse.startsWith('/assets/'))).toHaveLength(5);
  expect(erreurs).toEqual([]);

  // Sans réseau, seuls les échanges avec le serveur échouent (l'appli le dit : « Hors réseau »).
  const echecs: string[] = [];
  page.on('requestfailed', (demande) => echecs.push(new URL(demande.url()).pathname));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  const affichee = await page.evaluate(() => performance.getEntriesByName('appli-affichee')[0]?.startTime ?? null);
  expect(affichee, 'l’appli est à l’écran').not.toBeNull();
  expect(affichee ?? Number.POSITIVE_INFINITY, 'en moins d’une seconde (§ 7 quinquies)').toBeLessThan(1000);
  // La mesure chiffrée de l'étape (§ 7 quinquies), dans le journal des parcours.
  console.log(`Ouverture sans réseau (${test.info().project.name}) : ${Math.round(affichee ?? 0)} ms`);
  await expect(page.locator('.pastille')).toHaveText('Hors réseau');

  for (const [chemin, titre] of [['/reglages', 'Réglages'], ['/semaine', 'Semaine'], ['/une-adresse-inconnue', 'Météo']] as const) {
    await page.goto(chemin);
    await expect(page.getByRole('heading', { level: 1, name: titre }), chemin).toBeVisible();
  }
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => [...document.fonts].filter((police) => police.status === 'error').map((police) => police.family)), 'polices gardées aussi').toEqual([]);
  expect(echecs.length, 'l’appli a essayé de joindre le serveur').toBeGreaterThan(0);
  expect(echecs.filter((chemin) => !chemin.startsWith('/api/')), 'rien d’autre ne manque').toEqual([]);
});

test('le serveur et la connexion par code ne passent jamais par la réserve de l’appareil', async ({ page, context }) => {
  await ouvrir(page, '/reglages', 'Réglages');
  await reserveEnPlace(page);
  const reponses: { adresse: string; reserve: boolean }[] = [];
  page.on('response', (reponse) => reponses.push({ adresse: new URL(reponse.url()).pathname, reserve: reponse.fromServiceWorker() }));
  await page.reload();
  await expect(page.getByText('À jour avec le serveur.')).toBeVisible();
  expect(reponses.find((r) => r.adresse === '/reglages')?.reserve, 'la page vient de l’appareil').toBe(true);
  expect(reponses.filter((r) => r.adresse.startsWith('/assets/')).every((r) => r.reserve), 'ses fichiers aussi').toBe(true);
  const duServeur = reponses.filter((r) => r.adresse.startsWith('/api/'));
  expect(duServeur.length, 'l’échange avec le serveur a eu lieu').toBeGreaterThan(0);
  expect(duServeur.every((r) => !r.reserve), 'et il est passé par le réseau').toBe(true);

  // « Se reconnecter » mène toujours au réseau, jamais à une page gardée.
  await context.setOffline(true);
  await expect(page.goto('/api/connexion')).rejects.toThrow(/ERR_INTERNET_DISCONNECTED/);
});
