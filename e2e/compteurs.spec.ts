import type { Page } from '@playwright/test';
import { ciblesTropPetites, couperLeServeur, debordement, expect, fermeDEssai, ouvrir, surTelephone, test, textesTropPetits } from './outils.ts';

/**
 * L'onglet Compteurs (cahier des charges, § 4.6 et recette § 8 point 10 ;
 * D-018) : deux onglets, des relevés notés par l'index, le volume, les
 * jours et la moyenne calculés, un index incohérent refusé dans les deux
 * sens, le compteur remplacé, l'historique replié au départ, la
 * modification et la suppression qui recalculent les volumes. Données
 * fictives.
 */

const INDEX = 'Index lu, en m³ (virgule acceptée)';
const ANCIEN = 'Dernier index de l’ancien compteur (facultatif, pour garder le bon volume)';

type Releve = { date: string; index: string; remplace?: boolean; ancien?: string; note?: string };

/** Ouvre « Nouveau relevé » si besoin, remplit la feuille et l'enregistre. */
async function remplir(page: Page, { date, index, remplace, ancien, note }: Releve): Promise<void> {
  const feuille = page.getByRole('dialog');
  if (!(await feuille.isVisible())) await page.getByRole('button', { name: 'Nouveau relevé' }).click();
  await feuille.getByLabel('Date et heure').fill(date);
  await feuille.getByLabel(INDEX).fill(index);
  if (remplace) {
    await feuille.getByLabel('Compteur remplacé').check();
    if (ancien !== undefined) await feuille.getByLabel(ANCIEN).fill(ancien);
  }
  if (note !== undefined) await feuille.getByLabel('Note (facultatif)').fill(note);
  await feuille.getByRole('button', { name: 'Enregistrer' }).click();
}

