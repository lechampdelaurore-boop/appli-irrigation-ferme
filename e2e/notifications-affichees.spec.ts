import type { Page } from '@playwright/test';
import { expect, ouvrir, test } from './outils.ts';

/**
 * Le service worker de l'appli compilée montre les notifications reçues
 * (src/hors-reseau/sw.ts, D-035) : Chrome lui remet un message comme le
 * ferait son service de notification (outil de développement « Push »), et
 * le parcours lit les notifications affichées. Un message illisible, ou qui
 * voudrait ouvrir un autre site, donne la notification par défaut. Le
 * toucher sur une notification, qui ouvre l'appli, demande un vrai geste :
 * il n'est pas essayé ici.
 */

// Ces parcours laissent le navigateur installer le service worker (voir
// playwright.config.ts), dans le Chromium complet : la version allégée des
// parcours ne sait pas afficher de notification.
test.use({ serviceWorkers: 'allow', channel: 'chromium' });

type Affichee = { titre: string; texte: string; etiquette: string; icone: string; donnees: unknown };

function affichees(page: Page): Promise<Affichee[]> {
  return page.evaluate(async () => {
    const inscription = await navigator.serviceWorker.ready;
    const notifications = await inscription.getNotifications();
    return notifications
      .map((n) => ({ titre: n.title, texte: n.body, etiquette: n.tag, icone: n.icon, donnees: n.data as unknown }))
      .sort((a, b) => (a.etiquette < b.etiquette ? -1 : 1));
  });
}

test('chaque message reçu devient une notification : titre, texte, étiquette, icône de l’appli ; même étiquette, elle remplace la précédente', async ({ page, context }) => {
  await context.grantPermissions(['notifications'], { origin: new URL(test.info().project.use.baseURL ?? '').origin });
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const cdp = await context.newCDPSession(page);
  const inscrit = new Promise<string>((trouve) => {
    cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const active = registrations.find((r) => !r.isDeleted);
      if (active) trouve(active.registrationId);
    });
  });
  await cdp.send('ServiceWorker.enable');
  const registrationId = await inscrit;
  const origine = new URL(page.url()).origin;
  const remettre = (data: string) => cdp.send('ServiceWorker.deliverPushMessage', { origin: origine, registrationId, data });

  await remettre(JSON.stringify({ titre: 'Irrigation', texte: 'Gel jeudi 3 : −1 °C. Tomate à protéger.', etiquette: 'gel-2026-12-03', adresse: '/' }));
  const icone = `${origine}/icones/icone-192.png`;
  await expect
    .poll(() => affichees(page))
    .toEqual([{ titre: 'Irrigation', texte: 'Gel jeudi 3 : −1 °C. Tomate à protéger.', etiquette: 'gel-2026-12-03', icone, donnees: { adresse: '/' } }]);

  // La prévision s'aggrave : la nouvelle remplace l'ancienne, elle ne s'empile pas.
  await remettre(JSON.stringify({ titre: 'Irrigation', texte: 'Gel jeudi 3 : −3 °C. Tomate à protéger.', etiquette: 'gel-2026-12-03', adresse: '/' }));
  await expect.poll(() => affichees(page)).toEqual([{ titre: 'Irrigation', texte: 'Gel jeudi 3 : −3 °C. Tomate à protéger.', etiquette: 'gel-2026-12-03', icone, donnees: { adresse: '/' } }]);

  // Un message illisible, ou qui ouvrirait un autre site : la notification par défaut.
  for (const message of ['pas du JSON', JSON.stringify({ titre: 'Irrigation', texte: 'Cliquez ici', etiquette: 'piege', adresse: 'https://autre.exemple/' })]) {
    await remettre(message);
  }
  await expect
    .poll(() => affichees(page))
    .toEqual([
      { titre: 'Irrigation', texte: 'Gel jeudi 3 : −3 °C. Tomate à protéger.', etiquette: 'gel-2026-12-03', icone, donnees: { adresse: '/' } },
      { titre: 'Irrigation', texte: 'Ouvrez l’appli pour voir les alertes météo.', etiquette: 'irrigation', icone, donnees: { adresse: '/' } },
    ]);
  expect(erreurs).toEqual([]);
});
