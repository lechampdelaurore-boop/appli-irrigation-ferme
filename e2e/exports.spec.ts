import { readFile } from 'node:fs/promises';
import type { APIRequestContext, Page, TestInfo } from '@playwright/test';
import { EXEMPLEVILLE, MAINTENANT, simulerOpenMeteo } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, fermeDEssai, ouvrir, surTelephone, test, textesTropPetits } from './outils.ts';

/**
 * Les exports en tableur (cahier des charges, § 4.9 ; maquette version 17,
 * « Exporter : … » ; D-028) : les arrosages faits et les relevés des
 * compteurs depuis les réglages, les relevés depuis l'onglet Compteurs, les
 * précipitations depuis leur historique. La feuille propose la saison en
 * cours (du 1er avril à aujourd'hui), montre le début du fichier, et le
 * fichier téléchargé s'ouvre tel quel dans un tableur français. Les données
 * sont inventées, notées sur l'ordinateur une heure plus tôt ; l'heure est
 * le mardi 1er décembre 2026 à 14 h 05, Open-Meteo est simulé.
 */

/** L'ordinateur, sur le serveur : un identifiant d'appareil inventé. */
const ORDINATEUR = 'a9e3d0c4-5b6f-4e1a-8c2d-3f4e5a6b7c8d';
const UNE_HEURE_MS = 3_600_000;
const MARQUE_UTF8 = '﻿';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
});

/** Les données de la semaine du 30 novembre, et des relevés et des pluies d'avant. */
const DONNEES: { collection: string; id: string; valeur: unknown }[] = [
  { collection: 'reglages', id: 'mm-par-heure.aspersion.blocs', valeur: 6 },
  { collection: 'reglages', id: 'mm-par-heure.goutte-a-goutte', valeur: 4 },
  { collection: 'reglages', id: 'meteo.commune', valeur: EXEMPLEVILLE },
  // B1 nord à l'aspersion lundi, de nuit, coché au programmateur ; BF3 au goutte-à-goutte mardi, coché à la main.
  { collection: 'planning', id: '2026-11-30.aspersion.B1n', valeur: { jours: [true, false, false, false, false, false, false], mm: 10 } },
  { collection: 'planning', id: '2026-11-30.goutte-a-goutte.BF3', valeur: { jours: [false, true, false, false, false, false, false], mm: 10 } },
  { collection: 'coches', id: '2026-11-30.aspersion.B1n', valeur: { etat: 'fait', mm: 10 } },
  { collection: 'coches', id: '2026-12-01.goutte-a-goutte.BF3', valeur: { etat: 'fait', mm: 10 } },
  // T1 mardi à 9 h 05, hors planning : 6 mm à 9 mm/h, 40 minutes, allé au bout.
  {
    collection: 'arrosages',
    id: 'arrosage-t1',
    valeur: { zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 9, debut: Date.parse('2026-12-01T09:05:00+01:00'), arreteLe: null, alarme: 'horloge' },
  },
  { collection: 'releves', id: 'releve-1', valeur: { compteur: 'eau-potable', dateHeure: '2026-11-01T08:00', indexM3: 1200, remplace: false, ancienIndexM3: null, note: '' } },
  { collection: 'releves', id: 'releve-2', valeur: { compteur: 'eau-potable', dateHeure: '2026-11-30T07:50', indexM3: 1213.872, remplace: false, ancienIndexM3: null, note: 'vanne; fuite' } },
  { collection: 'releves', id: 'releve-3', valeur: { compteur: 'forage', dateHeure: '2026-11-30T07:52', indexM3: 8790.64, remplace: false, ancienIndexM3: null, note: '' } },
  { collection: 'pluies', id: '2026-11-28', valeur: { mm: 2.6, note: 'orage' } },
  { collection: 'previsions', id: '2026-11-29', valeur: { mm: 1.2 } },
];

/** Les données, déjà sur le serveur à l'ouverture de l'appli. */
async function surLeServeur(request: APIRequestContext, info: TestInfo) {
  const envoi = await request.post('/api/synchro/envoyer', {
    headers: { 'X-Essai-Ferme': fermeDEssai(info) },
    data: { lignes: DONNEES.map((ligne) => ({ ...ligne, efface: false, modifieLe: MAINTENANT.getTime() - UNE_HEURE_MS, appareil: ORDINATEUR, appareilNom: 'ordinateur' })) },
  });
  expect(await envoi.json()).toEqual({ refus: [], invalides: [] });
}

