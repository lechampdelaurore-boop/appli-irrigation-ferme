import type { Locator, Page } from '@playwright/test';
import { DOSE_BLOCS, MM_H_BLOCS, regler } from './arrosages.ts';
import { choisirExempleville, MAINTENANT, simulerOpenMeteo } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, ligneGardee, ouvrir, saisir, surTelephone, test, textesTropPetits } from './outils.ts';

/**
 * Le planning de la semaine (cahier des charges, § 4.3 ; maquette version
 * 17 ; D-024) : la semaine ouverte sur aujourd'hui, les deux listes
 * « Aspersion » et « Goutte-à-goutte » en deux étapes (cocher les zones,
 * puis toucher leurs jours et régler le total de la semaine, partagé entre
 * les jours cochés), les parts modifiées à la main, « Régler d'un coup »,
 * « Toute la semaine », le déficit de la semaine et l'option « Proposer les
 * mm d'après la météo ». L'heure est celle de la page Météo : mardi
 * 1er décembre 2026, 14 h 05 ; la semaine va du lundi 30 novembre au
 * dimanche 6 décembre.
 */

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
});

const MM_H_T2 = 'mm/h : Aspersion du tunnel T2';
const ID_B1_NORD = '2026-11-30.aspersion.B1n';

const listes = (page: Page) => page.getByRole('group', { name: 'Listes de la semaine' });
const zone = (page: Page, nom: string) => page.getByRole('region', { name: nom, exact: true });
const jour = (ligne: Locator, nom: string) => ligne.getByRole('group', { name: /^Jours de / }).getByRole('button', { name: new RegExp(`^${nom}`) });

/** Ouvre une liste de la Semaine. */
async function ouvrirListe(page: Page, liste: 'Aspersion' | 'Goutte-à-goutte' | 'Toute la semaine') {
  await listes(page).getByRole('button', { name: liste, exact: true }).click();
  await expect(listes(page).getByRole('button', { name: liste, exact: true })).toHaveAttribute('aria-pressed', 'true');
}

/** Coche ou décoche une zone à l'étape 1. */
async function cocher(page: Page, nom: string) {
  await page.locator('.choix-zones').getByRole('button', { name: nom, exact: true }).click();
}

