import type { Locator, Page } from '@playwright/test';
import { MINUTE, MM_H_BLOCS, regler } from './arrosages.ts';
import { MAINTENANT } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, ligneGardee, surTelephone, test, textesTropPetits } from './outils.ts';
import { carte, compte, horlogeReglee, JEUDI, ligneDe, LUNDI, MARDI, ouvrirListe, planifier } from './semaine.ts';

/**
 * La semaine suivante et la reprise automatique (cahier des charges, § 4.5
 * et § 4.5 bis ; maquette version 17 ; D-027) : l'aperçu d'une semaine à
 * venir encore vierge, enregistré à la première modification ou le lundi à
 * 0 h ; « Vider cette semaine » ; « Tout remettre pour la semaine suivante »
 * (le détail des blocs, l'échange nord/sud, « Garder exactement les mêmes
 * jours », « Annuler », « Remplacer » ou « Ajouter ») ; « Reprendre la
 * dernière semaine remplie » ; le réglage éteint ; « Ligne au nord » et
 * « Votre ligne est au nord : commencez par B2 nord ? ». L'horloge de la
 * page part du mardi 1er décembre 2026, 14 h 05.
 */

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: MAINTENANT });
});

const VENDREDI = 'vendredi 4 décembre';
const suivante = (page: Page) => page.getByRole('button', { name: 'Semaine suivante', exact: true });
const precedente = (page: Page) => page.getByRole('button', { name: 'Semaine précédente', exact: true });
const titre = (page: Page, dates: string) => page.getByRole('heading', { level: 2, name: `Semaine ${dates}` });
const apercu = (page: Page) => page.locator('.apercu-de-reprise');
const annonce = (page: Page) => page.locator('.annonce-de-semaine');
const zone = (page: Page, nom: string) => page.getByRole('region', { name: nom, exact: true });
const jour = (ligne: Locator, nom: string) => ligne.getByRole('group', { name: /^Jours de / }).getByRole('button', { name: new RegExp(`^${nom}`) });
const toutRemettre = (page: Page) => page.getByRole('button', { name: 'Tout remettre pour la semaine suivante' });

/** B1 nord lundi et mardi (12 mm), B1 sud jeudi et vendredi (10 mm) : la ligne finit la semaine au sud. */
async function semaineDeB1(page: Page) {
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await planifier(page, 'Aspersion', ['B1 nord'], '12', [LUNDI, MARDI]);
  await planifier(page, 'Aspersion', ['B1 sud'], '10', [JEUDI, VENDREDI]);
}

