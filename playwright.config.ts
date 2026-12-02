import { defineConfig, devices } from '@playwright/test';

/**
 * Parcours navigateur : l'appli compilée (`pnpm build`), servie par
 * `wrangler dev` comme Cloudflare la servira en ligne (fichiers, en-têtes de
 * sécurité de public/_headers, adresses inconnues), avec le serveur et une
 * base locale (environnement « essai » de wrangler.jsonc, jamais déployé ;
 * une ferme par parcours, voir e2e/outils.ts). Aucun appel extérieur.
 */
const PORT = 8788;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  // Un parcours attend une condition, jamais une durée : ces délais ne sont
  // que des garde-fous contre un blocage.
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: BASE_URL,
    // Conservés en cas d'échec seulement : un échec doit se comprendre sans être reproduit.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    // Sans le service worker, chaque parcours voit le réseau tel quel ; ceux
    // de l'ouverture sans réseau le permettent (e2e/hors-reseau.spec.ts).
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    // Le téléphone de référence du cahier des charges (§ 7 quinquies) : Samsung
    // Galaxy A16, 384 × 832 points à l'écran, Chrome pour Android.
    {
      name: 'telephone',
      use: { ...devices['Pixel 7'], viewport: { width: 384, height: 832 }, screen: { width: 384, height: 832 }, deviceScaleFactor: 2.8125 },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm exec wrangler dev --env essai --ip 127.0.0.1 --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: { WRANGLER_SEND_METRICS: 'false' },
  },
});
