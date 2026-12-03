import { ciblesTropPetites, debordement, expect, ouvrir, surTelephone, test, textesTropPetits } from './outils.ts';

/**
 * Le cadre de l'appli, servi comme en ligne : aux couleurs de la charte,
 * lisible (texte de 16 px au moins, cibles de 48 px au moins, rien qui
 * déborde), sans erreur, sans rien charger d'un autre site, installable, et
 * ses trois onglets et ses réglages joignables.
 */

test('l’accueil s’affiche aux couleurs de la charte, sans erreur', async ({ page }) => {
  const { reponse, erreurs, ailleurs } = await ouvrir(page);
  expect(reponse?.status()).toBe(200);
  await expect(page).toHaveTitle('Irrigation de la ferme');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Choisissez d’abord votre commune');

  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 248, 248)');
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(17, 17, 17)');
  await expect(page.locator('.bloc').first()).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('.bloc').first()).toHaveCSS('border-radius', '12px');

  expect(erreurs, 'erreurs de la console (une politique de sécurité enfreinte en est une)').toEqual([]);
  expect(ailleurs, 'demandes vers un autre site').toEqual([]);
});

test('barre du haut anthracite et onglets en bas sur le téléphone, menu à gauche sur l’ordinateur', async ({ page }) => {
  await ouvrir(page);
  const haut = page.getByRole('banner');
  if (surTelephone()) {
    await expect(haut).toHaveCSS('background-color', 'rgb(55, 55, 55)');
    await expect(haut).toContainText('Irrigation');
    await expect(haut.getByRole('button', { name: 'Réglages' })).toBeVisible();
    await expect(page.locator('nav.bas')).toBeVisible();
    await expect(page.locator('nav.cote')).toBeHidden();
  } else {
    await expect(haut).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(page.locator('nav.cote')).toBeVisible();
    await expect(page.locator('nav.cote')).toHaveCSS('background-color', 'rgb(231, 241, 238)');
    await expect(page.locator('nav.bas')).toBeHidden();
  }
  // La date du jour, à l'heure de la ferme.
  const jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(new Date());
  await expect(haut).toContainText(jour);
});

test('les trois polices de la charte viennent du site et sont employées', async ({ page }) => {
  await ouvrir(page);
  const polices = await page.evaluate(() =>
    [...document.fonts].filter((police) => police.status === 'loaded').map((police) => police.family.replaceAll('"', '')),
  );
  expect(polices.sort()).toEqual(['Bricolage Grotesque', 'DM Sans', 'Open Sans']);
  await expect(page.locator('.titre-page')).toHaveCSS('font-family', /^"Bricolage Grotesque"/);
  await expect(page.locator('.haut-titre')).toHaveCSS('font-family', /^"DM Sans"/);
  await expect(page.locator('.bloc p').first()).toHaveCSS('font-family', /^"Open Sans"/);
});

for (const [chemin, titre] of [
  ['/', 'Météo'],
  ['/semaine', 'Semaine'],
  ['/compteurs', 'Compteurs'],
  ['/reglages', 'Réglages'],
] as const) {
  test(`${titre} : texte de 16 px au moins, cibles de 48 px au moins, rien ne déborde`, async ({ page }) => {
    const { erreurs } = await ouvrir(page, chemin, titre);
    if (chemin === '/reglages') await page.getByRole('button', { name: /Surfaces des zones/ }).click();
    expect(await textesTropPetits(page)).toEqual([]);
    expect(await ciblesTropPetites(page)).toEqual([]);
    expect(await debordement(page)).toBeLessThanOrEqual(0);
    expect(erreurs).toEqual([]);
  });
}

test('les onglets mènent à leur écran, et « retour » ramène au précédent', async ({ page }) => {
  await ouvrir(page);
  const menu = page.locator(surTelephone() ? 'nav.bas' : 'nav.cote');
  await expect(menu.getByRole('link', { name: 'Météo' })).toHaveAttribute('aria-current', 'page');

  await menu.getByRole('link', { name: 'Semaine', exact: true }).click();
  await expect(page).toHaveURL(/\/semaine$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Semaine' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Semaine', exact: true })).toHaveAttribute('aria-current', 'page');

  await menu.getByRole('link', { name: 'Compteurs' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compteurs' })).toBeVisible();

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Semaine' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
});

test('l’engrenage ouvre les réglages, « Retour » revient à l’écran d’avant', async ({ page }) => {
  await ouvrir(page, '/compteurs', 'Compteurs');
  if (surTelephone()) await page.getByRole('banner').getByRole('button', { name: 'Réglages' }).click();
  else await page.locator('nav.cote').getByRole('link', { name: 'Réglages' }).click();
  await expect(page).toHaveURL(/\/reglages$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
  if (surTelephone()) await expect(page.locator('nav.bas')).toBeHidden();

  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compteurs' })).toBeVisible();
});

test('ouverts directement, les réglages reviennent à l’accueil', async ({ page }) => {
  await ouvrir(page, '/reglages', 'Réglages');
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('appli installable : manifeste, icônes et icônes de l’onglet servis', async ({ page, request }) => {
  await ouvrir(page);
  const lien = page.locator('link[rel="manifest"]');
  await expect(lien).toHaveAttribute('crossorigin', 'use-credentials');

  const manifeste = await request.get('/manifest.webmanifest');
  expect(manifeste.status()).toBe(200);
  const contenu = (await manifeste.json()) as { theme_color: string; icons: { src: string; purpose: string }[] };
  expect(contenu.theme_color).toBe('#0b694d');
  expect(contenu.icons.filter((icone) => icone.purpose === 'maskable')).toHaveLength(2);

  for (const icone of contenu.icons) {
    const reponse = await request.get(icone.src);
    expect(reponse.status(), icone.src).toBe(200);
    expect(reponse.headers()['content-type'], icone.src).toBe('image/png');
  }
  for (const [chemin, type] of [['/favicon.svg', 'image/svg+xml'], ['/favicon.ico', 'image/'], ['/apple-touch-icon.png', 'image/png']]) {
    const reponse = await request.get(chemin as string);
    expect(reponse.status(), chemin).toBe(200);
    expect(reponse.headers()['content-type'], chemin).toContain(type);
  }
});

test('en-têtes de sécurité : rien d’un autre site, aucun cadre, pas de devinette de type', async ({ request }) => {
  const reponse = await request.get('/');
  const entetes = reponse.headers();
  expect(entetes['content-security-policy']).toContain("default-src 'self'");
  // Seule exception, nommée : la météo lue chez Open-Meteo (§ 4.1).
  expect(entetes['content-security-policy']).toContain("connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com;");
  expect(entetes['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(entetes['x-content-type-options']).toBe('nosniff');
  expect(entetes['referrer-policy']).toBe('no-referrer');
});

test('une adresse de l’appli encore inconnue ouvre l’accueil', async ({ page }) => {
  const { reponse, erreurs } = await ouvrir(page, '/inconnue');
  expect(reponse?.status()).toBe(200);
  expect(erreurs).toEqual([]);
});