/** Note un relevé accepté : la feuille se ferme. */
async function noter(page: Page, releve: Releve): Promise<void> {
  await remplir(page, releve);
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** Les relevés en place (non supprimés) gardés dans la base de l'appareil, et les saisies en attente d'envoi. */
function compter(page: Page): Promise<{ releves: number; enAttente: number }> {
  return page.evaluate(
    () =>
      new Promise<{ releves: number; enAttente: number }>((ok, echec) => {
        const ouverture = indexedDB.open('irrigation-ferme');
        ouverture.onerror = () => echec(ouverture.error);
        ouverture.onsuccess = () => {
          const base = ouverture.result;
          const transaction = base.transaction(['lignes', 'envois']);
          const lignes = transaction.objectStore('lignes').getAll();
          const envois = transaction.objectStore('envois').count();
          transaction.oncomplete = () => {
            base.close();
            const releves = (lignes.result as { collection: string; efface: boolean }[]).filter((l) => l.collection === 'releves' && !l.efface).length;
            ok({ releves, enAttente: envois.result });
          };
          transaction.onerror = () => echec(transaction.error);
        };
      }),
  );
}

/** Le bloc du haut : les deux tuiles du dernier relevé, « Nouveau relevé » et le message de la dernière action. */
const dernier = (page: Page) => page.getByRole('region', { name: /^Dernier relevé/ });
const historique = (page: Page) => page.getByRole('button', { name: /^Historique des relevés/ });

test('deux onglets, rien d’inventé au départ, historique replié', async ({ page }) => {
  const { erreurs } = await ouvrir(page, '/compteurs', 'Compteurs');
  await expect(page.getByRole('button', { name: 'Eau potable' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Forage' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Notez l’index lu sur le compteur.')).toBeVisible();
  await expect(dernier(page).locator('.tuile')).toHaveCount(0);
  await expect(historique(page)).toHaveText('Historique des relevés (0)');
  await expect(historique(page)).toHaveAttribute('aria-expanded', 'false');
  await historique(page).click();
  await expect(page.getByText('Aucun relevé.')).toBeVisible();
  await expect(page.getByText('Les mm arrosés ne sont pas rapprochés des relevés')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('date et heure préremplies à l’heure de la ferme, curseur dans l’index', async ({ page }) => {
  // 13 h 05 UTC le 2 décembre 2026 : 14 h 05 à la ferme.
  await page.clock.setFixedTime(new Date('2026-12-02T13:05:00Z'));
  await ouvrir(page, '/compteurs', 'Compteurs');
  await page.getByRole('button', { name: 'Nouveau relevé' }).click();
  const feuille = page.getByRole('dialog', { name: 'Nouveau relevé : Eau potable' });
  await expect(feuille).toBeVisible();
  await expect(feuille.getByLabel('Date et heure')).toHaveValue('2026-12-02T14:05');
  await expect(feuille.getByLabel(INDEX)).toBeFocused();
  await expect(feuille.getByLabel(INDEX)).toHaveAttribute('inputmode', 'decimal');
  await expect(feuille.getByLabel(ANCIEN)).toHaveCount(0);
  await feuille.getByLabel('Compteur remplacé').check();
  await expect(feuille.getByLabel(ANCIEN)).toBeVisible();
  // Échap ferme la feuille sans rien garder, et le focus revient au bouton.
  await page.keyboard.press('Escape');
  await expect(feuille).toBeHidden();
  await expect(page.getByRole('button', { name: 'Nouveau relevé' })).toBeFocused();
  expect(await compter(page)).toEqual({ releves: 0, enAttente: 0 });
});

test('deux relevés : volume, jours et moyenne, gardés dans l’appareil', async ({ page }) => {
  await couperLeServeur(page);
  await ouvrir(page, '/compteurs', 'Compteurs');
  await noter(page, { date: '2026-11-17T08:00', index: '1204,31', note: 'Fuite réparée au bloc 3' });
  await expect(dernier(page).getByRole('status')).toHaveText('Relevé enregistré.');
  await expect(dernier(page)).toContainText('1 204,310');
  await expect(dernier(page)).toContainText('Dernier index en m³ (17 novembre)');
  await expect(dernier(page)).toContainText('Premier relevé : la consommation se calculera au prochain');

  await noter(page, { date: '2026-11-24T07:45', index: '1213.872' });
  await expect(dernier(page)).toContainText('1 213,872');
  await expect(dernier(page)).toContainText('9,562');
  await expect(dernier(page)).toContainText('m³ depuis le relevé d’avant, en 7 jours');

  await historique(page).click();
  const lignes = page.locator('.releve');
  await expect(lignes).toHaveCount(2);
  await expect(lignes.nth(0)).toContainText('Mardi 24 novembre 2026');
  await expect(lignes.nth(0)).toContainText('Index : 1 213,872 m³');
  await expect(lignes.nth(0)).toContainText('9,562 m³ en 7 jours · 1,368 m³ par jour');
  await expect(lignes.nth(1)).toContainText('Mardi 17 novembre 2026');
  await expect(lignes.nth(1)).toContainText('Premier relevé');
  await expect(lignes.nth(1)).toContainText('Note : Fuite réparée au bloc 3');

  await expect.poll(() => compter(page), { message: 'les relevés sont gardés dans l’appareil, en attente d’envoi' }).toEqual({ releves: 2, enAttente: 2 });
  await page.reload();
  await expect(dernier(page)).toContainText('9,562');
  await expect(historique(page)).toHaveText('Historique des relevés (2)');
  await expect(historique(page)).toHaveAttribute('aria-expanded', 'false');
});

test('un index incohérent est refusé dans les deux sens, et rien n’est gardé', async ({ page }) => {
  await couperLeServeur(page);
  await ouvrir(page, '/compteurs', 'Compteurs');
  await noter(page, { date: '2026-11-10T08:00', index: '1000' });
  await noter(page, { date: '2026-11-24T08:00', index: '1010' });

  const feuille = page.getByRole('dialog');
  // Plus petit que le précédent.
  await remplir(page, { date: '2026-11-30T08:00', index: '1009,999' });
  await expect(feuille.getByRole('alert')).toHaveText('Cet index est plus petit que celui du 24 novembre (1 010,000 m³). Vérifiez la lecture, ou cochez « Compteur remplacé ».');
  // Un relevé ancien ajouté, plus grand que le suivant.
  await remplir(page, { date: '2026-11-17T08:00', index: '1011' });
  await expect(feuille.getByRole('alert')).toHaveText('Cet index est plus grand que celui du relevé suivant, le 24 novembre (1 010,000 m³). Vérifiez la date et l’index.');
  // Plus de trois décimales : refusé, jamais arrondi.
  await remplir(page, { date: '2026-11-17T08:00', index: '1005,1234' });
  await expect(feuille.getByRole('alert')).toContainText('trois décimales au plus');
  await feuille.getByRole('button', { name: 'Annuler' }).click();
  await expect(feuille).toBeHidden();
  await expect(historique(page)).toHaveText('Historique des relevés (2)');

  // Corrigé, le relevé ancien est accepté et les volumes se recalculent autour de lui.
  await noter(page, { date: '2026-11-17T08:00', index: '1004' });
  await historique(page).click();
  await expect(page.locator('.releve').nth(0)).toContainText('6,000 m³ en 7 jours');
  await expect(page.locator('.releve').nth(1)).toContainText('4,000 m³ en 7 jours');
  expect((await compter(page)).releves).toBe(3);
});

test('compteur remplacé : le volume garde l’ancien compteur ; sans son dernier index, « — »', async ({ page }) => {
  await couperLeServeur(page);
  await ouvrir(page, '/compteurs', 'Compteurs');
  await page.getByRole('button', { name: 'Forage' }).click();
  await noter(page, { date: '2026-11-01T08:00', index: '8982,21' });
  await noter(page, { date: '2026-11-08T08:00', index: '2,5', remplace: true, ancien: '8990' });
  await expect(dernier(page)).toContainText('10,290');
  await noter(page, { date: '2026-11-15T08:00', index: '0,5', remplace: true });
  await expect(dernier(page)).toContainText('—');
  await expect(dernier(page)).toContainText('m³ depuis le relevé d’avant : voir l’historique');
  await historique(page).click();
  const lignes = page.locator('.releve');
  await expect(lignes.nth(0)).toContainText('compteur remplacé');
  await expect(lignes.nth(0)).toContainText('Volume : — (dernier index de l’ancien compteur non noté)');
  await expect(lignes.nth(1)).toContainText('compteur remplacé');
  await expect(lignes.nth(1)).toContainText('10,290 m³ en 7 jours');

  // Les relevés du forage ne se mêlent pas à ceux de l'eau potable.
  await page.getByRole('button', { name: 'Eau potable' }).click();
  await expect(historique(page)).toHaveText('Historique des relevés (0)');
  await page.getByRole('button', { name: 'Forage' }).click();
  await expect(historique(page)).toHaveText('Historique des relevés (3)');
});

test('modifier un relevé ancien, puis le supprimer : les volumes se recalculent', async ({ page }) => {
  await couperLeServeur(page);
  await ouvrir(page, '/compteurs', 'Compteurs');
  await noter(page, { date: '2026-11-03T08:00', index: '100' });
  await noter(page, { date: '2026-11-10T08:00', index: '110' });
  await noter(page, { date: '2026-11-17T08:00', index: '125' });
  await historique(page).click();

  await page.getByRole('button', { name: 'Modifier le relevé du mardi 10 novembre 2026 à 8 h 00' }).click();
  const feuille = page.getByRole('dialog', { name: 'Modifier le relevé : Eau potable' });
  await expect(feuille.getByLabel(INDEX)).toHaveValue('110,000');
  await expect(feuille.getByLabel('Date et heure')).toHaveValue('2026-11-10T08:00');
  // Le contrôle vaut aussi pour une correction.
  await feuille.getByLabel(INDEX).fill('126');
  await feuille.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(feuille.getByRole('alert')).toContainText('plus grand que celui du relevé suivant, le 17 novembre');
  await feuille.getByLabel(INDEX).fill('112,5');
  await feuille.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(feuille).toBeHidden();
  await expect(dernier(page).getByRole('status')).toHaveText('Relevé modifié, volumes recalculés.');
  const lignes = page.locator('.releve');
  await expect(lignes.nth(0)).toContainText('12,500 m³ en 7 jours');
  await expect(lignes.nth(1)).toContainText('12,500 m³ en 7 jours');
  expect((await compter(page)).releves).toBe(3);

  await page.getByRole('button', { name: 'Supprimer le relevé du mardi 10 novembre 2026 à 8 h 00' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Supprimer ce relevé ?' });
  await expect(confirmation).toContainText('Mardi 10 novembre 2026 : index 112,500 m³.');
  await confirmation.getByRole('button', { name: 'Annuler' }).click();
  await expect(lignes).toHaveCount(3);
  await page.getByRole('button', { name: 'Supprimer le relevé du mardi 10 novembre 2026 à 8 h 00' }).click();
  await confirmation.getByRole('button', { name: 'Supprimer' }).click();
  await expect(confirmation).toBeHidden();
  await expect(dernier(page).getByRole('status')).toHaveText('Relevé supprimé, volumes recalculés.');
  await expect(lignes).toHaveCount(2);
  await expect(lignes.nth(0)).toContainText('25,000 m³ en 14 jours');
  await expect.poll(async () => (await compter(page)).releves).toBe(2);
});

test('supprimer le relevé d’un compteur remplacé : l’appli prévient avant', async ({ page }) => {
  await couperLeServeur(page);
  await ouvrir(page, '/compteurs', 'Compteurs');
  await noter(page, { date: '2026-11-03T08:00', index: '1300' });
  await noter(page, { date: '2026-11-10T08:00', index: '2,5', remplace: true, ancien: '1304,25' });
  await noter(page, { date: '2026-11-17T08:00', index: '9,5' });
  await historique(page).click();
  await page.getByRole('button', { name: 'Supprimer le relevé du mardi 10 novembre 2026 à 8 h 00' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Supprimer ce relevé ?' });
  await expect(confirmation).toContainText('Sans lui, le relevé du 17 novembre (9,500 m³) contredira celui du 3 novembre (1 300,000 m³) : le volume entre les deux s’écrira « — ».');
  await confirmation.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.locator('.releve').nth(0)).toContainText('Volume : — (ce relevé contredit le relevé d’avant : vérifiez-le)');
});

test('feuille ouverte et historique déplié : texte de 16 px au moins, cibles de 48 px au moins, rien ne déborde', async ({ page }) => {
  const { erreurs } = await ouvrir(page, '/compteurs', 'Compteurs');
  await noter(page, { date: '2026-11-03T08:00', index: '1234,567', note: 'Une note assez longue pour passer à la ligne sur le téléphone' });
  await noter(page, { date: '2026-11-10T08:00', index: '2,5', remplace: true });
  await historique(page).click();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Nouveau relevé' }).click();
  await page.getByRole('dialog').getByLabel('Compteur remplacé').check();
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  const boite = await page.getByRole('dialog').boundingBox();
  const ecran = page.viewportSize();
  expect(boite && ecran).toBeTruthy();
  if (boite && ecran) {
    // Sur le téléphone, la feuille monte du bas, sur toute la largeur ; sur l'ordinateur, elle est au milieu.
    if (surTelephone()) expect([Math.round(boite.x), Math.round(boite.width), Math.round(boite.y + boite.height)]).toEqual([0, ecran.width, ecran.height]);
    else expect(Math.round(boite.x + boite.width / 2)).toBe(Math.round(ecran.width / 2));
  }
  expect(erreurs).toEqual([]);
});

test('un relevé noté sur le téléphone arrive sur l’ordinateur ; corrigé sur l’ordinateur, le téléphone le dit', async ({ browser }, info) => {
  test.skip(surTelephone(), 'les deux appareils sont simulés dans le même parcours');
  const commun = { baseURL: test.info().project.use.baseURL, locale: 'fr-FR', timezoneId: 'Europe/Paris', extraHTTPHeaders: { 'X-Essai-Ferme': fermeDEssai(info) } };
  const telephone = await browser.newContext({ ...commun, viewport: { width: 384, height: 832 }, isMobile: true, hasTouch: true });
  const ordinateur = await browser.newContext({ ...commun, viewport: { width: 1280, height: 900 } });

  const surTelephoneSimule = await telephone.newPage();
  await ouvrir(surTelephoneSimule, '/compteurs', 'Compteurs');
  await noter(surTelephoneSimule, { date: '2026-11-17T08:00', index: '1204,31' });
  await noter(surTelephoneSimule, { date: '2026-11-24T08:00', index: '1213,872' });
  await expect.poll(() => compter(surTelephoneSimule), { message: 'les relevés sont partis au serveur' }).toEqual({ releves: 2, enAttente: 0 });

  const surOrdinateur = await ordinateur.newPage();
  const { erreurs } = await ouvrir(surOrdinateur, '/compteurs', 'Compteurs');
  await expect(dernier(surOrdinateur)).toContainText('9,562');
  await historique(surOrdinateur).click();
  await surOrdinateur.getByRole('button', { name: 'Modifier le relevé du mardi 24 novembre 2026 à 8 h 00' }).click();
  await surOrdinateur.getByRole('dialog').getByLabel(INDEX).fill('1214');
  await surOrdinateur.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await expect.poll(() => compter(surOrdinateur), { message: 'la correction est partie au serveur' }).toEqual({ releves: 2, enAttente: 0 });

  await surTelephoneSimule.reload();
  await expect(dernier(surTelephoneSimule)).toContainText('9,690');
  await expect(surTelephoneSimule.getByText(/^Relevé « Eau potable » du 24 novembre modifié sur l’ordinateur à \d{1,2} h \d{2}\.$/)).toBeVisible();
  expect(erreurs).toEqual([]);
  await telephone.close();
  await ordinateur.close();
});
