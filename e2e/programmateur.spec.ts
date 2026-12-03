import type { Page } from '@playwright/test';
import { MM_H_BLOCS, regler } from './arrosages.ts';
import { MAINTENANT } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, ligneGardee, ouvrir, saisir, surTelephone, test, textesTropPetits } from './outils.ts';
import { carte, compte, horlogeReglee, ligneDe, LUNDI, MARDI, ouvrirListe, planifier } from './semaine.ts';

/**
 * Le soir au programmateur (cahier des charges, § 4.2 bis ; maquette
 * version 17 ; D-026) : « Ce soir, au programmateur » (les vannes dans
 * l'ordre des zones, la durée à régler, le total de la nuit, les
 * avertissements doux au-delà du repère et pour le nord et le sud d'un même
 * bloc), « Cette nuit : fait ? » le lendemain matin (« Pas fait », « Tout
 * fait comme prévu »), « Faire de jour cette fois » et « Remettre de nuit »,
 * le repère dans les réglages, et la ligne du jour en tête de la page Météo.
 * L'horloge de la page part du mardi 1er décembre 2026, 14 h 05.
 */

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: MAINTENANT });
});

const REPERE = 'Me prévenir si la nuit dépasse (heures)';
const lienDuJour = (page: Page) => page.locator('a.lien-du-jour');

test('ce soir au programmateur : les vannes dans l’ordre, leur durée, le total ; « Pas fait » le matin, « Faire de jour cette fois », le repère', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await expect(lienDuJour(page)).toHaveText('Rien à arroser aujourd’huiVoir la Semaine');
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  // B1 nord et B1 sud mardi (12 mm : 2 h 00 chacun) ; BF1 lundi et mardi (14 mm : 7 mm, 1 h 10 chaque fois).
  await planifier(page, 'Aspersion', ['B1 nord', 'B1 sud'], '12', [MARDI]);
  await planifier(page, 'Aspersion', ['BF1'], '14', [LUNDI, MARDI]);
  await ouvrirListe(page, 'Toute la semaine');

  // Le matin : la nuit de lundi demande « Fait cette nuit ? ».
  const matin = carte(page, 'Cette nuit : fait ?');
  await expect(matin).toContainText('Programmé hier soir. Cochez ce qui a été arrosé, ou « Tout fait comme prévu ».');
  await expect(ligneDe(matin, 'BF1')).toContainText('7 mm · 1 h 10 réglées');

  // Ce soir : les vannes dans l'ordre des zones, la durée à régler, le total ; le nord et le sud de B1 la même nuit.
  const soir = carte(page, 'Ce soir, au programmateur');
  await expect(soir.locator('.nom-de-ligne')).toHaveText(['Vanne B1 nord', 'Vanne B1 sud', 'Vanne BF1']);
  await expect(soir.locator('.numero-de-vanne')).toHaveText(['1', '2', '3']);
  await expect(ligneDe(soir, 'Vanne B1 nord')).toContainText('Régler 2 h 00 · 12 mm');
  await expect(ligneDe(soir, 'Vanne BF1')).toContainText('Régler 1 h 10 · 7 mm');
  await expect(soir).toContainText('Total de la nuit : 5 h 10, les vannes passant l’une après l’autre.');
  await expect(soir).not.toContainText('repère');
  await expect(soir).toContainText('B1 nord et B1 sud la même nuit. Il n’y a qu’une ligne dans ce bloc : il faudrait la déplacer entre les deux. À vous de voir : l’appli ne change rien.');
  await expect(soir).toContainText('Demain matin, l’appli vous demandera « Fait cette nuit ? ».');
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBe(0);

  // « Pas fait » : BF1 de lundi revient ce soir, « reportée d'hier » ; la nuit passe le repère de 6 h.
  await matin.getByRole('button', { name: 'Pas fait : BF1' }).click();
  await expect(matin).toHaveCount(0);
  await expect.poll(() => ligneGardee(page, '2026-11-30.aspersion.BF1', 'coches')).toMatchObject({ valeur: { etat: 'pas-fait', au: '2026-12-01' }, efface: false });
  await expect(soir.locator('.nom-de-ligne')).toHaveText(['Vanne B1 nord', 'Vanne B1 sud', 'Vanne BF1', 'Vanne BF1']);
  await expect(soir.getByRole('listitem').nth(2)).toContainText('Régler 1 h 10 · 7 mm · reportée d’hier');
  await expect(soir.getByRole('listitem').nth(3)).not.toContainText('reportée');
  await expect(soir).toContainText('Total de la nuit : 6 h 20');
  await expect(soir).toContainText('C’est plus long que votre repère de 6 h. À vous de voir : l’appli ne change rien.');

  // « Faire de jour cette fois » : B1 sud passe à l'aspersion de jour, avec « Démarrer » ; « Remettre de nuit » la ramène.
  await soir.getByRole('button', { name: 'Faire de jour cette fois : B1 sud' }).click();
  await expect(soir.locator('.nom-de-ligne')).toHaveText(['Vanne B1 nord', 'Vanne BF1', 'Vanne BF1']);
  await expect(soir).toContainText('Total de la nuit : 4 h 20');
  await expect(soir).not.toContainText('la même nuit');
  await expect(soir).not.toContainText('repère');
  const deJour = carte(page, 'Aspersion de jour');
  const b1Sud = ligneDe(deJour, 'B1 sud');
  await expect(b1Sud.locator('.meta-de-ligne')).toHaveText('Aspersion');
  await expect(b1Sud).toContainText('12 mm · 2 h 00 · fin vers 16 h 05');
  await expect(b1Sud.getByRole('button', { name: 'Démarrer B1 sud' })).toBeVisible();
  await b1Sud.getByRole('button', { name: 'Remettre de nuit : B1 sud' }).click();
  await expect(ligneDe(deJour, 'B1 sud')).toHaveCount(0);
  await expect(soir.locator('.nom-de-ligne')).toHaveText(['Vanne B1 nord', 'Vanne B1 sud', 'Vanne BF1', 'Vanne BF1']);
  await expect.poll(() => ligneGardee(page, '2026-12-01.aspersion.B1s', 'coches')).toMatchObject({ efface: true });

  // Le repère, dans les réglages : 6 h au départ, jamais vide ; à 7 h, plus d'avertissement.
  await ouvrir(page, '/reglages', 'Réglages');
  const repere = page.getByRole('textbox', { name: REPERE });
  await expect(repere).toHaveValue('6');
  await saisir(page, REPERE, '');
  await expect(page.getByRole('alert')).toHaveText('Écrivez un nombre plus grand que 0, jusqu’à 24 h, par exemple 6,5.');
  await saisir(page, REPERE, '7');
  await expect.poll(() => ligneGardee(page, 'programmateur.repere-heures')).toMatchObject({ valeur: 7, efface: false });
  await page.getByRole('button', { name: 'Retour' }).click();

  // La page Météo résume la journée et mène à la Semaine.
  await expect(lienDuJour(page)).toHaveText('Aujourd’hui : 4 zones à arroserdont 4 ce soir au programmateur. Voir la Semaine');
  await lienDuJour(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Semaine' })).toBeVisible();
  await expect(soir).toContainText('Total de la nuit : 6 h 20');
  await expect(soir).not.toContainText('repère');

  // Le lendemain matin : la liste d'hier soir demande « Fait cette nuit ? » ; « Tout fait comme prévu » coche tout.
  await page.clock.fastForward('20:00:00');
  await page.getByRole('link', { name: 'Météo', exact: true }).click();
  await expect(lienDuJour(page)).toHaveText('Rien à arroser aujourd’huiNuit dernière à confirmer. Voir la Semaine');
  await lienDuJour(page).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Aujourd’hui, mercredi 2 décembre' })).toBeVisible();
  await expect(matin.locator('.nom-de-ligne')).toHaveText(['B1 nord', 'B1 sud', 'BF1', 'BF1']);
  await expect(matin.getByRole('checkbox', { name: 'Fait cette nuit : BF1, reportée' })).toBeVisible();
  await expect(compte(page)).toHaveText(['0 faite sur 4 cette semaine']);
  await matin.getByRole('button', { name: 'Tout fait comme prévu' }).click();
  await expect(matin).toHaveCount(0);
  await expect(compte(page)).toHaveText(['4 faites sur 4 cette semaine']);
  await expect(soir).toContainText('Rien à programmer ce soir.');
  await expect.poll(() => ligneGardee(page, '2026-11-30.aspersion.BF1', 'coches')).toMatchObject({ valeur: { etat: 'fait', mm: 7 } });
  if (surTelephone()) await expect(ligneDe(page.getByRole('region', { name: 'Mardi 1er décembre' }), 'B1 nord')).toContainText('prévu 12 mm · arrosé 12 mm (programmateur)');
  expect(erreurs).toEqual([]);
});

