import type { APIRequestContext, Page, TestInfo } from '@playwright/test';
import { choisirExempleville, MAINTENANT, simulerOpenMeteo } from './open-meteo.ts';
import { ciblesTropPetites, couperLeServeur, debordement, expect, fermeDEssai, ligneGardee, ouvrir, surTelephone, test, textesTropPetits } from './outils.ts';

/**
 * « Noter la pluie » et l'historique des précipitations (cahier des charges,
 * § 4.8 ; maquette version 17 ; D-021) : la pluie lue au pluviomètre,
 * aujourd'hui, hier ou un autre jour passé, remplace l'estimation du modèle
 * dans le déficit ; elle se modifie et se supprime ; l'historique, replié au
 * départ, montre 30 jours par défaut la pluie prévue (gardée la veille),
 * estimée et mesurée. Open-Meteo est simulé (e2e/open-meteo.ts), la commune
 * est fictive ; l'heure est le mardi 1er décembre 2026 à 14 h 05.
 */

/** L'ordinateur, sur le serveur : un identifiant d'appareil inventé. */
const ORDINATEUR = 'a9e3d0c4-5b6f-4e1a-8c2d-3f4e5a6b7c8d';
const UNE_MINUTE_MS = 60_000;
const MM = 'mm lus sur votre pluviomètre (virgule acceptée)';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
});

const feuille = (page: Page) => page.getByRole('dialog');
const message = (page: Page, texte: string) => page.getByRole('status').filter({ hasText: texte });
const aujourdHui = (page: Page) => page.getByRole('region', { name: 'Aujourd’hui, mardi 1er décembre' });
const derniers = (page: Page) => page.getByRole('region', { name: 'Les 7 derniers jours' });
const historique = (page: Page) => page.getByRole('button', { name: 'Historique des précipitations' });
const periode = (page: Page, nom: string) => page.getByRole('group', { name: 'Période de l’historique' }).getByRole('button', { name: nom, exact: true });
const tuiles = (page: Page) => page.locator('.tuiles').filter({ hasText: 'Prévue (annoncée la veille)' });
const barres = (page: Page) => page.getByRole('slider');
const chiffre = (page: Page) => page.locator('.graphique-chiffre');
const lignesDuTableau = (page: Page) => page.locator('table.tableau-pluie tbody tr');

/** Note une pluie avec « Noter la pluie » ; `jour` : « Aujourd’hui », « Hier », ou une date « 2026-11-27 ». */
async function noterLaPluie(page: Page, mm: string, jour = 'Aujourd’hui') {
  await page.getByRole('button', { name: 'Noter la pluie' }).click();
  if (jour === 'Aujourd’hui' || jour === 'Hier') await feuille(page).getByRole('button', { name: jour, exact: true }).click();
  else await feuille(page).getByLabel('Jour de la pluie').fill(jour);
  await feuille(page).getByLabel(MM).fill(mm);
  await feuille(page).getByRole('button', { name: 'Enregistrer' }).click();
  await expect(feuille(page)).toBeHidden();
}

/** Des lignes notées sur l'ordinateur, déjà sur le serveur à l'ouverture de l'appli. */
async function surLeServeur(request: APIRequestContext, info: TestInfo, modifieLe: number, lignes: { collection: string; id: string; valeur: unknown }[]) {
  const envoi = await request.post('/api/synchro/envoyer', {
    headers: { 'X-Essai-Ferme': fermeDEssai(info) },
    data: { lignes: lignes.map((ligne) => ({ ...ligne, efface: false, modifieLe, appareil: ORDINATEUR, appareilNom: 'ordinateur' })) },
  });
  expect(await envoi.json()).toEqual({ refus: [], invalides: [] });
}