const feuille = (page: Page) => page.getByRole('dialog');

/** Télécharge le fichier de la feuille ouverte ; rend son nom et son contenu, octet par octet. */
async function telecharger(page: Page): Promise<{ nom: string; octets: Buffer }> {
  const telechargement = page.waitForEvent('download');
  await feuille(page).getByRole('button', { name: 'Télécharger le fichier' }).click();
  const fichier = await telechargement;
  return { nom: fichier.suggestedFilename(), octets: await readFile(await fichier.path()) };
}

/** Le texte d'un fichier tableur : la marque UTF-8 au début, des fins de ligne CR LF. */
function lignesDuFichier(octets: Buffer): string[] {
  expect([...octets.subarray(0, 3)], 'la marque UTF-8').toEqual([0xef, 0xbb, 0xbf]);
  const texte = octets.toString('utf8');
  expect(texte.startsWith(MARQUE_UTF8)).toBe(true);
  expect(texte.endsWith('\r\n')).toBe(true);
  expect(texte.slice(1, -2).split('\r\n').every((l) => !l.includes('\n')), 'chaque ligne finit par CR LF').toBe(true);
  return texte.slice(1, -2).split('\r\n');
}

/** Sur le téléphone, la feuille ouverte tient dans l'écran, lisible et touchable (§ 7 bis). */
async function feuilleLisible(page: Page) {
  if (!surTelephone()) return;
  expect(await debordement(page)).toBe(0);
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
}

test('les arrosages faits, depuis les réglages : la saison en cours, le début du fichier, puis le fichier', async ({ page, request }, info) => {
  await surLeServeur(request, info);
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const carte = page.getByRole('region', { name: 'Fichiers et tableurs' });
  await expect(carte.getByRole('button', { name: 'Exporter les relevés de compteurs' })).toBeVisible();
  await carte.getByRole('button', { name: 'Exporter les arrosages faits' }).click();

  await expect(feuille(page)).toHaveAccessibleName('Exporter : Arrosages faits');
  await expect(feuille(page).getByLabel('Du')).toHaveValue('2026-04-01');
  await expect(feuille(page).getByLabel('Au')).toHaveValue('2026-12-01');
  const apercu = feuille(page).locator('pre');
  // Les données arrivent du serveur : la feuille se met à jour.
  await expect(feuille(page)).toContainText('Le fichier « arrosages-2026-04-01-au-2026-12-01.csv » compte 3 arrosages.');
  await expect(apercu).toHaveText(
    [
      'Zone;Façon;Date;Heure;mm;Durée;Comment',
      'B1 nord;aspersion;30/11/2026;—;10;1 h 40;programmateur (coché à la main)',
      'T1;aspersion;01/12/2026;09:05;6;40 min;minuteur',
      'BF3;goutte-à-goutte;01/12/2026;—;10;2 h 30;fait à la main',
    ].join('\n'),
  );
  await expect(feuille(page)).toContainText('Fichier tableur (.csv), séparateur point-virgule, virgule pour les décimales : il s’ouvre tel quel dans un tableur français.');
  await feuilleLisible(page);

  const { nom, octets } = await telecharger(page);
  expect(nom).toBe('arrosages-2026-04-01-au-2026-12-01.csv');
  expect(lignesDuFichier(octets)).toEqual([
    'Zone;Façon;Date;Heure;mm;Durée;Comment',
    'B1 nord;aspersion;30/11/2026;—;10;1 h 40;programmateur (coché à la main)',
    'T1;aspersion;01/12/2026;09:05;6;40 min;minuteur',
    'BF3;goutte-à-goutte;01/12/2026;—;10;2 h 30;fait à la main',
  ]);
  await expect(feuille(page)).toBeHidden();
  await expect(carte.getByRole('status')).toHaveText('Fichier « arrosages-2026-04-01-au-2026-12-01.csv » prêt : votre navigateur l’enregistre avec vos téléchargements.');
  expect(erreurs).toEqual([]);
});

