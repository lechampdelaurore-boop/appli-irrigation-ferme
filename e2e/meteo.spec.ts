import { choisirExempleville, couperOpenMeteo, EXEMPLEVILLE, MAINTENANT, simulerOpenMeteo } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, ligneGardee, ouvrir, test, textesTropPetits } from './outils.ts';

/**
 * La page Météo (cahier des charges, § 4.1 ; maquette version 17) : la
 * commune choisie dans les réglages, puis aujourd'hui, les 7 prochains jours
 * et les 7 derniers jours, avec la pluie, l'ET0, le vent et le déficit, la
 * dernière lecture et « Actualiser ». Open-Meteo est simulé (e2e/open-meteo.ts) :
 * la politique de sécurité du site, elle, est la vraie (public/_headers).
 */

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
});

test('sans commune, la page invite à la choisir et rien n’est demandé à Open-Meteo', async ({ page }) => {
  const { erreurs, ailleurs } = await ouvrir(page);
  await expect(page.getByRole('heading', { name: 'Choisissez d’abord votre commune' })).toBeVisible();
  await page.getByRole('button', { name: 'Choisir la commune' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
  const carte = page.getByRole('region', { name: 'Météo', exact: true });
  await expect(carte).toContainText('Aucune commune choisie');
  await expect(carte).toContainText('Le modèle de prévision est fixe');
  expect(ailleurs).toEqual([]);
  expect(erreurs).toEqual([]);
});

test('la commune se cherche par son nom et se choisit d’un toucher ; elle est gardée comme un réglage', async ({ page }) => {
  const demandes = await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const carte = page.getByRole('region', { name: 'Météo', exact: true });
  const champ = carte.getByRole('searchbox', { name: 'Votre commune : son nom' });

  await champ.fill('E');
  await champ.press('Enter');
  await expect(carte.getByRole('status')).toHaveText('Écrivez au moins 2 lettres du nom de la commune.');
  expect(demandes.communes).toHaveLength(0);

  await champ.fill('Exemple');
  await carte.getByRole('button', { name: 'Chercher', exact: true }).click();
  await expect(carte.getByRole('status')).toHaveText('2 communes trouvées : touchez la vôtre.');
  expect(demandes.communes[0]?.searchParams.get('name')).toBe('Exemple');
  expect(demandes.communes[0]?.searchParams.get('countryCode')).toBe('FR');
  const trouvees = carte.getByRole('list', { name: 'Communes trouvées' }).getByRole('button');
  await expect(trouvees).toHaveText(['Exempleville Exemple-Atlantique, Région d’Exemple', 'Exempleville-sur-Mer 99350, Exemple-Maritime, Autre Région']);

  await trouvees.first().click();
  await expect(carte.getByRole('status')).toContainText('Commune enregistrée : Exempleville.');
  await expect(carte).toContainText('Commune : Exempleville (Exemple-Atlantique, Région d’Exemple)');
  await expect(carte.getByRole('searchbox', { name: 'Changer de commune : son nom' })).toHaveValue('');
  await expect.poll(() => ligneGardee(page, 'meteo.commune')).toMatchObject({ valeur: EXEMPLEVILLE, efface: false });

  await page.reload();
  await expect(page.getByRole('region', { name: 'Météo', exact: true })).toContainText('Commune : Exempleville');
  expect(erreurs, 'erreurs de la console (une politique de sécurité enfreinte en est une)').toEqual([]);
});

test('aujourd’hui, les 7 prochains jours et les 7 derniers jours : pluie, ET0, vent et déficit', async ({ page }) => {
  const demandes = await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await choisirExempleville(page);

  // Une seule demande, pour la position de la commune : 90 jours passés (pour l’historique des précipitations), aujourd'hui et 7 à venir, modèle « Automatique ».
  expect(demandes.previsions).toHaveLength(1);
  const demande = demandes.previsions[0]!;
  expect(Object.fromEntries(demande.searchParams)).toEqual({
    latitude: '46.5',
    longitude: '2.5',
    daily: 'et0_fao_evapotranspiration,precipitation_sum,temperature_2m_min,temperature_2m_max,wind_speed_10m_mean,wind_gusts_10m_max,wind_direction_10m_dominant,weather_code',
    timezone: 'Europe/Paris',
    past_days: '90',
    forecast_days: '8',
  });

  const aujourdHui = page.getByRole('region', { name: 'Aujourd’hui, mardi 1er décembre' });
  await expect(aujourdHui).toContainText('Ensoleillé');
  await expect(aujourdHui.locator('.tuile')).toHaveText([
    '−1 à 9°Températures',
    '12 km/hVent d’ouest, rafales jusqu’à 30 km/h',
    '1,0 mmPluie prévue',
    '3,2 mmET0 (eau qui s’évapore)',
    '2,2 mmDéficit (ET0 − pluie)',
  ]);

  const prochains = page.getByRole('region', { name: 'Les 7 prochains jours' });
  await expect(prochains.locator('.tuile-chiffre')).toHaveText(['35,4 mm', '13,0 mm', '22,4 mm', '28,3 mm']);
  await expect(prochains.locator('.tuile-texte').nth(3)).toHaveText('Sous tunnel : ET0 × 0,80, sans pluie');
  await expect(prochains).toContainText('il peut donc être plus petit que la somme de la colonne');
  const jours = prochains.locator('tr.jour-meteo');
  await expect(jours).toHaveCount(7);
  await expect(jours.first().locator('th')).toContainText('Mer 2');
  await expect(jours.first()).toContainText('mercredi 2 décembre');
  await expect(jours.first().locator('td')).toHaveText(['Plutôt ensoleillé', '−1/8°', '0,0', '5,1', '5,1']);
  await expect(jours.first().locator('.gel')).toHaveCount(1);
  await expect(prochains.locator('tr.vent-du-jour').first()).toHaveText('Vent 9 km/h du nord, rafales 24 km/h');
  // Le vendredi 4, la pluie couvre l'évaporation : déficit 0, en bleu.
  await expect(jours.nth(2).locator('.deficit-du-jour')).toHaveText('0,0');
  await expect(jours.nth(2).locator('.deficit-du-jour')).toHaveClass(/nul/);

  const derniers = page.getByRole('region', { name: 'Les 7 derniers jours' });
  await expect(derniers.locator('.tuile-chiffre')).toHaveText(['34,6 mm', '6,6 mm', '28,0 mm', '27,7 mm']);
  await expect(derniers).toContainText('Cette pluie est estimée par le modèle météo, pas mesurée par votre pluviomètre.');
  await expect(derniers.locator('tr.jour-meteo').first().locator('th')).toContainText('Mar 24');
  await expect(derniers.locator('tr.jour-meteo').last().locator('th')).toContainText('Lun 30');

  const lecture = page.getByRole('region', { name: 'Lecture de la météo' });
  await expect(lecture).toContainText('Dernière lecture : aujourd’hui à 14 h 05');
  await expect(lecture).toContainText('Modèle de prévision : « Automatique » d’Open-Meteo');
  await expect(lecture).toContainText('pour la commune de vos réglages (Exempleville)');
  expect(erreurs, 'erreurs de la console (une politique de sécurité enfreinte en est une)').toEqual([]);
});

test('sans réseau, la dernière lecture reste affichée avec son heure ; « Actualiser » relit au retour du réseau', async ({ page }) => {
  const demandes = await simulerOpenMeteo(page);
  await ouvrir(page);
  await choisirExempleville(page);
  await expect(page.getByRole('region', { name: 'Lecture de la météo' })).toContainText('aujourd’hui à 14 h 05');

  // Une heure et demie plus tard, sans réseau : la lecture de 14 h 05 reste, et l'écran le dit.
  await page.clock.setFixedTime(new Date('2026-12-01T15:35:00+01:00'));
  await couperOpenMeteo(page);
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'Pas de réseau.' })).toContainText('La dernière lecture reste affichée (aujourd’hui à 14 h 05)');
  await expect(page.getByRole('region', { name: 'Les 7 prochains jours' }).locator('.tuile-chiffre').first()).toHaveText('35,4 mm');

  // Le réseau revient : « Actualiser » relit.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  const apres = await simulerOpenMeteo(page);
  await page.getByRole('button', { name: 'Actualiser' }).click();
  await expect(page.getByRole('region', { name: 'Lecture de la météo' })).toContainText('Dernière lecture : aujourd’hui à 15 h 35');
  await expect(page.getByRole('status').filter({ hasText: 'Pas de réseau.' })).toHaveCount(0);
  expect(apres.previsions).toHaveLength(1);
  expect(demandes.previsions).toHaveLength(1);
});

test('la page Météo remplie : texte de 16 px au moins, cibles de 48 px au moins, rien ne déborde', async ({ page }) => {
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await choisirExempleville(page);
  await expect(page.getByRole('region', { name: 'Les 7 derniers jours' })).toBeVisible();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  // Aucun tableau ne défile en largeur, même sur le téléphone.
  const tableauxTropLarges = await page.locator('.tableau-meteo').evaluateAll((tableaux) =>
    tableaux.filter((t) => t.getBoundingClientRect().right > (t.closest('.bloc')?.getBoundingClientRect().right ?? 0)).length,
  );
  expect(tableauxTropLarges).toBe(0);
  expect(erreurs).toEqual([]);
});