test('« Tout remettre pour la semaine suivante » : le détail des blocs, l’échange nord/sud, « Annuler », puis « Ajouter » ; « Ligne au nord »', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await semaineDeB1(page);
  // Rien d'arrosé encore : la ligne est au nord, la première moitié prévue cette semaine.
  await expect(zone(page, 'B1 nord').locator('.nom-de-zone')).toContainText('Ligne au nord');
  await expect(zone(page, 'B1 sud').locator('.nom-de-zone')).toContainText('Ligne au nord');
  await ouvrirListe(page, 'Toute la semaine');
  await expect(carte(page, 'Semaine suivante')).toContainText('Réglage allumé : la semaine suivante reprend celle-ci toute seule');

  // La semaine suivante, encore vierge : l'aperçu de sa reprise, qui commence au sud ; rien n'est écrit.
  await suivante(page).click();
  await expect(titre(page, 'du 7 au 13 décembre')).toBeVisible();
  await expect(apercu(page)).toContainText('Aperçu : reprise de la semaine du 30 novembre, pas encore enregistrée.');
  await expect(apercu(page)).toContainText('Elle sera enregistrée à votre première modification, ou lundi à 0 h.');
  await expect(compte(page)).toHaveText(['0 faite sur 4']);
  await expect(ligneDe(page.getByRole('region', { name: 'Lundi 7 décembre' }), 'B1 sud')).toBeVisible();
  await expect(ligneDe(page.getByRole('region', { name: 'Jeudi 10 décembre' }), 'B1 nord')).toBeVisible();
  expect(await ligneGardee(page, '2026-12-07.aspersion.B1s', 'planning')).toBeNull();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBe(0);

  // Depuis cette semaine : le détail, « Garder exactement les mêmes jours », puis « Recopier ».
  await precedente(page).click();
  await toutRemettre(page).click();
  const feuille = page.getByRole('dialog', { name: 'Recopier sur la semaine suivante' });
  await expect(feuille).toContainText('4 lignes pour la semaine du 7 au 13 décembre. Seuls les mm prévus sont repris ; toutes les cases sont décochées.');
  await expect(feuille.locator('.blocs-recopies li')).toHaveText([
    'B1 : la ligne finit au sud : la semaine suivante commence au sud, nord et sud échangent leurs jours (chacun garde ses mm)',
  ]);
  const garder = feuille.getByRole('checkbox', { name: 'Garder exactement les mêmes jours' });
  await garder.check();
  await expect(feuille.locator('.blocs-recopies li')).toHaveText(['B1 : mêmes jours, commence au nord']);
  await garder.uncheck();
  await expect(feuille.getByRole('button', { name: 'Ajouter' }), 'un aperçu n’est pas une semaine remplie').toHaveCount(0);
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  await feuille.getByRole('button', { name: 'Recopier', exact: true }).click();
  await expect(feuille).toBeHidden();

  // La semaine suivante s'affiche, recopiée, avec « Annuler ».
  await expect(titre(page, 'du 7 au 13 décembre')).toBeVisible();
  await expect(annonce(page)).toContainText('Semaine recopiée : 4 lignes.');
  await expect(apercu(page)).toHaveCount(0);
  await expect.poll(() => ligneGardee(page, '2026-12-07.aspersion.B1s', 'planning')).toMatchObject({ valeur: { jours: [true, true, false, false, false, false, false], mm: 10 }, efface: false });
  await expect.poll(() => ligneGardee(page, '2026-12-07', 'semaines')).toMatchObject({ valeur: { reprise: null }, efface: false });

  // « Annuler » : l'écran revient sur cette semaine ; la suivante redevient un aperçu.
  await annonce(page).getByRole('button', { name: 'Annuler' }).click();
  await expect(titre(page, 'du 30 novembre au 6 décembre')).toBeVisible();
  await expect.poll(() => ligneGardee(page, '2026-12-07', 'semaines')).toMatchObject({ efface: true });
  await expect.poll(() => ligneGardee(page, '2026-12-07.aspersion.B1s', 'planning')).toMatchObject({ efface: true });
  await suivante(page).click();
  await expect(apercu(page)).toBeVisible();

  // Sur une semaine déjà remplie : « Remplacer » ou « Ajouter », qui ne double pas une zone déjà prévue le même jour.
  await precedente(page).click();
  await toutRemettre(page).click();
  await feuille.getByRole('button', { name: 'Recopier', exact: true }).click();
  await expect(annonce(page)).toContainText('Semaine recopiée : 4 lignes.');
  await precedente(page).click();
  await toutRemettre(page).click();
  await expect(feuille).toContainText('La semaine suivante a déjà des lignes. « Ajouter » ne double pas une zone déjà prévue le même jour.');
  await expect(feuille.getByRole('button', { name: 'Remplacer' })).toBeVisible();
  await feuille.getByRole('button', { name: 'Ajouter' }).click();
  await expect(annonce(page)).toContainText('Semaine recopiée : 4 lignes.');
  await expect(compte(page)).toHaveText(['0 faite sur 4']);
  expect(erreurs).toEqual([]);
});

