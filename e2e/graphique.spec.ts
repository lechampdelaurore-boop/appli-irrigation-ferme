import type { Page } from '@playwright/test';
import { ciblesTropPetites, debordement, expect, ouvrir, surTelephone, test, textesTropPetits } from './outils.ts';
import { noter } from './releves.ts';

/**
 * « Graphique de consommation » de l'onglet Compteurs (cahier des charges,
 * § 4.6 ; D-019) : replié au départ, un an par défaut, une barre par mois
 * ou par semaine, le chiffre d'une barre au toucher et au clavier, le
 * tableau des mêmes chiffres, les totaux par année. Relevés fictifs : 2 m³
 * par jour du 1er octobre au 1er décembre 2026, le 2 décembre à 14 h 05.
 */

const AUJOURDHUI = new Date('2026-12-02T13:05:00Z');

const graphique = (page: Page) => page.getByRole('button', { name: 'Graphique de consommation' });
const barres = (page: Page) => page.getByRole('slider');
const chiffre = (page: Page) => page.locator('.graphique-chiffre');
const periode = (page: Page, nom: string) => page.getByRole('group', { name: 'Période du graphique' }).getByRole('button', { name: nom, exact: true });

/** Ouvre l'onglet à la date fixée, note les relevés de l'automne et déplie le graphique. */
async function automne(page: Page) {
  await page.clock.setFixedTime(AUJOURDHUI);
  const { erreurs } = await ouvrir(page, '/compteurs', 'Compteurs');
  await noter(page, { date: '2026-10-01T08:00', index: '100' });
  await noter(page, { date: '2026-11-01T08:00', index: '162' });
  await noter(page, { date: '2026-12-01T08:00', index: '222' });
  await graphique(page).click();
  return erreurs;
}

