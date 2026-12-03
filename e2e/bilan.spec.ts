import type { Page } from '@playwright/test';
import { MAINTENANT } from './open-meteo.ts';
import { expect, ouvrir, surTelephone, test } from './outils.ts';
import { feuille, feuilleLisible, lignesDuFichier, surLeServeur, telecharger, type Donnee } from './tableur.ts';

/**
 * Le bilan de saison (cahier des charges, § 4.9 ; maquette version 17,
 * « Bilan de saison » ; D-029), ouvert depuis la Semaine : la période en
 * trois boutons, les m³ estimés des arrosages (mm × surface) et les m³ lus
 * aux deux compteurs, deux suivis séparés, les mm et les m³ par zone et par
 * façon, puis l'export du bilan en tableur, sur la période de la page. Les
 * données sont inventées, notées sur l'ordinateur une heure plus tôt ;
 * l'heure est le mardi 1er décembre 2026 à 14 h 05.
 */

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
});

/** Deux minuteurs de T1 (juillet et ce matin), un de T4, des cases cochées cette semaine, et des relevés. */
const DONNEES: Donnee[] = [
  { collection: 'reglages', id: 'mm-par-heure.aspersion.blocs', valeur: 6 },
  { collection: 'reglages', id: 'mm-par-heure.goutte-a-goutte', valeur: 4 },
  // T4 sans surface : ses m³ ne s'estiment pas.
  { collection: 'reglages', id: 'surface-m2.T4', valeur: null },
  // B1 nord à l'aspersion lundi, BF3 au goutte-à-goutte mardi ; T4 lundi, cochée avant que son total soit noté.
  { collection: 'planning', id: '2026-11-30.aspersion.B1n', valeur: { jours: [true, false, false, false, false, false, false], mm: 10 } },
  { collection: 'planning', id: '2026-11-30.aspersion.T4', valeur: { jours: [true, false, false, false, false, false, false], mm: null } },
  { collection: 'planning', id: '2026-11-30.goutte-a-goutte.BF3', valeur: { jours: [false, true, false, false, false, false, false], mm: 12 } },
  { collection: 'coches', id: '2026-11-30.aspersion.B1n', valeur: { etat: 'fait', mm: 10 } },
  { collection: 'coches', id: '2026-11-30.aspersion.T4', valeur: { etat: 'fait', mm: null } },
  { collection: 'coches', id: '2026-12-01.goutte-a-goutte.BF3', valeur: { etat: 'fait', mm: 12 } },
  {
    collection: 'arrosages',
    id: 'arrosage-t1-juillet',
    valeur: { zone: 'T1', facon: 'aspersion', mm: 4.5, mmParHeure: 9, debut: Date.parse('2026-07-06T08:00:00+02:00'), arreteLe: null, alarme: 'horloge' },
  },
  {
    collection: 'arrosages',
    id: 'arrosage-t1',
    valeur: { zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 9, debut: Date.parse('2026-12-01T09:05:00+01:00'), arreteLe: null, alarme: 'horloge' },
  },
  {
    collection: 'arrosages',
    id: 'arrosage-t4',
    valeur: { zone: 'T4', facon: 'aspersion', mm: 8, mmParHeure: 8, debut: Date.parse('2026-11-20T10:00:00+01:00'), arreteLe: null, alarme: 'horloge' },
  },
  // L'eau potable : 60 m³ du 2 mars au 1er mai (dont 30 depuis le 1er avril), puis 210 m³ jusqu'au 28 novembre. Le forage : un seul relevé.
  { collection: 'releves', id: 'releve-1', valeur: { compteur: 'eau-potable', dateHeure: '2026-03-02T00:00', indexM3: 1000, remplace: false, ancienIndexM3: null, note: '' } },
  { collection: 'releves', id: 'releve-2', valeur: { compteur: 'eau-potable', dateHeure: '2026-05-01T00:00', indexM3: 1060, remplace: false, ancienIndexM3: null, note: '' } },
  { collection: 'releves', id: 'releve-3', valeur: { compteur: 'eau-potable', dateHeure: '2026-11-28T00:00', indexM3: 1270, remplace: false, ancienIndexM3: null, note: '' } },
  { collection: 'releves', id: 'releve-4', valeur: { compteur: 'forage', dateHeure: '2026-06-01T08:00', indexM3: 8790.64, remplace: false, ancienIndexM3: null, note: '' } },
];

