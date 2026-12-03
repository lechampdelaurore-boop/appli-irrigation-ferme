import { readFile } from 'node:fs/promises';
import type { APIRequestContext, Browser, Page, TestInfo } from '@playwright/test';
import { couperOpenMeteo, EXEMPLEVILLE, MAINTENANT, simulerOpenMeteo } from './open-meteo.ts';
import { expect, fermeDEssai, ligneGardee, ouvrir, test } from './outils.ts';
import { feuilleLisible, surLeServeur, type Donnee } from './tableur.ts';

/**
 * Le rappel d'export (cahier des charges, § 4.9 ; D-016, D-028, D-030) : un
 * mois après le dernier fichier de toutes les données, la page Météo propose
 * d'en exporter un nouveau ; « Exporter le fichier » le fait, « Plus tard »
 * le repousse d'une semaine, et l'autre appareil suit. Le dernier fichier,
 * inventé, date du vendredi 30 octobre 2026 à 18 h 12 ; l'heure est le mardi
 * 1er décembre 2026 à 14 h 05.
 */

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
});

const DERNIER_FICHIER = Date.parse('2026-10-30T18:12:00+01:00');

const DONNEES: Donnee[] = [
  { collection: 'reglages', id: 'mm-par-heure.aspersion.blocs', valeur: 6 },
  { collection: 'rappel-export', id: 'dernier-export', valeur: { le: DERNIER_FICHIER } },
];

const rappel = (page: Page) => page.getByRole('region', { name: 'Pensez à exporter vos données' });
const RAPPEL_DU_30_OCTOBRE = 'Dernier fichier : le vendredi 30 octobre à 18 h 12. Le fichier protège d’une erreur : gardez-le en lieu sûr.';

/** Recharge la page Météo à cette heure, sans rien écrire : Open-Meteo est coupé. */
async function rechargerLe(page: Page, heure: string) {
  await page.clock.setFixedTime(new Date(heure));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
}

/** La ligne `id` du rappel telle que le serveur la garde : l'appli l'y envoie deux secondes après l'avoir notée. */
async function surLeServeurLa(request: APIRequestContext, info: TestInfo, id: string): Promise<unknown> {
  const recu = await request.get('/api/synchro/recevoir', { headers: { 'X-Essai-Ferme': fermeDEssai(info) } });
  const { lignes } = (await recu.json()) as { lignes: { collection: string; id: string; valeur: unknown }[] };
  return lignes.filter((ligne) => ligne.collection === 'rappel-export' && ligne.id === id).at(-1)?.valeur;
}