test('passées « de jour cette fois », les deux moitiés d’un bloc se font au minuteur ; à la fin, la zone suivante du jour demande de déplacer le matériel', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await planifier(page, 'Aspersion', ['B2 nord', 'B2 sud'], '1', [MARDI]);
  await ouvrirListe(page, 'Toute la semaine');

  const soir = carte(page, 'Ce soir, au programmateur');
  await soir.getByRole('button', { name: 'Faire de jour cette fois : B2 nord' }).click();
  await soir.getByRole('button', { name: 'Faire de jour cette fois : B2 sud' }).click();
  await expect(soir).toContainText('Rien à programmer ce soir.');

  const deJour = carte(page, 'Aspersion de jour');
  await ligneDe(deJour, 'B2 nord').getByRole('button', { name: 'Démarrer B2 nord' }).click();
  await horlogeReglee(page, 'Réglez votre Horloge sur 10 min');
  await expect(ligneDe(deJour, 'B2 nord')).toContainText(/1 mm · 10 min · en cours, fin vers 14 h 1\d/);
  // Le nord tourne : le sud attend, c'est le même matériel (D-022).
  await ligneDe(deJour, 'B2 sud').getByRole('button', { name: 'Démarrer B2 sud' }).click();
  await expect(ligneDe(deJour, 'B2 sud').getByRole('alert')).toContainText('B2 nord tourne encore à l’aspersion.');

  await page.clock.fastForward('10:00');
  await page.getByRole('alertdialog', { name: 'Arrosage terminé' }).getByRole('button', { name: 'Arrêt' }).click();
  const suivante = page.getByRole('dialog', { name: 'Zone suivante du jour' });
  await expect(suivante).toContainText('Déplacez le matériel, puis B2 sud, 1 mm prévus.');
  await expect(suivante.getByRole('button', { name: 'Démarrer B2 sud' })).toBeVisible();
  await suivante.getByRole('button', { name: 'Plus tard' }).click();
  await expect(ligneDe(deJour, 'B2 nord')).toContainText('prévu 1 mm · arrosé 1 mm (minuteur)');
  await expect(compte(page)).toHaveText(['1 faite sur 2 cette semaine']);
  expect(erreurs).toEqual([]);
});
