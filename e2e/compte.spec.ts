import { expect, ouvrir, saisir, test } from './outils.ts';

/**
 * « Fermer la session » (cahier des charges, § 7 quater ; maquette version
 * 17, réglages, « Compte ») : les saisies en attente partent d'abord, puis
 * Cloudflare Access ferme la session et montre la page de connexion. Le
 * serveur local n'a pas Cloudflare Access : sa page est simulée.
 */

const MM_H_BLOCS = 'mm/h : Aspersion des blocs B et BF';
const FERMETURE = '**/cdn-cgi/access/logout?**';

test('« Fermer la session » envoie d’abord les saisies, puis passe par Cloudflare', async ({ page }) => {
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const compte = page.getByRole('region', { name: 'Compte' });
  await expect(compte).toContainText('Connecté sur ce téléphone et sur l’ordinateur, mêmes données. La connexion dure un mois.');
  const retour = new URL('/api/connexion', page.url()).href;
  await page.route(FERMETURE, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>Session fermée</title><p>Session fermée</p>' }));
  const ordre: string[] = [];
  page.on('response', (reponse) => {
    if (reponse.url().endsWith('/api/synchro/envoyer')) ordre.push(`envoi ${reponse.status()}`);
  });
  const fermeture = page.waitForRequest(FERMETURE);
  page.on('request', (demande) => {
    if (demande.url().includes('/cdn-cgi/access/logout')) ordre.push('fermeture');
  });

  await saisir(page, MM_H_BLOCS, '6,5');
  await compte.getByRole('button', { name: 'Fermer la session' }).click();
  const demande = await fermeture;
  expect(demande.isNavigationRequest()).toBe(true);
  expect(new URL(demande.url()).searchParams.get('returnTo'), 'puis la page de connexion, qui ramène à l’appli').toBe(retour);
  expect(ordre, 'la saisie est partie au serveur avant').toEqual(['envoi 200', 'fermeture']);
  await expect(page.getByText('Session fermée')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('sans réseau, « Fermer la session » attend le retour du réseau', async ({ page, context }) => {
  await ouvrir(page, '/reglages', 'Réglages');
  await expect(page.getByText('À jour avec le serveur.')).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Fermer la session' }).click();
  await expect(page.getByText('Hors réseau : fermer la session demande le réseau. Réessayez une fois le réseau revenu.')).toBeVisible();
  await expect(page).toHaveURL(/\/reglages$/);
});