/** L'autre appareil, à la même heure, sur la même ferme : ce que dit sa carte « Fichiers et tableurs », une fois à jour avec le serveur. */
async function surLAutreAppareil(browser: Browser, ferme: string, carte: string): Promise<Page> {
  const contexte = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    viewport: { width: 1280, height: 900 },
    extraHTTPHeaders: { 'X-Essai-Ferme': ferme },
  });
  await contexte.route(/^https:\/\/([a-z-]+\.)?open-meteo\.com\//, (route) => route.abort('internetdisconnected'));
  const autre = await contexte.newPage();
  await autre.clock.setFixedTime(MAINTENANT);
  await ouvrir(autre, '/reglages', 'Réglages');
  await expect(autre.getByText('À jour avec le serveur.')).toBeVisible();
  await expect(autre.getByText(`${carte} Rappel une fois par mois, sur la page Météo.`)).toBeVisible();
  await autre.getByRole('button', { name: 'Retour' }).click();
  await expect(autre.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  return autre;
}

test('un mois après le dernier fichier, la page Météo le rappelle ; « Exporter le fichier » le fait, pour un mois', async ({ page, request, browser }, info) => {
  await surLeServeur(request, info, [...DONNEES, { collection: 'reglages', id: 'meteo.commune', valeur: EXEMPLEVILLE }]);
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await expect(rappel(page)).toContainText(RAPPEL_DU_30_OCTOBRE);
  await expect(page.getByRole('heading', { name: 'Aujourd’hui, mardi 1er décembre' })).toBeVisible();
  await feuilleLisible(page);

  const telechargement = page.waitForEvent('download');
  await rappel(page).getByRole('button', { name: 'Exporter le fichier' }).click();
  const fichier = await telechargement;
  expect(fichier.suggestedFilename()).toBe('irrigation-ferme-2026-12-01.json');
  const contenu = JSON.parse(await readFile(await fichier.path(), 'utf8')) as { lignes: { collection: string; id: string; valeur: unknown }[] };
  expect(contenu.lignes.filter((l) => l.collection === 'rappel-export'), 'le fichier dit lui-même de quand il date').toEqual([
    expect.objectContaining({ id: 'dernier-export', valeur: { le: MAINTENANT.getTime() } }),
  ]);
  await expect(page.getByRole('status').filter({ hasText: 'Fichier « irrigation-ferme-2026-12-01.json » prêt : votre navigateur l’enregistre avec vos téléchargements.' })).toBeVisible();
  await expect(rappel(page)).toHaveCount(0);

  // Gardé dans l'appareil et parti au serveur : l'ordinateur ne le rappelle pas non plus.
  await expect.poll(() => ligneGardee(page, 'dernier-export', 'rappel-export')).toMatchObject({ valeur: { le: MAINTENANT.getTime() } });
  await expect.poll(() => surLeServeurLa(request, info, 'dernier-export')).toEqual({ le: MAINTENANT.getTime() });
  const autre = await surLAutreAppareil(browser, fermeDEssai(info), 'Dernier fichier : aujourd’hui à 14 h 05.');
  await expect(rappel(autre)).toHaveCount(0);
  await autre.context().close();
  expect(erreurs).toEqual([]);

  // Un mois plus tard, le vendredi 1er janvier, il revient ; le fichier, d'une année passée, est daté avec l'année.
  // Open-Meteo coupé (la console le relève) : la page se recharge sans rien écrire.
  await couperOpenMeteo(page);
  await rechargerLe(page, '2026-12-31T20:00:00+01:00');
  await expect(rappel(page)).toHaveCount(0);
  await rechargerLe(page, '2027-01-01T08:00:00+01:00');
  await expect(rappel(page)).toContainText('Dernier fichier : le 1er décembre 2026 à 14 h 05.');
});

test('« Plus tard » : le rappel revient une semaine après, sur les deux appareils', async ({ page, request, browser }, info) => {
  await surLeServeur(request, info, DONNEES);
  const { erreurs } = await ouvrir(page);
  await expect(rappel(page)).toContainText(RAPPEL_DU_30_OCTOBRE);

  await rappel(page).getByRole('button', { name: 'Plus tard' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Le rappel reviendra le mardi 8 décembre.' })).toBeVisible();
  await expect(rappel(page)).toHaveCount(0);

  await expect.poll(() => ligneGardee(page, 'plus-tard', 'rappel-export')).toMatchObject({ valeur: { revientLe: '2026-12-08' } });
  await expect.poll(() => surLeServeurLa(request, info, 'plus-tard')).toEqual({ revientLe: '2026-12-08' });
  const autre = await surLAutreAppareil(browser, fermeDEssai(info), 'Dernier fichier : le vendredi 30 octobre à 18 h 12.');
  await expect(rappel(autre)).toHaveCount(0);
  await autre.context().close();

  await rechargerLe(page, '2026-12-01T14:10:00+01:00');
  await expect(rappel(page)).toHaveCount(0);
  await expect(page.getByText('Le rappel reviendra le mardi 8 décembre.'), 'dit une fois, sur le moment').toHaveCount(0);
  await rechargerLe(page, '2026-12-07T20:00:00+01:00');
  await expect(rappel(page)).toHaveCount(0);
  await rechargerLe(page, '2026-12-08T07:00:00+01:00');
  await expect(rappel(page)).toContainText(RAPPEL_DU_30_OCTOBRE);
  expect(erreurs).toEqual([]);
});
