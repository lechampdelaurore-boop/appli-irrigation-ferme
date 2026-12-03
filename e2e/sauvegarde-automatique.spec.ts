import type { Page } from '@playwright/test';
import { ciblesTropPetites, couperLeServeur, debordement, expect, ouvrir, saisir, test, textesTropPetits } from './outils.ts';

/**
 * La sauvegarde automatique (cahier des charges, § 4.9 ; maquette version
 * 17, réglages ; D-040) : la copie de la semaine au premier échange qui
 * trouve des données, « Sauvegarder maintenant », et « Restaurer cette
 * copie », après confirmation, qui remet tout comme dans la copie, sur le
 * serveur local et sa vraie base.
 */

const MM_H_BLOCS = 'mm/h : Aspersion des blocs B et BF';

function carte(page: Page) {
  return page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Sauvegarde automatique' }) });
}

test('la copie de la semaine, « Sauvegarder maintenant », puis « Restaurer cette copie »', async ({ page }) => {
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const sauvegarde = carte(page);
  await expect(sauvegarde).toContainText('Une fois par semaine, l’appli copie toutes vos données sur votre compte Cloudflare (gratuit) et garde les 8 dernières copies.');
  await expect(sauvegarde.getByText(/^Aucune copie pour l’instant/)).toBeVisible();

  await saisir(page, MM_H_BLOCS, '6,5');
  await expect(page.getByText('Aucune saisie en attente d’envoi.'), 'parti au serveur').toBeVisible();
  // Au premier échange qui trouve des données, le serveur fait la copie de la semaine.
  await page.reload();
  await expect(sauvegarde.getByText(/^Dernière copie : \p{L}+ \d{1,2} \p{L}+ à \d{1,2} h \d{2}$/u)).toBeVisible();
  await expect(sauvegarde.getByRole('button', { name: 'La copie gardée' })).toBeVisible();

  await saisir(page, MM_H_BLOCS, '8');
  await sauvegarde.getByRole('button', { name: 'Sauvegarder maintenant' }).click();
  await expect(sauvegarde.getByRole('status')).toHaveText('Copie faite. Les 8 dernières sont gardées.');
  await expect(sauvegarde.getByText(/^Dernière copie : \p{L}+ \d{1,2} \p{L}+, à l’instant$/u)).toBeVisible();
  await sauvegarde.getByRole('button', { name: 'Sauvegarder maintenant' }).click();
  await expect(sauvegarde.getByRole('status')).toHaveText(/^Rien n’a changé depuis la dernière copie, du \p{L}+ \d{1,2} \p{L}+ à \d{1,2} h \d{2} : elle garde déjà vos données actuelles\.$/u);

  const liste = sauvegarde.getByRole('button', { name: 'Les 2 copies gardées' });
  await expect(liste).toHaveAttribute('aria-expanded', 'false');
  await liste.click();
  const copies = sauvegarde.locator('.copie-gardee');
  await expect(copies).toHaveCount(2);
  await expect(copies.first().getByRole('button')).toHaveAccessibleName(/^Restaurer cette copie du \p{L}+ \d{1,2} \p{L}+ à \d{1,2} h \d{2}$/u);
  await expect(copies.first()).toContainText(/^\p{Lu}\p{L}+ \d{1,2} \p{L}+à \d{1,2} h \d{2}Restaurer cette copie/u);
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);

  await copies.nth(1).getByRole('button', { name: /^Restaurer cette copie/ }).click();
  const confirmation = page.getByRole('dialog', { name: /^Restaurer la copie du \p{L}+ \d{1,2} \p{L}+ à \d{1,2} h \d{2} \?$/u });
  await expect(confirmation).toContainText('Toutes vos données actuelles seront remplacées par cette copie. Faites d’abord « Sauvegarder maintenant » si vous voulez garder l’état actuel.');
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  await confirmation.getByRole('button', { name: 'Annuler' }).click();
  await expect(confirmation).toBeHidden();
  await expect(sauvegarde.getByRole('status')).toHaveText('Restauration annulée : rien n’a été changé.');
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('8');

  await copies.nth(1).getByRole('button', { name: /^Restaurer cette copie/ }).click();
  await confirmation.getByRole('button', { name: 'Restaurer cette copie' }).click();
  await expect(confirmation).toBeHidden();
  await expect(sauvegarde.getByRole('status')).toHaveText('C’est fait : les données de l’appli sont celles de cette copie. Elles partent au serveur, et l’autre appareil suivra.');
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('6,5');
  await expect(page.getByText('Aucune saisie en attente d’envoi.'), 'parti au serveur').toBeVisible();

  await page.reload();
  await expect(page.getByRole('textbox', { name: MM_H_BLOCS })).toHaveValue('6,5');
  expect(erreurs).toEqual([]);
});

test('sans réseau : les copies attendent le serveur, et rien ne change', async ({ page }) => {
  await couperLeServeur(page);
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const sauvegarde = carte(page);
  await expect(sauvegarde.getByText('Hors réseau : les copies sont sur le serveur. Réessayez une fois le réseau revenu.')).toBeVisible();
  await sauvegarde.getByRole('button', { name: 'Sauvegarder maintenant' }).click();
  await expect(sauvegarde.getByRole('status')).toHaveText('Hors réseau : les copies sont sur le serveur. Réessayez une fois le réseau revenu.');
  // Le navigateur dit lui-même, dans la console, chaque demande coupée : ce n'est pas une erreur de l'appli.
  expect(erreurs.filter((e) => !e.includes('net::ERR_INTERNET_DISCONNECTED'))).toEqual([]);
});
