import { expect, test, type Page } from '@playwright/test';

/**
 * La page d'accueil du socle, servie comme en ligne : aux couleurs de la
 * charte, lisible (texte de 16 px au moins, rien qui déborde), sans erreur,
 * sans rien charger d'un autre site, et installable (manifeste et icônes).
 */

/** Ouvre une page en relevant les erreurs de la console et les demandes vers un autre site. */
async function ouvrir(page: Page, chemin = '/') {
  const origine = new URL(test.info().project.use.baseURL ?? '').origin;
  const erreurs: string[] = [];
  const ailleurs: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') erreurs.push(message.text());
  });
  page.on('pageerror', (erreur) => erreurs.push(erreur.message));
  page.on('request', (demande) => {
    const adresse = new URL(demande.url());
    if (adresse.protocol.startsWith('http') && adresse.origin !== origine) ailleurs.push(demande.url());
  });
  const reponse = await page.goto(chemin);
  await expect(page.getByRole('heading', { level: 1, name: 'Bienvenue' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return { reponse, erreurs, ailleurs };
}

test('la page d’accueil s’affiche aux couleurs de la charte, sans erreur', async ({ page }) => {
  const { reponse, erreurs, ailleurs } = await ouvrir(page);
  expect(reponse?.status()).toBe(200);
  await expect(page).toHaveTitle('Irrigation de la ferme');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('banner')).toContainText('Irrigation de la ferme');
  await expect(page.getByRole('main')).toContainText('L’application est en préparation');

  const logo = page.locator('.haut-logo');
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);

  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 248, 248)');
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(17, 17, 17)');
  await expect(page.locator('.bloc')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('.bloc')).toHaveCSS('border-radius', '12px');

  expect(erreurs, 'erreurs de la console (une politique de sécurité enfreinte en est une)').toEqual([]);
  expect(ailleurs, 'demandes vers un autre site').toEqual([]);
});

test('les trois polices de la charte viennent du site et sont employées', async ({ page }) => {
  await ouvrir(page);
  const polices = await page.evaluate(() =>
    [...document.fonts].filter((police) => police.status === 'loaded').map((police) => police.family.replaceAll('"', '')),
  );
  expect(polices.sort()).toEqual(['Bricolage Grotesque', 'DM Sans', 'Open Sans']);
  await expect(page.locator('.titre-page')).toHaveCSS('font-family', /^"Bricolage Grotesque"/);
  await expect(page.locator('.haut-nom')).toHaveCSS('font-family', /^"DM Sans"/);
  await expect(page.locator('.bloc p')).toHaveCSS('font-family', /^"Open Sans"/);
});

test('texte de 16 px au moins, et rien ne déborde de l’écran', async ({ page }) => {
  await ouvrir(page);
  const tropPetits = await page.evaluate(() => {
    const petits: string[] = [];
    const parcours = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let noeud = parcours.nextNode(); noeud; noeud = parcours.nextNode()) {
      const element = noeud.parentElement;
      if (!element || !noeud.textContent?.trim() || element.closest('noscript')) continue;
      const taille = Number.parseFloat(getComputedStyle(element).fontSize);
      if (taille < 16) petits.push(`${noeud.textContent.trim()} (${taille} px)`);
    }
    return petits;
  });
  expect(tropPetits).toEqual([]);
  const debord = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(debord).toBeLessThanOrEqual(0);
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
  expect(entetes['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(entetes['x-content-type-options']).toBe('nosniff');
  expect(entetes['referrer-policy']).toBe('no-referrer');
});

test('une adresse de l’appli encore inconnue ouvre l’appli', async ({ page }) => {
  const { reponse, erreurs } = await ouvrir(page, '/semaine');
  expect(reponse?.status()).toBe(200);
  expect(erreurs).toEqual([]);
});