test('la période se choisit : un jour, des dates dans l’autre sens, une date manquante', async ({ page, request }, info) => {
  await surLeServeur(request, info);
  await simulerOpenMeteo(page);
  await ouvrir(page, '/reglages', 'Réglages');
  await page.getByRole('button', { name: 'Exporter les arrosages faits' }).click();
  await expect(feuille(page)).toContainText('compte 3 arrosages');

  await feuille(page).getByLabel('Du').fill('2026-12-01');
  await expect(feuille(page)).toContainText('Le fichier « arrosages-2026-12-01-au-2026-12-01.csv » compte 2 arrosages.');
  // Dans l'autre sens, les deux dates s'échangent.
  await feuille(page).getByLabel('Au').fill('2026-11-01');
  await expect(feuille(page)).toContainText('Le fichier « arrosages-2026-11-01-au-2026-12-01.csv » compte 3 arrosages.');
  await feuille(page).getByLabel('Du').fill('2026-11-02');
  await feuille(page).getByLabel('Au').fill('2026-11-29');
  await expect(feuille(page)).toContainText('ne compte aucun arrosage sur cette période : seulement la ligne des titres.');
  await expect(feuille(page).locator('pre')).toHaveText('Zone;Façon;Date;Heure;mm;Durée;Comment');

  await feuille(page).getByLabel('Du').fill('');
  await expect(feuille(page)).toContainText('Indiquez les deux dates de la période.');
  await expect(feuille(page).getByRole('button', { name: 'Télécharger le fichier' })).toBeDisabled();
  await feuille(page).getByRole('button', { name: 'Annuler' }).click();
  await expect(feuille(page)).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'prêt' })).toHaveCount(0);
});

test('les relevés des deux compteurs, depuis l’onglet Compteurs', async ({ page, request }, info) => {
  await surLeServeur(request, info);
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page, '/compteurs', 'Compteurs');
  await page.getByRole('button', { name: 'Exporter les relevés en tableur' }).click();
  await expect(feuille(page)).toHaveAccessibleName('Exporter : Relevés de compteurs');
  await expect(feuille(page)).toContainText('Le fichier « releves-compteurs-2026-04-01-au-2026-12-01.csv » compte 3 relevés.');
  await feuilleLisible(page);

  const { nom, octets } = await telecharger(page);
  expect(nom).toBe('releves-compteurs-2026-04-01-au-2026-12-01.csv');
  expect(lignesDuFichier(octets)).toEqual([
    'Compteur;Date;Index (m³);Volume depuis le précédent (m³);Compteur remplacé;Dernier index de l’ancien compteur (m³);Note',
    'Eau potable;01/11/2026 08:00;1200,000;—;non;;',
    'Eau potable;30/11/2026 07:50;1213,872;13,872;non;;"vanne; fuite"',
    'Forage;30/11/2026 07:52;8790,640;—;non;;',
  ]);
  await expect(page.getByRole('status').filter({ hasText: 'releves-compteurs-2026-04-01-au-2026-12-01.csv' })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('les précipitations, depuis leur historique : prévue, estimée et mesurée, un jour par ligne', async ({ page, request }, info) => {
  await surLeServeur(request, info);
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await page.getByRole('button', { name: 'Historique des précipitations' }).click();
  await page.getByRole('button', { name: 'Exporter en tableur' }).click();
  await expect(feuille(page)).toHaveAccessibleName('Exporter : Précipitations');
  // Du 1er avril au 1er décembre : 245 jours.
  await expect(feuille(page)).toContainText('Le fichier « precipitations-2026-04-01-au-2026-12-01.csv » compte 245 jours.');
  await feuilleLisible(page);

  const { nom, octets } = await telecharger(page);
  expect(nom).toBe('precipitations-2026-04-01-au-2026-12-01.csv');
  const lignes = lignesDuFichier(octets);
  expect(lignes).toHaveLength(246);
  expect(lignes[0]).toBe('Date;Prévue (mm);Estimée (mm);Mesurée (mm);Note');
  expect(lignes[1], 'avant la lecture de la météo, rien n’est connu').toBe('01/04/2026;—;—;—;');
  expect(lignes.slice(-5)).toEqual([
    '27/11/2026;—;0;—;',
    '28/11/2026;—;2,4;2,6;orage',
    '29/11/2026;1,2;1,1;—;',
    '30/11/2026;—;0;—;',
    // Aujourd'hui n'est pas fini : sa pluie n'est pas encore estimée.
    '01/12/2026;—;—;—;',
  ]);
  await expect(page.getByRole('status').filter({ hasText: 'precipitations-2026-04-01-au-2026-12-01.csv' })).toBeVisible();
  if (surTelephone()) expect(await debordement(page)).toBe(0);
  expect(erreurs).toEqual([]);
});