/** Touche la barre `rang` (à partir de 0) sur `nombre`, du doigt sur le téléphone, à la souris sur l'ordinateur. */
async function toucher(page: Page, rang: number, nombre: number) {
  await barres(page).evaluate((zone) => zone.scrollIntoView({ block: 'center' }));
  const boite = await barres(page).boundingBox();
  if (!boite) throw new Error('graphique absent');
  const x = boite.x + (boite.width * (rang + 0.5)) / nombre;
  const y = boite.y + boite.height * 0.9;
  if (surTelephone()) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

test('la pluie lue au pluviomètre, aujourd’hui puis hier, remplace l’estimation du modèle dans le déficit', async ({ page }) => {
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await choisirExempleville(page);
  await expect(aujourdHui(page).locator('.tuile').nth(2)).toHaveText('1,0 mmPluie prévue');

  // La feuille s'ouvre sur aujourd'hui, prête pour les mm, au clavier numérique.
  await page.getByRole('button', { name: 'Noter la pluie' }).click();
  await expect(feuille(page)).toHaveAccessibleName('Noter la pluie');
  await expect(feuille(page).getByRole('button', { name: 'Aujourd’hui', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(feuille(page).getByLabel('Jour de la pluie')).toHaveValue('2026-12-01');
  const champ = feuille(page).getByLabel(MM);
  await expect(champ).toBeFocused();
  await expect(champ).toHaveAttribute('inputmode', 'decimal');
  await champ.fill('4,5');
  await feuille(page).getByRole('button', { name: 'Enregistrer' }).click();
  await expect(feuille(page)).toBeHidden();
  await expect(message(page, 'Pluie du mardi 1er décembre enregistrée : 4,5 mm.')).toBeVisible();
  await expect(aujourdHui(page).locator('.tuile').nth(2)).toHaveText('4,5 mmPluie mesurée aujourd’hui');
  await expect(aujourdHui(page).locator('.tuile').nth(4)).toHaveText('0,0 mmDéficit (ET0 − pluie)');

  // Hier, d'un toucher : le lundi 30 novembre, dans les 7 derniers jours.
  await expect(derniers(page)).toContainText('Cette pluie est estimée par le modèle météo, pas mesurée par votre pluviomètre.');
  await noterLaPluie(page, '2', 'Hier');
  await expect(message(page, 'Pluie du lundi 30 novembre enregistrée : 2,0 mm.')).toBeVisible();
  await expect(derniers(page).locator('.tuile-chiffre')).toHaveText(['34,6 mm', '8,6 mm', '26,0 mm', '27,7 mm']);
  const lundi = derniers(page).locator('tr.jour-meteo').last();
  await expect(lundi.locator('td.pluie')).toHaveText('2,0');
  await expect(lundi.locator('.deficit-du-jour')).toHaveText('3,0');
  await expect(derniers(page).locator('tr.vent-du-jour').last()).toContainText('pluie mesurée · Vent 10 km/h');
  await expect(derniers(page).locator('tr.vent-du-jour').first()).not.toContainText('pluie mesurée');
  await expect(derniers(page)).toContainText(
    '1 jour avec la pluie mesurée à votre pluviomètre ; les autres jours, la pluie est estimée par le modèle météo. Une pluie notée remplace l’estimation dans le déficit.',
  );

  // Gardée dans l'appareil comme une saisie : elle est toujours là après un rechargement.
  await expect.poll(() => ligneGardee(page, '2026-11-30', 'pluies')).toMatchObject({ valeur: { mm: 2, note: '' }, efface: false });
  await page.reload();
  await expect(derniers(page).locator('.tuile-chiffre').nth(1)).toHaveText('8,6 mm');
  await expect(aujourdHui(page).locator('.tuile').nth(2)).toHaveText('4,5 mmPluie mesurée aujourd’hui');

  // L'historique compte aujourd'hui : la pluie notée ce matin y est déjà.
  await historique(page).click();
  await barres(page).focus();
  await page.keyboard.press('End');
  await expect(chiffre(page)).toHaveText('Mardi 1er décembre : prévue — · estimée — · mesurée 4,5 mm');
  expect(erreurs).toEqual([]);
});

test('« Noter la pluie » refuse en disant quoi faire, accepte un autre jour passé, et prévient avant de remplacer', async ({ page }) => {
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await choisirExempleville(page);
  await page.getByRole('button', { name: 'Noter la pluie' }).click();
  const alerte = feuille(page).getByRole('alert');
  const enregistrer = feuille(page).getByRole('button', { name: 'Enregistrer' });
  const champ = feuille(page).getByLabel(MM);
  const jour = feuille(page).getByLabel('Jour de la pluie');

  await enregistrer.click();
  await expect(alerte).toHaveText('Écrivez les mm lus sur votre pluviomètre, par exemple 4,5.');
  await champ.fill('4,55');
  await enregistrer.click();
  await expect(alerte).toHaveText('Écrivez les mm avec une décimale au plus, par exemple 4,5.');
  await champ.fill('4,5');
  await jour.fill('2026-12-03');
  await enregistrer.click();
  await expect(alerte).toHaveText('Ce jour n’est pas encore passé : vérifiez le jour de la pluie.');

  // Un autre jour passé, au calendrier.
  await jour.fill('2026-11-27');
  await expect(feuille(page).getByRole('button', { name: 'Aujourd’hui', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(feuille(page).getByRole('button', { name: 'Hier', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await enregistrer.click();
  await expect(feuille(page)).toBeHidden();
  await expect(message(page, 'Pluie du vendredi 27 novembre enregistrée : 4,5 mm.')).toBeVisible();

  // Le même jour de nouveau : la feuille prévient, puis remplace.
  await page.getByRole('button', { name: 'Noter la pluie' }).click();
  await expect(feuille(page).getByText('Une pluie est déjà notée')).toHaveCount(0);
  await jour.fill('2026-11-27');
  await expect(feuille(page).getByText('Une pluie est déjà notée ce jour-là (4,5 mm) : elle sera remplacée.')).toBeVisible();
  await champ.fill('5');
  await enregistrer.click();
  await expect(message(page, 'Pluie du vendredi 27 novembre enregistrée : 5,0 mm.')).toBeVisible();
  await expect.poll(() => ligneGardee(page, '2026-11-27', 'pluies')).toMatchObject({ valeur: { mm: 5, note: '' }, efface: false });

  // « Annuler » ne garde rien.
  await page.getByRole('button', { name: 'Noter la pluie' }).click();
  await champ.fill('9');
  await feuille(page).getByRole('button', { name: 'Annuler' }).click();
  await expect(feuille(page)).toBeHidden();
  expect(await ligneGardee(page, '2026-12-01', 'pluies')).toBeNull();
  expect(erreurs).toEqual([]);
});

test('l’historique des précipitations : replié, 30 jours par défaut ; prévue, estimée et mesurée ; le chiffre d’un jour au toucher et au clavier', async ({ page, request }, info) => {
  // Notées sur l'ordinateur une heure plus tôt : quatre pluies prévues gardées la veille et deux pluies mesurées.
  await surLeServeur(request, info, MAINTENANT.getTime() - 60 * UNE_MINUTE_MS, [
    { collection: 'previsions', id: '2026-11-25', valeur: { mm: 4 } },
    { collection: 'previsions', id: '2026-11-26', valeur: { mm: 0.5 } },
    { collection: 'previsions', id: '2026-11-29', valeur: { mm: 3 } },
    { collection: 'previsions', id: '2026-11-30', valeur: { mm: 1.5 } },
    { collection: 'pluies', id: '2026-11-25', valeur: { mm: 3.5, note: '' } },
    { collection: 'pluies', id: '2026-11-29', valeur: { mm: 2, note: 'averse' } },
  ]);
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await choisirExempleville(page);
  await expect(derniers(page)).toContainText('2 jours avec la pluie mesurée à votre pluviomètre');
  await expect(derniers(page).locator('.tuile-chiffre')).toHaveText(['34,6 mm', '7,9 mm', '26,7 mm', '27,7 mm']);

  await expect(historique(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(barres(page)).toHaveCount(0);
  await historique(page).click();
  await expect(historique(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(periode(page, '30 jours')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Du 2 novembre au 1er décembre, en mm par jour.')).toBeVisible();
  await expect(tuiles(page).locator('.tuile-chiffre')).toHaveText(['9,0 mm', '28,2 mm', '5,5 mm']);
  await expect(tuiles(page).locator('.tuile-texte')).toHaveText([
    'Prévue (annoncée la veille), 4 jours sur 30',
    'Estimée par le modèle, 29 jours sur 30',
    'Mesurée à votre pluviomètre, 2 jours sur 30',
  ]);
  await expect(
    page.getByText(
      'rien de « prévu » avant le 25 novembre 2026, premier jour gardé (« — »). La pluie estimée d’un jour vient le lendemain, quand il est fini. Une pluie non notée n’est pas comptée comme un zéro.',
    ),
  ).toBeVisible();

  // Le graphique : une barre par jour ; le chiffre d'un jour au toucher, puis au clavier.
  await expect(barres(page)).toHaveAccessibleName('Pluie prévue et mesurée, par jour');
  await expect(barres(page)).toHaveAttribute('aria-valuemax', '30');
  await expect(chiffre(page)).toHaveText('Touchez un jour pour voir ses trois chiffres.');
  await toucher(page, 27, 30);
  await expect(chiffre(page)).toHaveText('Dimanche 29 novembre : prévue 3,0 mm · estimée 1,1 mm · mesurée 2,0 mm');
  await barres(page).focus();
  await page.keyboard.press('End');
  await expect(chiffre(page), 'aujourd’hui n’est pas fini : rien d’estimé').toHaveText('Mardi 1er décembre : prévue — · estimée — · mesurée —');
  await page.keyboard.press('ArrowLeft');
  await expect(chiffre(page)).toHaveText('Lundi 30 novembre : prévue 1,5 mm · estimée 0,0 mm · mesurée —');
  await expect(barres(page)).toHaveAttribute('aria-valuetext', 'Lundi 30 novembre : prévue 1,5 mm · estimée 0,0 mm · mesurée —');
  await page.keyboard.press('Home');
  await expect(chiffre(page)).toHaveText('Lundi 2 novembre : prévue — · estimée 0,0 mm · mesurée —');
  await expect(barres(page)).toHaveAttribute('aria-valuenow', '1');
  // Le 25 novembre : la barre prévue et la barre mesurée, côte à côte.
  const barre25 = page.locator('.barre.pluie').nth(23);
  await expect(barre25.locator('i.prevue')).not.toHaveAttribute('style', /height: 0/);
  await expect(barre25.locator('i.mesuree')).not.toHaveAttribute('style', /height: 0/);

  // Les 7 derniers jours.
  await periode(page, '7 jours').click();
  await expect(page.getByText('Du 25 novembre au 1er décembre, en mm par jour.')).toBeVisible();
  await expect(tuiles(page).locator('.tuile-chiffre')).toHaveText(['9,0 mm', '6,6 mm', '5,5 mm']);
  await expect(tuiles(page).locator('.tuile-texte').first()).toHaveText('Prévue (annoncée la veille), 4 jours sur 7');
  await expect(barres(page)).toHaveAttribute('aria-valuemax', '7');
  await expect(chiffre(page), 'une autre période, sans jour choisi').toHaveText('Touchez un jour pour voir ses trois chiffres.');

  // Les 90 derniers jours : une barre par semaine, du lundi au dimanche.
  await periode(page, '90 jours').click();
  await expect(page.getByText('Du 3 septembre au 1er décembre, en mm par semaine.')).toBeVisible();
  await expect(tuiles(page).locator('.tuile-chiffre')).toHaveText(['9,0 mm', '93,1 mm', '5,5 mm']);
  await expect(barres(page)).toHaveAccessibleName('Pluie prévue et mesurée, par semaine');
  await expect(barres(page)).toHaveAttribute('aria-valuemax', '14');
  await expect(page.locator('.legende-pluie')).toContainText('une barre par semaine');
  await expect(chiffre(page)).toHaveText('Touchez une semaine pour voir ses trois chiffres.');
  await barres(page).focus();
  await page.keyboard.press('End');
  await expect(chiffre(page)).toHaveText('Semaine du 30 novembre : prévue 1,5 mm (1 jour sur 2) · estimée 0,0 mm (1 jour sur 2) · mesurée —');
  await page.keyboard.press('ArrowLeft');
  await expect(chiffre(page)).toHaveText('Semaine du 23 novembre : prévue 7,5 mm (3 jours sur 7) · estimée 6,6 mm · mesurée 5,5 mm (2 jours sur 7)');
  await page.keyboard.press('Home');
  await expect(chiffre(page), 'la semaine du bord, nommée par son lundi').toHaveText('Semaine du 31 août : prévue — · estimée 5,7 mm · mesurée —');
  expect(erreurs).toEqual([]);
});

test('le tableau de l’historique : une pluie mesurée s’y modifie, change de jour ou se supprime', async ({ page, request }, info) => {
  await surLeServeur(request, info, MAINTENANT.getTime() - 60 * UNE_MINUTE_MS, [
    { collection: 'previsions', id: '2026-11-29', valeur: { mm: 3 } },
    { collection: 'pluies', id: '2026-11-25', valeur: { mm: 3.5, note: '' } },
    { collection: 'pluies', id: '2026-11-29', valeur: { mm: 2, note: 'averse' } },
  ]);
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await choisirExempleville(page);
  await expect(derniers(page)).toContainText('2 jours avec la pluie mesurée à votre pluviomètre');
  await historique(page).click();
  await page.getByRole('button', { name: 'Voir en tableau' }).click();
  await expect(page.getByRole('button', { name: 'Cacher le tableau' })).toHaveAttribute('aria-expanded', 'true');
  await expect(lignesDuTableau(page)).toHaveCount(30);
  await expect(lignesDuTableau(page).first().locator('th')).toContainText('1/12');
  await expect(lignesDuTableau(page).first().locator('td')).toHaveText(['—', '—', '—']);
  await expect(lignesDuTableau(page).nth(1).locator('td')).toHaveText(['—', '0,0', '—']);
  await expect(lignesDuTableau(page).nth(2).locator('td')).toHaveText(['3,0', '1,1', '2,0']);
  await expect(lignesDuTableau(page).last().locator('th')).toContainText('2/11');
  await expect(lignesDuTableau(page).last().locator('td')).toHaveText(['—', '0,0', '—']);
  await expect(page.getByText('Chiffres en mm. Touchez une pluie mesurée pour la modifier ou la supprimer.')).toBeVisible();

  // Modifier : la feuille reprend la pluie notée, avec son jour.
  await page.getByRole('button', { name: 'Modifier la pluie du dimanche 29 novembre : 2,0 mm' }).click();
  await expect(feuille(page)).toHaveAccessibleName('Modifier la pluie du dimanche 29 novembre');
  await expect(feuille(page).getByLabel('Jour de la pluie')).toHaveValue('2026-11-29');
  await expect(feuille(page).getByLabel(MM)).toHaveValue('2,0');
  await expect(feuille(page).getByLabel('Note (facultatif)')).toHaveValue('averse');
  await expect(feuille(page).getByText('Une pluie est déjà notée'), 'c’est elle qu’on modifie').toHaveCount(0);
  await feuille(page).getByLabel(MM).fill('2,5');
  await feuille(page).getByRole('button', { name: 'Enregistrer' }).click();
  await expect(message(page, 'Pluie du dimanche 29 novembre enregistrée : 2,5 mm.')).toBeVisible();
  await expect(lignesDuTableau(page).nth(2).locator('td')).toHaveText(['3,0', '1,1', '2,5']);
  await expect(tuiles(page).locator('.tuile-chiffre').nth(2)).toHaveText('6,0 mm');
  await expect.poll(() => ligneGardee(page, '2026-11-29', 'pluies')).toMatchObject({ valeur: { mm: 2.5, note: 'averse' }, efface: false });

  // Notée au mauvais jour : elle se déplace ; la feuille prévient si le jour choisi a déjà la sienne.
  await page.getByRole('button', { name: 'Modifier la pluie du mercredi 25 novembre : 3,5 mm' }).click();
  await feuille(page).getByLabel('Jour de la pluie').fill('2026-11-29');
  await expect(feuille(page).getByText('Une pluie est déjà notée ce jour-là (2,5 mm) : elle sera remplacée.')).toBeVisible();
  await feuille(page).getByLabel('Jour de la pluie').fill('2026-11-26');
  await expect(feuille(page).getByText('Une pluie est déjà notée')).toHaveCount(0);
  await feuille(page).getByRole('button', { name: 'Enregistrer' }).click();
  await expect(message(page, 'Pluie du mercredi 25 novembre déplacée au jeudi 26 novembre : 3,5 mm.')).toBeVisible();
  await expect(lignesDuTableau(page).nth(5).locator('td').last()).toHaveText('3,5');
  await expect(lignesDuTableau(page).nth(6).locator('td').last()).toHaveText('—');
  await expect.poll(() => ligneGardee(page, '2026-11-25', 'pluies')).toMatchObject({ efface: true });
  await expect.poll(() => ligneGardee(page, '2026-11-26', 'pluies')).toMatchObject({ valeur: { mm: 3.5, note: '' }, efface: false });

  // Supprimer : le déficit reprend l'estimation du modèle.
  await page.getByRole('button', { name: 'Modifier la pluie du dimanche 29 novembre : 2,5 mm' }).click();
  await feuille(page).getByRole('button', { name: 'Supprimer cette pluie' }).click();
  await expect(feuille(page)).toBeHidden();
  await expect(message(page, 'Pluie du dimanche 29 novembre supprimée : le déficit reprend l’estimation du modèle.')).toBeVisible();
  await expect(lignesDuTableau(page).nth(2).locator('td')).toHaveText(['3,0', '1,1', '—']);
  await expect(derniers(page)).toContainText('1 jour avec la pluie mesurée à votre pluviomètre');
  await expect.poll(() => ligneGardee(page, '2026-11-29', 'pluies')).toMatchObject({ efface: true });
  expect(erreurs).toEqual([]);
});

test('chaque lecture garde la pluie prévue pour demain : rien de « prévu » avant ; elle ne compte pas parmi vos saisies', async ({ page }) => {
  await simulerOpenMeteo(page);
  await couperLeServeur(page);
  await ouvrir(page);
  await choisirExempleville(page);
  await expect.poll(() => ligneGardee(page, '2026-12-02', 'previsions')).toMatchObject({ valeur: { mm: 0 }, efface: false });

  await historique(page).click();
  await expect(tuiles(page).locator('.tuile-chiffre')).toHaveText(['—', '28,2 mm', '—']);
  await expect(tuiles(page).locator('.tuile-texte')).toHaveText([
    'Prévue (annoncée la veille), aucun jour sur 30',
    'Estimée par le modèle, 29 jours sur 30',
    'Mesurée à votre pluviomètre, aucun jour sur 30',
  ]);
  await expect(page.getByText('rien de « prévu » avant le 2 décembre 2026, premier jour gardé (« — »).')).toBeVisible();

  // Serveur injoignable : la commune attend d'être envoyée ; la pluie prévue aussi, sans être une saisie de François.
  await page.goto('/reglages');
  await expect(page.getByText('1 saisie en attente d’envoi au serveur.')).toBeVisible();
});

test('une pluie notée ici puis changée plus tard sur l’ordinateur : la plus récente gagne, et l’appli le dit', async ({ page, request }, info) => {
  await simulerOpenMeteo(page);
  await ouvrir(page);
  await choisirExempleville(page);
  await couperLeServeur(page);
  await noterLaPluie(page, '4,5');
  await expect.poll(() => ligneGardee(page, '2026-12-01', 'pluies')).toMatchObject({ valeur: { mm: 4.5, note: '' } });

  // Une minute plus tard, sur l'ordinateur : 6 mm pour le même jour.
  await surLeServeur(request, info, MAINTENANT.getTime() + UNE_MINUTE_MS, [{ collection: 'pluies', id: '2026-12-01', valeur: { mm: 6, note: '' } }]);
  await page.unroute('**/api/**');
  await page.reload();
  const bandeau = message(page, 'la modification la plus récente est gardée');
  await expect(bandeau).toContainText('Pluie notée du 1er décembre modifiée sur l’ordinateur à 14 h 06.');
  await expect(aujourdHui(page).locator('.tuile').nth(2)).toHaveText('6,0 mmPluie mesurée aujourd’hui');
});

test('l’historique ouvert et la feuille « Noter la pluie » : texte de 16 px au moins, cibles de 48 px au moins, rien ne déborde', async ({ page }) => {
  await simulerOpenMeteo(page);
  const { erreurs } = await ouvrir(page);
  await choisirExempleville(page);
  await noterLaPluie(page, '2', 'Hier');
  await historique(page).click();
  await page.getByRole('button', { name: 'Voir en tableau' }).click();
  for (const nom of ['30 jours', '7 jours', '90 jours']) {
    await periode(page, nom).click();
    await expect(page.locator('table.tableau-pluie')).toBeVisible();
    expect(await textesTropPetits(page), nom).toEqual([]);
    expect(await ciblesTropPetites(page), nom).toEqual([]);
    expect(await debordement(page), nom).toBeLessThanOrEqual(0);
    const tableauTropLarge = await page
      .locator('table.tableau-pluie')
      .evaluate((t) => t.getBoundingClientRect().right > (t.closest('.bloc')?.getBoundingClientRect().right ?? 0));
    expect(tableauTropLarge, `${nom} : le tableau tient dans la largeur`).toBe(false);
  }
  await page.getByRole('button', { name: 'Noter la pluie' }).click();
  await expect(feuille(page)).toBeVisible();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  expect(erreurs).toEqual([]);
});