test('la Semaine s’ouvre sur cette semaine, « Toute la semaine » d’abord ; les flèches changent de semaine', async ({ page }) => {
  const { erreurs } = await ouvrir(page, '/semaine', 'Semaine');
  await expect(page.getByRole('heading', { level: 2, name: 'Semaine du 30 novembre au 6 décembre' })).toBeVisible();
  await expect(page.locator('.nom-de-semaine')).toContainText('Cette semaine');
  await expect(listes(page).getByRole('button', { name: 'Toute la semaine' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Semaine vide' })).toBeVisible();

  await page.getByRole('button', { name: 'Semaine suivante', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Semaine du 7 au 13 décembre' })).toBeVisible();
  await expect(page.locator('.nom-de-semaine')).toContainText('Semaine suivante');
  await page.getByRole('button', { name: 'Semaine suivante', exact: true }).click();
  await expect(page.locator('.nom-de-semaine')).toContainText('Dans 2 semaines');
  for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: 'Semaine précédente' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Semaine du 23 au 29 novembre' })).toBeVisible();
  await expect(page.locator('.nom-de-semaine')).toContainText('Semaine passée');
  expect(erreurs).toEqual([]);
});

test('aspersion : cocher une zone, toucher ses jours ; le total de la semaine est partagé entre les jours cochés', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6', [DOSE_BLOCS]: '18' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await ouvrirListe(page, 'Aspersion');
  await expect(page.getByRole('heading', { name: '1. Cochez les zones arrosées à l’aspersion cette semaine' })).toBeVisible();
  await expect(page.getByText('0 cochée sur 31.')).toBeVisible();
  await expect(page.getByText('Cochez d’abord des zones à l’étape 1.')).toBeVisible();

  await cocher(page, 'B1 nord');
  await expect(page.getByText('1 cochée sur 31.')).toBeVisible();
  const ligne = zone(page, 'B1 nord');
  await expect(ligne.getByRole('textbox', { name: 'mm de la semaine pour B1 nord' }), 'la dose habituelle, total de la semaine').toHaveValue('18');
  await expect(ligne).toContainText('de nuit');
  await expect(ligne.locator('.parts-et-duree')).toHaveText('3 h 00 si un seul jour');
  await expect(ligne).toContainText('Touchez au moins un jour, sinon la zone n’est pas arrosée.');

  for (const nom of ['lundi 30 novembre', 'mercredi 2 décembre', 'vendredi 4 décembre']) await jour(ligne, nom).click();
  await expect(ligne.locator('.parts-et-duree')).toHaveText('3 × 6 mm 1 h 00 chaque fois');
  await expect(jour(ligne, 'lundi 30 novembre')).toHaveAccessibleName('lundi 30 novembre, 6 mm');
  await expect(jour(ligne, 'lundi 30 novembre')).toHaveAttribute('aria-pressed', 'true');
  await expect(jour(ligne, 'mardi 1er décembre')).toHaveAttribute('aria-pressed', 'false');

  await saisir(page, 'mm de la semaine pour B1 nord', '10');
  await expect(ligne.locator('.parts-et-duree')).toHaveText('3,3 + 3,3 + 3,4 mm de 33 min à 34 min');
  await expect(jour(ligne, 'vendredi 4 décembre')).toHaveAccessibleName('vendredi 4 décembre, 3,4 mm');

  await saisir(page, 'mm de la semaine pour B1 nord', '10,55');
  await expect(ligne.getByRole('alert')).toHaveText('Écrivez les mm avec une décimale au plus, par exemple 6,5.');
  await ligne.getByRole('button', { name: 'Plus 1 mm pour B1 nord' }).click();
  await expect(ligne.getByRole('textbox', { name: 'mm de la semaine pour B1 nord' })).toHaveValue('11');
  await expect(ligne.getByRole('alert')).toBeHidden();
  await ligne.getByRole('button', { name: 'Moins 1 mm pour B1 nord' }).click();
  await ligne.getByRole('button', { name: 'Moins 1 mm pour B1 nord' }).click();
  await expect(ligne.getByRole('textbox', { name: 'mm de la semaine pour B1 nord' })).toHaveValue('9');
  await expect(ligne.locator('.parts-et-duree')).toHaveText('3 × 3 mm 30 min chaque fois');

  await expect.poll(() => ligneGardee(page, ID_B1_NORD, 'planning')).toMatchObject({ valeur: { jours: [true, false, true, false, true, false, false], mm: 9 }, efface: false });
  await page.reload();
  await ouvrirListe(page, 'Aspersion');
  await expect(zone(page, 'B1 nord').locator('.parts-et-duree')).toHaveText('3 × 3 mm 30 min chaque fois');
  expect(erreurs).toEqual([]);
});

test('la part d’un jour changée à la main : le total se recalcule, et ce jour ne bouge plus', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6', [DOSE_BLOCS]: '18' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await ouvrirListe(page, 'Aspersion');
  await cocher(page, 'B2 sud');
  const ligne = zone(page, 'B2 sud');
  for (const nom of ['lundi 30 novembre', 'mercredi 2 décembre', 'vendredi 4 décembre']) await jour(ligne, nom).click();

  await ligne.getByRole('button', { name: 'Changer la part d’un jour' }).click();
  const feuille = page.getByRole('dialog', { name: 'B2 sud : la part de chaque jour' });
  await expect(feuille).toContainText('Total de la semaine : 18 mm.');
  await feuille.getByRole('textbox', { name: 'Lundi 30 novembre' }).fill('8');
  await expect(feuille).toContainText('mm · 1 h 20');
  await feuille.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(feuille).toBeHidden();
  await expect(ligne.getByRole('status')).toHaveText('Total de la semaine : 20 mm.');
  await expect(ligne.getByRole('textbox', { name: 'mm de la semaine pour B2 sud' })).toHaveValue('20');
  await expect(ligne.locator('.parts-et-duree')).toHaveText('8 + 6 + 6 mm de 1 h 00 à 1 h 20 · part modifiée à la main');

  await jour(ligne, 'jeudi 3 décembre').click();
  await expect(ligne.locator('.parts-et-duree')).toHaveText('8 + 4 + 4 + 4 mm de 40 min à 1 h 20 · part modifiée à la main');

  await ligne.getByRole('button', { name: 'Changer la part d’un jour' }).click();
  await expect(feuille.getByText('Lundi 30 novembre · modifiée à la main')).toBeVisible();
  await feuille.getByRole('textbox', { name: 'Jeudi 3 décembre' }).fill('0');
  await feuille.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(feuille.getByRole('alert')).toContainText('Ces mm ne se lisent pas');
  await feuille.getByRole('button', { name: 'Remettre des parts égales' }).click();
  await expect(feuille).toBeHidden();
  await expect(ligne.locator('.parts-et-duree')).toHaveText('4 × 5 mm 50 min chaque fois');

  await jour(ligne, 'jeudi 3 décembre').click();
  await ligne.getByRole('button', { name: 'Changer la part d’un jour' }).click();
  await feuille.getByRole('textbox', { name: 'Mercredi 2 décembre' }).fill('2');
  await feuille.getByRole('button', { name: 'Enregistrer' }).click();
  await saisir(page, 'mm de la semaine pour B2 sud', '24');
  await expect(ligne.getByRole('status')).toHaveText('Total changé : les parts sont remises à égalité.');
  await expect(ligne.locator('.parts-et-duree')).toHaveText('3 × 8 mm 1 h 20 chaque fois');
  expect(erreurs).toEqual([]);
});

test('décocher une zone efface ses jours, et « Annuler » les remet ; une zone cochée sans jour est signalée', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6', [DOSE_BLOCS]: '12' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await ouvrirListe(page, 'Aspersion');
  await cocher(page, 'B1 nord');
  await cocher(page, 'BF2');
  await jour(zone(page, 'B1 nord'), 'mardi 1er décembre').click();
  await jour(zone(page, 'B1 nord'), 'jeudi 3 décembre').click();

  await cocher(page, 'B1 nord');
  await expect(page.getByRole('status').filter({ hasText: 'B1 nord décochée : ses jours sont effacés.' })).toBeVisible();
  await expect(zone(page, 'B1 nord')).toBeHidden();
  await expect.poll(() => ligneGardee(page, ID_B1_NORD, 'planning')).toMatchObject({ efface: true });
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(zone(page, 'B1 nord').locator('.parts-et-duree')).toHaveText('2 × 6 mm 1 h 00 chaque fois');

  await ouvrirListe(page, 'Toute la semaine');
  const alerte = page.locator('.bandeau.attention');
  await expect(alerte).toContainText('1 zone cochée sans jour : BF2 (aspersion). Sans jour, une zone n’est pas arrosée.');
  await expect(page.getByRole('heading', { level: 2, name: 'Aujourd’hui, mardi 1er décembre' })).toBeVisible();
  // Aujourd'hui, B1 nord est arrosée ce soir, au programmateur (§ 4.2 bis).
  const soir = page.getByRole('region', { name: 'Ce soir, au programmateur' });
  await expect(soir).toContainText('Vanne B1 nord');
  await expect(soir).toContainText('Régler 1 h 00 · 6 mm');
  const jeudi = page.getByRole('region', { name: 'Jeudi 3 décembre' });
  await expect(jeudi).toContainText('B1 nord');
  await expect(jeudi).toContainText('6 mm');
  await expect(page.getByRole('region', { name: 'Lundi 30 novembre' })).toContainText('Rien de prévu.');
  // Sur le téléphone, les jours suivants puis les jours passés ; sur l'ordinateur, les sept jours en colonnes.
  await expect(page.getByRole('heading', { level: 2, name: surTelephone() ? 'Jours passés' : 'Les sept jours' })).toBeVisible();

  await alerte.getByRole('button', { name: 'Choisir les jours' }).click();
  await expect(listes(page).getByRole('button', { name: 'Aspersion', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(zone(page, 'BF2')).toContainText('Touchez au moins un jour');

  await page.getByRole('button', { name: 'Tout décocher' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Tout est décoché : les jours de 1 zone sont effacés.' })).toBeVisible();
  await expect(page.getByText('0 cochée sur 31.')).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByText('2 cochées sur 31.')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('aspersion et goutte-à-goutte : deux listes à part, sur les mêmes zones ; « Régler d’un coup » règle des totaux de semaine', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6', [DOSE_BLOCS]: '12', [MM_H_T2]: '10' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await ouvrirListe(page, 'Goutte-à-goutte');
  await expect(page.getByRole('heading', { name: '1. Cochez les zones arrosées au goutte-à-goutte cette semaine' })).toBeVisible();
  await cocher(page, 'T2');
  const goutte = zone(page, 'T2');
  await expect(goutte.getByRole('textbox', { name: 'mm de la semaine pour T2' }), 'aucune dose habituelle de goutte-à-goutte : rien d’inventé').toHaveValue('');
  await expect(goutte).toContainText('de jour');
  await jour(goutte, 'samedi 5 décembre').click();
  await expect(goutte.locator('.parts-et-duree')).toHaveText('— mm total de la semaine à noter');
  await saisir(page, 'mm de la semaine pour T2', '4');
  await expect(goutte.locator('.parts-et-duree'), 'sans mm/h de goutte-à-goutte, la durée s’écrit « — »').toHaveText('4 mm — en une fois');

  await ouvrirListe(page, 'Aspersion');
  await expect(page.getByText('0 cochée sur 31.')).toBeVisible();
  for (const nom of ['B1 nord', 'B1 sud', 'T2']) await cocher(page, nom);
  await page.getByRole('combobox', { name: 'Régler les mm de la semaine d’un coup pour' }).selectOption({ label: 'B1 (nord et sud)' });
  await page.getByRole('textbox', { name: 'mm de la semaine', exact: true }).fill('20');
  await page.getByRole('button', { name: 'Appliquer' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'zones réglées' })).toHaveText('2 zones réglées à 20 mm pour la semaine, parts à égalité.');
  await expect(zone(page, 'B1 nord').getByRole('textbox', { name: 'mm de la semaine pour B1 nord' })).toHaveValue('20');
  await expect(zone(page, 'B1 sud').getByRole('textbox', { name: 'mm de la semaine pour B1 sud' })).toHaveValue('20');
  await expect(zone(page, 'T2').getByRole('textbox', { name: 'mm de la semaine pour T2' }), 'T2 n’est pas dans le groupe').toHaveValue('');
  await expect(zone(page, 'T2')).toContainText('de jour');

  await page.getByRole('combobox', { name: 'Régler les mm de la semaine d’un coup pour' }).selectOption({ label: 'Tous les BF' });
  await page.getByRole('button', { name: 'Appliquer' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Aucune zone' })).toHaveText('Aucune zone cochée dans ce groupe.');

  await ouvrirListe(page, 'Goutte-à-goutte');
  await expect(zone(page, 'T2').getByRole('textbox', { name: 'mm de la semaine pour T2' }), 'la liste du goutte-à-goutte n’a pas bougé').toHaveValue('4');
  expect(erreurs).toEqual([]);
});

test('le déficit de la semaine aide à décider ; « Proposer les mm d’après la météo » écrit son chiffre à côté du vôtre', async ({ page }) => {
  await simulerOpenMeteo(page);
  await ouvrir(page);
  await choisirExempleville(page);
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6', [DOSE_BLOCS]: '18' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await ouvrirListe(page, 'Aspersion');
  await cocher(page, 'B1 nord');
  await cocher(page, 'T2');
  await jour(zone(page, 'B1 nord'), 'mercredi 2 décembre').click();
  await jour(zone(page, 'T2'), 'jeudi 3 décembre').click();

  const deficit = page.getByRole('region', { name: 'Pour décider vos mm : le déficit de la semaine' });
  await expect(deficit.locator('.tuile').first()).toHaveText('22,3 mmPlein champ : ET0 33,8 − pluie 11,5');
  await expect(deficit.locator('.tuile').nth(1)).toHaveText('27,0 mmSous tunnel : ET0 × 0,80, sans pluie');
  await expect(deficit).toContainText('Du lundi 30 novembre au dimanche 6 décembre : le lundi déjà passé, puis la prévision.');
  await expect(page.locator('.indice', { hasText: /^Semaine : vous/ }), 'l’option est éteinte par défaut').toHaveCount(0);

  const option = page.getByRole('switch', { name: 'Proposer les mm d’après la météo' });
  await expect(option).not.toBeChecked();
  await option.check();
  await expect.poll(() => ligneGardee(page, 'planning.proposer-mm')).toMatchObject({ valeur: true });
  await expect(zone(page, 'B1 nord').locator('.indice')).toHaveText('Semaine : vous 18 mm · météo 22,3 mmPrendre ce chiffre');
  await expect(zone(page, 'T2').locator('.indice')).toContainText('météo 27 mm');
  await zone(page, 'B1 nord').getByRole('button', { name: 'Prendre ce chiffre' }).click();
  await expect(zone(page, 'B1 nord').getByRole('textbox', { name: 'mm de la semaine pour B1 nord' })).toHaveValue('22,3');
  await expect(zone(page, 'B1 nord').getByRole('status')).toHaveText('Chiffre de la météo pris : 22,3 mm pour la semaine.');
  await expect(zone(page, 'B1 nord').getByRole('button', { name: 'Prendre ce chiffre' })).toBeHidden();

  await page.getByRole('button', { name: 'Semaine suivante', exact: true }).click();
  await expect(page.getByText('Déficit de cette semaine : —. La prévision (7 jours) ne couvre pas encore toute la semaine.')).toBeVisible();
  await cocher(page, 'B3 nord');
  await jour(zone(page, 'B3 nord'), 'lundi 7 décembre').click();
  await expect(zone(page, 'B3 nord').locator('.indice')).toHaveText('Vous : 18 mm · Météo : — (la météo lue ne couvre pas toute la semaine)');

  if (surTelephone()) await page.getByRole('banner').getByRole('button', { name: 'Réglages' }).click();
  else await page.locator('nav.cote').getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByRole('region', { name: 'Proposer les mm d’après la météo' }).getByRole('switch')).toBeChecked();
  expect(erreurs).toEqual([]);
});

test('la Semaine se lit et se touche au doigt : textes de 16 px, cibles de 48 px, rien ne déborde', async ({ page }) => {
  await regler(page, { [MM_H_BLOCS]: '6', [DOSE_BLOCS]: '18' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await ouvrirListe(page, 'Aspersion');
  await cocher(page, 'B1 nord');
  await cocher(page, 'B1 sud');
  for (const nom of ['lundi 30 novembre', 'mercredi 2 décembre', 'dimanche 6 décembre']) await jour(zone(page, 'B1 nord'), nom).click();
  await page.getByRole('switch', { name: 'Proposer les mm d’après la météo' }).check();
  await expect(zone(page, 'B1 nord').locator('.indice')).toBeVisible();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBe(0);

  await zone(page, 'B1 nord').getByRole('button', { name: 'Changer la part d’un jour' }).click();
  await expect(page.getByRole('dialog', { name: 'B1 nord : la part de chaque jour' })).toBeVisible();
  expect(await ciblesTropPetites(page)).toEqual([]);
  await page.getByRole('button', { name: 'Annuler' }).click();

  await ouvrirListe(page, 'Toute la semaine');
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBe(0);
});
