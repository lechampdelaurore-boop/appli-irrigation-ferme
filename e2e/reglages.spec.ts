import { couperLeServeur, expect, ligneGardee, ouvrir, test } from './outils.ts';

/**
 * Les réglages des zones et du matériel (cahier des charges, § 2, § 3 et
 * § 6) : saisies vérifiées, gardées dans l'appareil (elles survivent au
 * rechargement de la page) et mises en attente d'envoi (§ 7, règle a) ; le
 * serveur est coupé là où l'on compte les saisies en attente.
 */

const MM_H_BLOCS = 'mm/h : Aspersion des blocs B et BF';
const GARDEE = { message: 'la saisie est gardée dans l’appareil' };

test('les mm/h sont inconnus au départ, et le disent', async ({ page }) => {
  await ouvrir(page, '/reglages', 'Réglages');
  await expect(page.getByText('Aucun mm/h n’est encore noté')).toBeVisible();
  for (const nom of [MM_H_BLOCS, 'mm/h : Aspersion du tunnel T1', 'mm/h : Goutte-à-goutte']) {
    const champ = page.getByRole('textbox', { name: nom });
    await expect(champ).toHaveValue('');
    await expect(champ).toHaveAttribute('placeholder', '—');
  }
  await expect(page.getByText('sans mm/h, la durée s’écrit « — »')).toBeVisible();
  await expect(page.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();
});

test('un mm/h noté est gardé dans l’appareil et donne les durées', async ({ page }) => {
  await couperLeServeur(page);
  await ouvrir(page, '/reglages', 'Réglages');
  const champ = page.getByRole('textbox', { name: MM_H_BLOCS });
  await champ.fill('6,5');
  await champ.press('Tab');
  // 10 mm ÷ 6,5 mm/h = 92,3 min, arrondies à 92 min.
  await expect(page.getByText('10 mm à 6,5 mm/h = 1 h 32.')).toBeVisible();
  await expect(page.getByText('Aucun mm/h n’est encore noté')).toBeHidden();
  await expect(page.getByText('1 saisie en attente d’envoi au serveur.')).toBeVisible();

  await expect.poll(() => ligneGardee(page, 'mm-par-heure.aspersion.blocs'), GARDEE).toMatchObject({ valeur: 6.5 });
  await page.reload();
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('6,5');
  await expect(page.getByText('10 mm à 6,5 mm/h = 1 h 32.')).toBeVisible();
  await expect(page.getByText('1 saisie en attente d’envoi au serveur.')).toBeVisible();
});

test('une saisie invalide est refusée, expliquée, et rien n’est gardé', async ({ page }) => {
  await ouvrir(page, '/reglages', 'Réglages');
  const champ = page.getByRole('textbox', { name: 'mm/h : Aspersion du tunnel T2' });
  for (const saisie of ['0', 'abc', '250']) {
    await champ.fill(saisie);
    await champ.press('Tab');
    await expect(champ).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('alert')).toHaveText('Écrivez un nombre plus grand que 0, jusqu’à 200 mm/h, par exemple 6,5.');
  }
  await champ.fill('9');
  await champ.press('Tab');
  await expect(champ).toHaveAttribute('aria-invalid', 'false');
  await expect(page.getByRole('alert')).toHaveCount(0);

  const dose = page.getByRole('textbox', { name: 'Dose habituelle, en mm par semaine : Goutte-à-goutte' });
  await dose.fill('-3');
  await dose.press('Tab');
  await expect(page.getByRole('alert')).toContainText('jusqu’à 500 mm');

  await expect.poll(() => ligneGardee(page, 'mm-par-heure.aspersion.T2'), GARDEE).toMatchObject({ valeur: 9 });
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'mm/h : Aspersion du tunnel T2' })).toHaveValue('9');
  await expect(page.getByRole('textbox', { name: 'Dose habituelle, en mm par semaine : Goutte-à-goutte' })).toHaveValue('');
});

test('les 31 surfaces du plan 2026 sont déjà là, modifiables et gardées', async ({ page }) => {
  await couperLeServeur(page);
  await ouvrir(page, '/reglages', 'Réglages');
  const repli = page.getByRole('button', { name: 'Surfaces des zones, pour le bilan (31 sur 31)' });
  await expect(repli).toHaveAttribute('aria-expanded', 'false');
  await repli.click();
  await expect(repli).toHaveAttribute('aria-expanded', 'true');

  const champs = page.getByRole('textbox', { name: /^Surface de / });
  await expect(champs).toHaveCount(31);
  const attendues: [string, string][] = [
    ['B1 nord', '103,125'],
    ['B1 sud', '103,125'],
    ['B7 nord', '120'],
    ['B12 sud', '120'],
    ['BF1', '96'],
    ['BF2', '56,25'],
    ['BF3', '45'],
    ['T1', '128'],
    ['T4', '256'],
  ];
  for (const [zone, surface] of attendues) await expect(page.getByRole('textbox', { name: `Surface de ${zone} en m²` })).toHaveValue(surface);

  const b1 = page.getByRole('textbox', { name: 'Surface de B1 nord en m²' });
  await b1.fill('110');
  await b1.press('Tab');
  const bf1 = page.getByRole('textbox', { name: 'Surface de BF1 en m²' });
  await bf1.fill('');
  await bf1.press('Tab');
  await expect(page.getByRole('button', { name: 'Surfaces des zones, pour le bilan (30 sur 31)' })).toBeVisible();

  await expect.poll(() => ligneGardee(page, 'surface-m2.BF1'), GARDEE).toMatchObject({ valeur: null });
  await page.reload();
  await page.getByRole('button', { name: 'Surfaces des zones, pour le bilan (30 sur 31)' }).click();
  await expect(page.getByRole('textbox', { name: 'Surface de B1 nord en m²' })).toHaveValue('110');
  await expect(page.getByRole('textbox', { name: 'Surface de B1 sud en m²' })).toHaveValue('103,125');
  await expect(page.getByRole('textbox', { name: 'Surface de BF1 en m²' })).toHaveValue('');
  await expect(page.getByText('2 saisies en attente d’envoi au serveur.')).toBeVisible();
});

test('« Deux lignes dans un bloc » : éteint au départ, gardé une fois coché', async ({ page }) => {
  await ouvrir(page, '/reglages', 'Réglages');
  const cases = page.getByRole('checkbox');
  await expect(cases).toHaveCount(12);
  for (const caseACocher of await cases.all()) await expect(caseACocher).not.toBeChecked();

  await page.getByRole('checkbox', { name: 'B3', exact: true }).check();
  await expect.poll(() => ligneGardee(page, 'deux-lignes.B3'), GARDEE).toMatchObject({ valeur: true });
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'B3', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'B4', exact: true })).not.toBeChecked();
});