/** Touche la barre `rang` (à partir de 0) sur `nombre`, du doigt sur le téléphone, à la souris sur l'ordinateur. */
async function toucher(page: Page, rang: number, nombre: number) {
  // Au milieu de l'écran : ni hors de vue, ni sous les onglets du bas.
  await barres(page).evaluate((zone) => zone.scrollIntoView({ block: 'center' }));
  const boite = await barres(page).boundingBox();
  if (!boite) throw new Error('graphique absent');
  const x = boite.x + (boite.width * (rang + 0.5)) / nombre;
  const y = boite.y + boite.height * 0.9;
  if (surTelephone()) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

test('replié au départ ; avec moins de deux relevés, « — » et rien d’inventé', async ({ page }) => {
  await page.clock.setFixedTime(AUJOURDHUI);
  const { erreurs } = await ouvrir(page, '/compteurs', 'Compteurs');
  await expect(graphique(page)).toHaveAttribute('aria-expanded', 'false');
  await noter(page, { date: '2026-11-01T08:00', index: '162' });
  await graphique(page).click();
  await expect(graphique(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(periode(page, '1 an')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('— : il faut au moins deux relevés pour calculer une consommation.')).toBeVisible();
  await expect(barres(page)).toHaveCount(0);
  await expect(page.getByText('Par année')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('un an par défaut, une barre par mois ; le chiffre d’une barre au toucher et au clavier ; le tableau et les totaux', async ({ page }) => {
  const erreurs = await automne(page);
  await expect(page.getByText('Du 1er janvier 2026 au 2 décembre 2026, en m³ par mois.')).toBeVisible();
  const tuiles = page.locator('.tuiles').filter({ hasText: 'm³ sur la période' });
  await expect(tuiles).toContainText('122,0');
  await expect(tuiles).toContainText('2,000');
  await expect(tuiles).toContainText('m³ par jour en moyenne');
  await expect(barres(page)).toHaveAccessibleName('Consommation par mois');
  await expect(barres(page)).toHaveAttribute('aria-valuemax', '12');
  await expect(chiffre(page)).toHaveText('Touchez une barre pour voir son chiffre.');

  await toucher(page, 10, 12);
  await expect(chiffre(page)).toHaveText('Novembre 2026 : 60,0 m³');
  await toucher(page, 8, 12);
  await expect(chiffre(page)).toHaveText('Septembre 2026 : pas de relevé');

  await barres(page).focus();
  await page.keyboard.press('End');
  await expect(chiffre(page)).toHaveText('Décembre 2026 : 0,7 m³');
  await expect(barres(page)).toHaveAttribute('aria-valuetext', 'Décembre 2026 : 0,7 m³');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(chiffre(page)).toHaveText('Octobre 2026 : 61,3 m³');
  await expect(barres(page)).toHaveAttribute('aria-valuenow', '10');

  await page.getByRole('button', { name: 'Voir en tableau' }).click();
  const lignes = page.locator('.tableau tbody tr');
  await expect(lignes).toHaveCount(13);
  await expect(lignes.nth(0)).toHaveText(/^Décembre 2026\s*0,7$/);
  await expect(lignes.nth(1)).toHaveText(/^Novembre 2026\s*60,0$/);
  await expect(lignes.nth(2)).toHaveText(/^Octobre 2026\s*61,3$/);
  await expect(lignes.nth(3)).toHaveText(/^Septembre 2026\s*pas de relevé$/);
  await expect(lignes.nth(12)).toHaveText(/^Total\s*122,0$/);
  await expect(page.getByRole('button', { name: 'Cacher le tableau' })).toHaveAttribute('aria-expanded', 'true');

  await expect(page.getByRole('listitem').filter({ hasText: /^2026 :/ })).toHaveText('2026 : 122,0 m³ (du 1er octobre au 1er décembre)');
  expect(erreurs).toEqual([]);
});

test('1 mois, 3 mois et « De… à… » : une barre par semaine ; Tout : depuis le premier relevé', async ({ page }) => {
  await automne(page);
  await periode(page, '1 mois').click();
  await expect(page.getByText('Du 2 novembre 2026 au 2 décembre 2026, en m³ par semaine.')).toBeVisible();
  await expect(barres(page)).toHaveAccessibleName('Consommation par semaine');
  await expect(barres(page)).toHaveAttribute('aria-valuemax', '5');
  await expect(page.locator('.tuiles').filter({ hasText: 'm³ sur la période' })).toContainText('58,7');
  await toucher(page, 0, 5);
  await expect(chiffre(page)).toHaveText('Semaine du 2 novembre : 14,0 m³');

  await periode(page, '3 mois').click();
  await expect(page.getByText('Du 7 septembre 2026 au 2 décembre 2026, en m³ par semaine.')).toBeVisible();
  await expect(barres(page)).toHaveAttribute('aria-valuemax', '13');
  // Une autre période repart sans barre choisie.
  await expect(chiffre(page)).toHaveText('Touchez une barre pour voir son chiffre.');

  await periode(page, 'De… à…').click();
  await page.getByLabel('Du', { exact: true }).fill('2026-11-01');
  await page.getByLabel('Au', { exact: true }).fill('2026-11-30');
  await expect(page.getByText('Du 1er novembre 2026 au 30 novembre 2026, en m³ par semaine.')).toBeVisible();
  await expect(page.locator('.tuiles').filter({ hasText: 'm³ sur la période' })).toContainText('60,0');
  await page.getByLabel('Au', { exact: true }).fill('');
  await expect(page.getByText('Indiquez les deux dates de la période.')).toBeVisible();
  // Avant le premier relevé : rien à compter, et l'appli le dit.
  await page.getByLabel('Au', { exact: true }).fill('2026-03-31');
  await page.getByLabel('Du', { exact: true }).fill('2026-01-01');
  await expect(page.getByText('— : pas de relevé sur la période du 1er janvier 2026 au 31 mars 2026.')).toBeVisible();
  await expect(barres(page)).toHaveCount(0);

  await periode(page, 'Tout').click();
  await expect(page.getByText('Du 1er octobre 2026 au 2 décembre 2026, en m³ par semaine.')).toBeVisible();
  await expect(page.locator('.tuiles').filter({ hasText: 'm³ sur la période' })).toContainText('122,0');
});

test('compteur remplacé sans le dernier index de l’ancien : « — », et l’appli dit pourquoi', async ({ page }) => {
  await page.clock.setFixedTime(AUJOURDHUI);
  await ouvrir(page, '/compteurs', 'Compteurs');
  await page.getByRole('button', { name: 'Forage' }).click();
  await noter(page, { date: '2026-11-01T08:00', index: '1000' });
  await noter(page, { date: '2026-11-08T08:00', index: '2,5', remplace: true });
  await noter(page, { date: '2026-11-15T08:00', index: '9,5' });
  await graphique(page).click();
  await expect(page.locator('.tuiles').filter({ hasText: 'm³ sur la période' })).toContainText('—');
  await expect(page.getByText(/^« — » : un relevé de la période n’a pas de volume connu/)).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /^2026 :/ })).toHaveText('2026 : — (un relevé sans volume connu : voir l’historique) (du 1er novembre au 15 novembre)');
});

test('graphique ouvert : texte de 16 px au moins, cibles de 48 px au moins, rien ne déborde', async ({ page }) => {
  const erreurs = await automne(page);
  await page.getByRole('button', { name: 'Voir en tableau' }).click();
  await periode(page, '3 mois').click();
  await toucher(page, 12, 13);
  await expect(chiffre(page)).toHaveText('Semaine du 30 novembre : 2,7 m³');
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  await periode(page, 'De… à…').click();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  // Le texte de la date sous la dernière barre ne dépasse pas des barres.
  const depasse = await page.evaluate(() => {
    const zone = document.querySelector('.graphique-barres');
    const date = [...document.querySelectorAll('.graphique-dates span')].at(-1);
    if (!zone || !date) return Number.POSITIVE_INFINITY;
    const texte = document.createRange();
    texte.selectNodeContents(date);
    return texte.getBoundingClientRect().right - zone.getBoundingClientRect().right;
  });
  expect(depasse).toBeLessThanOrEqual(0.5);
  expect(erreurs).toEqual([]);
});