const periodes = (page: Page) => page.getByRole('group', { name: 'Période du bilan' });
const arrosages = (page: Page) => page.getByRole('region', { name: 'Arrosages' });
const compteurs = (page: Page) => page.getByRole('region', { name: 'Compteurs' });
/** Les lignes « Par zone », telles qu'on les lit à l'écran. */
const lignesParZone = (page: Page) => page.getByRole('region', { name: 'Par zone' }).getByRole('listitem');

async function choisirLaPeriode(page: Page, nom: string) {
  await periodes(page).getByRole('button', { name: nom, exact: true }).click();
  await expect(periodes(page).getByRole('button', { name: nom, exact: true })).toHaveAttribute('aria-pressed', 'true');
}

test('le bilan de la saison, depuis la Semaine : les m³ estimés, les m³ lus, les mm et les m³ par zone, puis « Retour »', async ({ page, request }, info) => {
  await surLeServeur(request, info, DONNEES);
  const { erreurs } = await ouvrir(page, '/semaine', 'Semaine');
  await page.getByRole('button', { name: 'Bilan de la saison : mm et m³ par zone' }).click();
  await expect(page).toHaveURL(/\/bilan$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Bilan de saison' })).toBeVisible();
  if (surTelephone()) await expect(page.locator('nav.bas')).toBeHidden();

  // La saison en cours, d'abord : du 1er avril à aujourd'hui.
  await expect(periodes(page).getByRole('button')).toHaveText(['Saison 2026 (depuis le 1er avril)', 'Année 2025', '12 derniers mois']);
  await expect(periodes(page).getByRole('button', { name: 'Saison 2026 (depuis le 1er avril)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Du 1er avril 2026 au 1er décembre 2026.')).toBeVisible();
  // Les données arrivent du serveur : la page se met à jour.
  await expect(lignesParZone(page)).toHaveText(
    [
      'B1 nord aspersion 103,125 m² 10 mm 1 m³',
      'T1 aspersion 128 m² 10,5 mm 1,3 m³',
      'T4 aspersion surface non renseignée Sans compter 1 arrosage aux mm inconnus 8 mm —',
      'BF3 goutte-à-goutte 45 m² 12 mm 0,5 m³',
    ],
    { useInnerText: true },
  );
  // 1,03 + 1,34 + 0,54 m³ : T4, sans surface, ne compte pas.
  await expect(arrosages(page).locator('.tuile-chiffre')).toHaveText('3 m³');
  await expect(arrosages(page).locator('.tuile-texte')).toHaveText('estimés (mm × surface), 3 lignes sur 4');
  await expect(compteurs(page).locator('.tuile-chiffre')).toHaveText(['240 m³', '—']);
  await expect(compteurs(page).locator('.tuile-texte')).toHaveText(['Eau potable, lus (jusqu’au 28 novembre)', 'Forage, lus (il faut au moins deux relevés)']);
  await expect(compteurs(page)).toContainText('Deux suivis séparés : les m³ estimés des arrosages ne sont pas rapprochés des compteurs.');
  await feuilleLisible(page);

  // L'année précédente : rien d'arrosé, et aucun relevé.
  await choisirLaPeriode(page, 'Année 2025');
  await expect(page.getByText('Du 1er janvier 2025 au 31 décembre 2025.')).toBeVisible();
  await expect(arrosages(page).locator('.tuile-chiffre')).toHaveText('0 m³');
  await expect(arrosages(page).locator('.tuile-texte')).toHaveText('estimés (mm × surface) : aucun arrosage fait sur cette période');
  await expect(page.getByRole('region', { name: 'Par zone' })).toContainText('Aucun arrosage fait sur cette période.');
  await expect(lignesParZone(page)).toHaveCount(0);
  await expect(compteurs(page).locator('.tuile-chiffre')).toHaveText(['—', '—']);
  await expect(compteurs(page).locator('.tuile-texte')).toHaveText(['Eau potable, lus (pas de relevé sur cette période)', 'Forage, lus (il faut au moins deux relevés)']);

  // Les 12 derniers mois : depuis le 2 décembre 2025, l'eau potable compte tous ses relevés.
  await choisirLaPeriode(page, '12 derniers mois');
  await expect(page.getByText('Du 2 décembre 2025 au 1er décembre 2026.')).toBeVisible();
  await expect(lignesParZone(page)).toHaveCount(4);
  await expect(arrosages(page).locator('.tuile-chiffre')).toHaveText('3 m³');
  await expect(compteurs(page).locator('.tuile-chiffre')).toHaveText(['270 m³', '—']);
  await expect(compteurs(page).locator('.tuile-texte').first()).toHaveText('Eau potable, lus (du 2 mars au 28 novembre)');

  // Le bilan en tableur, sur la période de la page.
  await page.getByRole('button', { name: 'Exporter le bilan en tableur' }).click();
  await expect(feuille(page)).toHaveAccessibleName('Exporter : Bilan de saison');
  await expect(feuille(page).getByLabel('Du')).toHaveValue('2025-12-02');
  await expect(feuille(page).getByLabel('Au')).toHaveValue('2026-12-01');
  await expect(feuille(page)).toContainText('Le fichier « bilan-saison-2025-12-02-au-2026-12-01.csv » compte 4 totaux par zone, puis les m³ lus aux deux compteurs.');
  await expect(feuille(page)).toContainText('Les m³ estimés (mm × surface) et les m³ lus aux compteurs sont deux tableaux séparés, jamais rapprochés.');
  await expect(feuille(page).locator('pre')).toHaveText(
    ['Zone;Façon;mm;Surface (m²);m³ estimés;Note', 'B1 nord;aspersion;10;103,125;1;', 'T1;aspersion;10,5;128;1,3;', 'T4;aspersion;8;—;—;sans compter 1 arrosage aux mm inconnus'].join('\n'),
  );
  await feuilleLisible(page);

  const { nom, octets } = await telecharger(page);
  expect(nom).toBe('bilan-saison-2025-12-02-au-2026-12-01.csv');
  expect(lignesDuFichier(octets)).toEqual([
    'Zone;Façon;mm;Surface (m²);m³ estimés;Note',
    'B1 nord;aspersion;10;103,125;1;',
    'T1;aspersion;10,5;128;1,3;',
    'T4;aspersion;8;—;—;sans compter 1 arrosage aux mm inconnus',
    'BF3;goutte-à-goutte;12;45;0,5;',
    '',
    'Compteur;m³ lus;Note',
    'Eau potable;270;du 2 mars au 28 novembre',
    'Forage;—;il faut au moins deux relevés',
  ]);
  await expect(feuille(page)).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'bilan-saison-2025-12-02-au-2026-12-01.csv' })).toBeVisible();

  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Semaine' })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('ouvert directement, sur une ferme sans arrosage ni relevé : des zéros et des « — » qui disent pourquoi, et « Retour » mène à l’accueil', async ({ page }) => {
  const { erreurs } = await ouvrir(page, '/bilan', 'Bilan de saison');
  await expect(arrosages(page).locator('.tuile-chiffre')).toHaveText('0 m³');
  await expect(page.getByRole('region', { name: 'Par zone' })).toContainText('Aucun arrosage fait sur cette période.');
  await expect(compteurs(page).locator('.tuile-chiffre')).toHaveText(['—', '—']);
  await expect(compteurs(page).locator('.tuile-texte')).toHaveText(['Eau potable, lus (il faut au moins deux relevés)', 'Forage, lus (il faut au moins deux relevés)']);
  await feuilleLisible(page);

  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  expect(erreurs).toEqual([]);
});
