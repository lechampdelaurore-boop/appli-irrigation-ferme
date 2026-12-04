import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { attendreLaCopieDeLaSemaine, expect, ouvrir, saisir, test } from './outils.ts';

/**
 * Le fichier de sauvegarde (cahier des charges, § 4.9 et § 7 quater ;
 * maquette version 17, réglages, « Fichiers et tableurs ») : exporter toutes
 * les données, puis les remettre comme dans le fichier, après confirmation ;
 * un fichier qui n'en est pas un est refusé, et rien ne change.
 */

const MM_H_BLOCS = 'mm/h : Aspersion des blocs B et BF';

/** Choisit un fichier par le bouton « Importer un fichier de données ». */
async function importer(page: Page, fichier: string | { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const choix = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importer un fichier de données' }).click();
  await (await choix).setFiles(fichier);
}

test('exporter, puis importer : les données reviennent comme dans le fichier', async ({ page }) => {
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  await expect(page.getByText('Aucun fichier de vos données n’a encore été exporté. Rappel une fois par mois, sur la page Météo.')).toBeVisible();
  await saisir(page, MM_H_BLOCS, '6,5');

  const telechargement = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter toutes mes données (fichier)' }).click();
  const fichier = await telechargement;
  expect(fichier.suggestedFilename()).toMatch(/^irrigation-ferme-\d{4}-\d{2}-\d{2}\.json$/);
  const chemin = await fichier.path();
  const contenu = JSON.parse(await readFile(chemin, 'utf8')) as { format: string; lignes: { id: string; valeur: unknown }[] };
  expect(contenu.format).toBe('irrigation-ferme');
  // Le réglage, et l'heure de cet export, que le fichier contient (D-030).
  expect(contenu.lignes.map((l) => [l.id, l.valeur])).toEqual([
    ['mm-par-heure.aspersion.blocs', 6.5],
    ['dernier-export', { le: expect.any(Number) }],
  ]);
  await expect(page.getByText(/^Fichier « irrigation-ferme-\d{4}-\d{2}-\d{2}\.json » prêt/)).toBeVisible();
  await expect(page.getByText(/^Dernier fichier : aujourd’hui à \d{1,2} h \d{2}\. Rappel une fois par mois, sur la page Météo\.$/)).toBeVisible();

  await saisir(page, MM_H_BLOCS, '8');
  await importer(page, chemin);
  const confirmation = page.getByRole('alert').filter({ hasText: 'Remplacer toutes les données de l’appli par celles de ce fichier ?' });
  await expect(confirmation).toContainText(/Sauvegarde faite à \d{1,2} h \d{2} sur (le téléphone|l’ordinateur) : 2 données\. Ce qui a été noté depuis sera remplacé/);
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS }), 'rien ne change avant la confirmation').toHaveValue('8');
  await confirmation.getByRole('button', { name: 'Remplacer' }).click();
  await expect(page.getByText('C’est fait : les données de l’appli sont celles du fichier.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('6,5');
  await expect(page.getByText('Aucune saisie en attente d’envoi.'), 'parti au serveur').toBeVisible();

  await page.reload();
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('6,5');
  expect(erreurs).toEqual([]);
});

test('un fichier illisible, qui n’est pas une sauvegarde, ou abîmé, est refusé ; « Annuler » ne change rien', async ({ page }) => {
  // Un fichier qui ne se laisse pas lire, comme un fichier en ligne choisi sans réseau.
  await page.addInitScript(() => {
    const lire = File.prototype.text;
    File.prototype.text = function (this: File) {
      return this.name === 'en-ligne.json' ? Promise.reject(new DOMException('Fichier hors d’atteinte', 'NotReadableError')) : lire.call(this);
    };
  });
  await ouvrir(page, '/reglages', 'Réglages');
  await saisir(page, MM_H_BLOCS, '7');

  await importer(page, { name: 'en-ligne.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText('Ce fichier n’a pas pu être lu : réessayez, ou choisissez-en un autre. Rien n’a été changé.')).toBeVisible();

  await importer(page, { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"courses":["pain"]}') });
  await expect(page.getByText('Ce fichier n’est pas une sauvegarde de l’appli. Rien n’a été changé.')).toBeVisible();

  const abime = { format: 'irrigation-ferme', version: 1, exporteeLe: '2026-12-02T07:00:00.000Z', appareil: 'téléphone', lignes: [{ collection: 'reglages', id: 'mm-par-heure.aspersion.blocs', valeur: 0, efface: false, modifieLe: 1796200000000, appareil: 'autre-appareil', appareilNom: 'téléphone' }] };
  await importer(page, { name: 'abime.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(abime)) });
  await expect(page.getByText('Ce fichier de sauvegarde est abîmé : une donnée au moins est illisible. Rien n’a été changé.')).toBeVisible();

  const vide = { ...abime, lignes: [] };
  await importer(page, { name: 'vide.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(vide)) });
  const confirmation = page.getByRole('alert').filter({ hasText: 'Remplacer toutes les données de l’appli par celles de ce fichier ?' });
  await expect(confirmation).toContainText('sur le téléphone : 0 donnée.');
  await confirmation.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByText('Import annulé : rien n’a été changé.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('7');
});

test('sans réseau, l’import attend le retour du réseau, puis se fait', async ({ page, context }) => {
  await ouvrir(page, '/reglages', 'Réglages');
  await saisir(page, MM_H_BLOCS, '7');
  await expect(page.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();
  // L'échange suivant trouve des données à copier : la copie de la semaine se fait ici, et non au retour du
  // réseau, pendant le clic sur « Importer un fichier de données », que la carte des copies déplacerait.
  await page.getByRole('button', { name: 'Envoyer maintenant' }).click();
  await attendreLaCopieDeLaSemaine(page);
  const fichier = {
    name: 'sauvegarde.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'irrigation-ferme', version: 1, exporteeLe: new Date().toISOString(), appareil: 'ordinateur', lignes: [] })),
  };
  const confirmation = page.getByRole('alert').filter({ hasText: 'Remplacer toutes les données de l’appli par celles de ce fichier ?' });

  await context.setOffline(true);
  // L'état de la synchronisation, plus haut, change de longueur : il est écrit avant le clic.
  await expect(page.getByText('Hors réseau : vos saisies partiront au retour du réseau.')).toBeVisible();
  await importer(page, fichier);
  await confirmation.getByRole('button', { name: 'Remplacer' }).click();
  await expect(page.getByText('Hors réseau : l’import attend le retour du réseau, pour remplacer aussi ce que l’autre appareil a noté. Rien n’a été changé.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('7');

  await context.setOffline(false);
  // Le retour du réseau relance l'échange de lui-même : il finit avant le clic.
  await expect(page.getByText('À jour avec le serveur.')).toBeVisible();
  await importer(page, fichier);
  await confirmation.getByRole('button', { name: 'Remplacer' }).click();
  await expect(page.getByText('C’est fait : les données de l’appli sont celles du fichier.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS }), 'absent du fichier : effacé').toHaveValue('');
  await expect(page.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();
});