test('l’aperçu s’enregistre à la première modification ; « Vider cette semaine », « Reprendre la dernière semaine remplie » ; le réglage éteint', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await planifier(page, 'Aspersion', ['B3 nord'], '6', [MARDI]);

  // La semaine suivante : la première modification (B3 nord aussi le mercredi) enregistre la reprise.
  await suivante(page).click();
  await expect(apercu(page)).toBeVisible();
  await expect(jour(zone(page, 'B3 nord'), 'mardi 8 décembre')).toHaveAttribute('aria-pressed', 'true');
  await jour(zone(page, 'B3 nord'), 'mercredi 9 décembre').click();
  await expect(apercu(page)).toHaveCount(0);
  await expect(compte(page)).toHaveText(['0 faite sur 2', 'Reprise de la semaine passée, enregistrée']);
  await expect.poll(() => ligneGardee(page, '2026-12-07', 'semaines')).toMatchObject({ valeur: { reprise: '2026-11-30' }, efface: false });
  await expect.poll(() => ligneGardee(page, '2026-12-07.aspersion.B3n', 'planning')).toMatchObject({ valeur: { jours: [false, true, true, false, false, false, false], mm: 6 } });

  // Dans deux semaines : l'aperçu reprend la semaine du 7 décembre ; « Vider cette semaine ».
  await ouvrirListe(page, 'Toute la semaine');
  await suivante(page).click();
  await expect(apercu(page)).toContainText('Aperçu : reprise de la semaine du 7 décembre, pas encore enregistrée.');
  await apercu(page).getByRole('button', { name: 'Vider cette semaine' }).click();
  await page.getByRole('dialog', { name: 'Vider cette semaine ?' }).getByRole('button', { name: 'Vider la semaine' }).click();
  await expect(annonce(page)).toHaveText('La semaine est vide.');
  await expect(page.getByRole('heading', { name: 'Semaine vide' })).toBeVisible();
  await expect.poll(() => ligneGardee(page, '2026-12-14', 'semaines')).toMatchObject({ valeur: { reprise: null }, efface: false });

  // « Reprendre la dernière semaine remplie », puis « Annuler ».
  await page.getByRole('button', { name: 'Reprendre la dernière semaine remplie' }).click();
  await expect(annonce(page)).toContainText('Semaine du 7 décembre reprise : 2 lignes.');
  await expect(compte(page)).toHaveText(['0 faite sur 2']);
  await annonce(page).getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('heading', { name: 'Semaine vide' })).toBeVisible();

  // Le réglage éteint : une semaine nouvelle arrive vide.
  if (surTelephone()) await page.getByRole('banner').getByRole('button', { name: 'Réglages' }).click();
  else await page.locator('nav.cote').getByRole('link', { name: 'Réglages' }).click();
  const reprise = page.getByRole('switch', { name: 'Reprendre la semaine passée automatiquement' });
  await expect(reprise).toBeChecked();
  await reprise.uncheck();
  await expect.poll(() => ligneGardee(page, 'planning.reprise-auto')).toMatchObject({ valeur: false });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Semaine' })).toBeVisible();
  for (let i = 0; i < 3; i += 1) await suivante(page).click();
  await expect(titre(page, 'du 21 au 27 décembre')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Semaine vide' })).toBeVisible();
  await expect(apercu(page)).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('« Votre ligne est au nord : commencez par B2 nord ? » quand la moitié sud d’un bloc passé de jour démarre la première', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await planifier(page, 'Aspersion', ['B2 nord', 'B2 sud'], '1', [MARDI]);
  await ouvrirListe(page, 'Toute la semaine');
  const soir = carte(page, 'Ce soir, au programmateur');
  await soir.getByRole('button', { name: 'Faire de jour cette fois : B2 nord' }).click();
  await soir.getByRole('button', { name: 'Faire de jour cette fois : B2 sud' }).click();

  const deJour = carte(page, 'Aspersion de jour');
  const demarrerSud = ligneDe(deJour, 'B2 sud').getByRole('button', { name: 'Démarrer B2 sud' });
  await demarrerSud.click();
  const feuille = page.getByRole('dialog', { name: 'Votre ligne est au nord : commencez par B2 nord ?' });
  await expect(feuille).toContainText('Un seul déplacement de ligne par bloc et par semaine.');
  await expect(feuille.getByRole('button', { name: 'Démarrer B2 sud quand même' })).toBeVisible();
  await feuille.getByRole('button', { name: 'Fermer' }).click();
  await expect(feuille).toBeHidden();
  await expect(demarrerSud, 'rien n’a démarré').toBeVisible();

  await demarrerSud.click();
  await feuille.getByRole('button', { name: 'Commencer par B2 nord' }).click();
  await horlogeReglee(page, 'Réglez votre Horloge sur 10 min');
  await expect(ligneDe(deJour, 'B2 nord')).toContainText('en cours');
  // B2 nord tourne : B2 sud attend, sans nouvelle question (D-022).
  await demarrerSud.click();
  await expect(feuille).toBeHidden();
  await expect(ligneDe(deJour, 'B2 sud').getByRole('alert')).toContainText('B2 nord tourne encore à l’aspersion.');
  expect(erreurs).toEqual([]);
});

test('le lundi à 0 h, la semaine qui commence reprend la semaine passée, enregistrée', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await semaineDeB1(page);
  await ouvrirListe(page, 'Toute la semaine');
  await expect.poll(() => ligneGardee(page, '2026-11-30.aspersion.B1s', 'planning')).toMatchObject({ efface: false });

  // Du mardi 1er décembre, 14 h 05, au lundi 7 décembre, 0 h 05.
  await page.clock.fastForward(130 * 60 * MINUTE);
  await expect(titre(page, 'du 7 au 13 décembre')).toBeVisible();
  await expect(page.locator('.nom-de-semaine')).toContainText('Cette semaine');
  await expect(compte(page)).toHaveText(['0 faite sur 4 cette semaine', 'Reprise de la semaine passée, enregistrée']);
  await expect(apercu(page)).toHaveCount(0);
  await expect.poll(() => ligneGardee(page, '2026-12-07', 'semaines')).toMatchObject({ valeur: { reprise: '2026-11-30' }, efface: false });
  await expect.poll(() => ligneGardee(page, '2026-12-07.aspersion.B1s', 'planning')).toMatchObject({ valeur: { jours: [true, true, false, false, false, false, false], mm: 10 } });
  // La ligne a fini la semaine passée au sud : ce soir, B1 sud au programmateur.
  await expect(carte(page, 'Ce soir, au programmateur').locator('.nom-de-ligne')).toHaveText(['Vanne B1 sud']);
  expect(erreurs).toEqual([]);
});
