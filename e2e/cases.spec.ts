import type { Locator, Page } from '@playwright/test';
import { arrosagesGardes, arreterPlusTot, DOSE_BLOCS, MM_H_BLOCS, MM_H_GOUTTE, regler } from './arrosages.ts';
import { MAINTENANT } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, ligneGardee, saisir, surTelephone, test, textesTropPetits } from './outils.ts';

/**
 * Les cases « fait » du planning et le minuteur relié au planning (cahier
 * des charges, § 4.4, § 4.2 points 1 et 3, § 4.2 bis et ter ; maquette
 * version 17 ; D-025) : aujourd'hui en tête de « Toute la semaine », une
 * ligne qui se démarre de sa carte et se coche seule à la fin de son
 * minuteur, « en partie » quand il est arrêté plus tôt, les zones d'hier,
 * le goutte-à-goutte branché ensemble, l'aspersion de nuit cochée à la
 * main, et « Irriguer maintenant » qui propose la dose du planning.
 * L'horloge de la page part du mardi 1er décembre 2026, 14 h 05 (la semaine
 * va du lundi 30 novembre au dimanche 6 décembre), avance d'elle-même, et
 * le parcours la fait sauter en avant.
 */

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: MAINTENANT });
});

const MM_H_T1 = 'mm/h : Aspersion du tunnel T1';
const MM_H_T2 = 'mm/h : Aspersion du tunnel T2';
const MM_H_T3 = 'mm/h : Aspersion du tunnel T3';
const MARDI = 'mardi 1er décembre';
const LUNDI = 'lundi 30 novembre';
const JEUDI = 'jeudi 3 décembre';

const listes = (page: Page) => page.getByRole('group', { name: 'Listes de la semaine' });
const carte = (page: Page, titre: string) => page.getByRole('region', { name: titre, exact: true });
const compte = (page: Page) => page.locator('.compte-de-la-semaine .etiquette');
/** La ligne d'une zone dans une carte ou un jour : celle qui porte son nom. */
const ligneDe = (region: Locator, nom: string) => region.getByRole('listitem').filter({ has: region.page().getByText(nom, { exact: true }) });
const caseDe = (region: Locator, nom: string) => region.getByRole('checkbox', { name: `Fait : ${nom}` });

async function ouvrirListe(page: Page, liste: 'Aspersion' | 'Goutte-à-goutte' | 'Toute la semaine') {
  await listes(page).getByRole('button', { name: liste, exact: true }).click();
  await expect(listes(page).getByRole('button', { name: liste, exact: true })).toHaveAttribute('aria-pressed', 'true');
}

/** Prévoit des zones dans une liste de la Semaine : cochées, leur total de la semaine, puis leurs jours. */
async function planifier(page: Page, liste: 'Aspersion' | 'Goutte-à-goutte', zones: readonly string[], total: string, jours: readonly string[]) {
  await ouvrirListe(page, liste);
  for (const nom of zones) {
    await page.locator('.choix-zones').getByRole('button', { name: nom, exact: true }).click();
    await saisir(page, `mm de la semaine pour ${nom}`, total);
    const ligne = page.getByRole('region', { name: nom, exact: true });
    for (const jour of jours) await ligne.getByRole('group', { name: /^Jours de / }).getByRole('button', { name: new RegExp(`^${jour}`) }).click();
  }
}

/** « C’est réglé » sur la feuille « Réglez votre Horloge » (l'alarme se règle à la main dans ces parcours). */
async function horlogeReglee(page: Page, titre: string) {
  const feuille = page.getByRole('dialog', { name: titre });
  await feuille.getByRole('button', { name: 'C’est réglé' }).click();
  await expect(feuille).toBeHidden();
}

test('une ligne d’aujourd’hui se démarre de sa carte ; allé au bout, le minuteur la coche seul ; la décocher efface ses mm', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_T1]: '6' });
  await page.getByRole('link', { name: 'Semaine' }).click();
  await planifier(page, 'Aspersion', ['T1'], '12', [MARDI, JEUDI]);
  await ouvrirListe(page, 'Toute la semaine');
  await expect(page.getByRole('heading', { level: 2, name: 'Aujourd’hui, mardi 1er décembre' })).toBeVisible();
  await expect(compte(page)).toHaveText(['0 faite sur 2 cette semaine']);

  const deJour = carte(page, 'Aspersion de jour');
  const t1 = ligneDe(deJour, 'T1');
  await expect(t1).toContainText('Aspersion');
  await expect(t1).toContainText('6 mm · 1 h 00 · fin vers 15 h 05');
  await t1.getByRole('button', { name: 'Démarrer T1' }).click();
  await horlogeReglee(page, 'Réglez votre Horloge sur 1 h 00');
  await expect(t1).toContainText('6 mm · 1 h 00 · en cours, fin vers 15 h 05');
  await expect(t1.getByText('En cours', { exact: true })).toBeVisible();
  await expect.poll(() => arrosagesGardes(page), { message: 'l’arrosage est gardé dans l’appareil' }).toHaveLength(1);
  const [garde] = await arrosagesGardes(page);
  expect(garde?.valeur).toMatchObject({ zone: 'T1', facon: 'aspersion', mm: 6, mmParHeure: 6, arreteLe: null });
  expect(garde?.valeur, 'une ligne d’aujourd’hui ne note pas de jour : c’est celui du départ').not.toHaveProperty('jour');

  // Le minuteur tourne : la case attend sa fin.
  await caseDe(t1, 'T1').click();
  await expect(t1.getByRole('status')).toHaveText('Le minuteur tourne : la ligne se cochera seule à la fin.');
  await expect(caseDe(t1, 'T1')).toHaveAttribute('aria-checked', 'false');

  await page.clock.fastForward('01:00:00');
  const alarme = page.getByRole('alertdialog', { name: 'Arrosage terminé' });
  await alarme.getByRole('button', { name: 'Arrêt' }).click();
  await expect(alarme).toBeHidden();
  await expect(caseDe(t1, 'T1')).toHaveAttribute('aria-checked', 'true');
  await expect(t1).toContainText('prévu 6 mm · arrosé 6 mm (minuteur)');
  await expect(t1.getByRole('status')).toBeHidden();
  await expect(compte(page)).toHaveText(['1 faite sur 2 cette semaine']);

  // Décocher une ligne remplie par le minuteur efface ses mm, après confirmation.
  await caseDe(t1, 'T1').click();
  const decocher = page.getByRole('dialog', { name: 'Décocher T1 ?' });
  await expect(decocher).toContainText('Les mm notés par le minuteur seront effacés.');
  expect(await ciblesTropPetites(page)).toEqual([]);
  await decocher.getByRole('button', { name: 'Annuler' }).click();
  await expect(caseDe(t1, 'T1')).toHaveAttribute('aria-checked', 'true');
  await caseDe(t1, 'T1').click();
  await decocher.getByRole('button', { name: 'Décocher et effacer' }).click();
  await expect(caseDe(t1, 'T1')).toHaveAttribute('aria-checked', 'false');
  await expect(t1.getByRole('button', { name: 'Démarrer T1' })).toBeVisible();
  await expect.poll(() => ligneGardee(page, garde?.id ?? '', 'arrosages')).toMatchObject({ efface: true });
  await expect(compte(page)).toHaveText(['0 faite sur 2 cette semaine']);
  expect(erreurs).toEqual([]);
});

test('arrêtée plus tôt, la ligne est « en partie » : « Démarrer le reste », ou la cocher si cela suffit', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_T1]: '6' });
  await page.getByRole('link', { name: 'Semaine' }).click();
  await planifier(page, 'Aspersion', ['T1'], '6', [MARDI]);
  await ouvrirListe(page, 'Toute la semaine');
  const t1 = ligneDe(carte(page, 'Aspersion de jour'), 'T1');
  await t1.getByRole('button', { name: 'Démarrer T1' }).click();
  await horlogeReglee(page, 'Réglez votre Horloge sur 1 h 00');

  await page.clock.fastForward('30:00');
  await arreterPlusTot(page);
  const arrete = page.getByRole('dialog', { name: 'T1 arrêté plus tôt' });
  await expect(arrete).toContainText('3 mm notés sur 6 mm demandés.');
  await expect(arrete).toContainText('La ligne du planning n’est pas cochée : vous pourrez démarrer le reste, ou la cocher si cela suffit.');
  await arrete.getByRole('button', { name: 'C’est fait' }).click();
  await expect(caseDe(t1, 'T1')).toHaveAttribute('aria-checked', 'mixed');
  await expect(t1).toContainText('en partie : 3 mm sur 6 mm');
  await expect(t1).toContainText('Reste 3 mm (30 min), ou cochez si cela suffit.');
  await expect(compte(page)).toHaveText(['0 faite sur 1 cette semaine']);

  // Le reste : un minuteur de 3 mm, arrêté lui aussi plus tôt.
  await t1.getByRole('button', { name: 'Démarrer le reste : T1' }).click();
  await horlogeReglee(page, 'Réglez votre Horloge sur 30 min');
  await expect(t1).toContainText('3 mm · 30 min · en cours, fin vers 15 h 05');
  await page.clock.fastForward('10:00');
  await arreterPlusTot(page);
  await expect(page.getByRole('dialog', { name: 'T1 arrêté plus tôt' })).toContainText('1 mm notés sur 3 mm demandés.');
  await page.getByRole('button', { name: 'C’est fait' }).click();
  await expect(t1).toContainText('en partie : 4 mm sur 6 mm');
  await expect(t1).toContainText('Reste 2 mm (20 min), ou cochez si cela suffit.');

  // Cocher = arrosé tel que prévu : la case garde les mm du minuteur, et complète jusqu'au prévu.
  await caseDe(t1, 'T1').click();
  await expect(caseDe(t1, 'T1')).toHaveAttribute('aria-checked', 'true');
  await expect(t1).toContainText('prévu 6 mm · arrosé 6 mm (minuteur, puis coché à la main)');
  await expect.poll(() => ligneGardee(page, '2026-12-01.aspersion.T1', 'coches')).toMatchObject({ valeur: { etat: 'fait', mm: 2 }, efface: false });
  await expect(compte(page)).toHaveText(['1 faite sur 1 cette semaine']);
  expect(erreurs).toEqual([]);
});

test('les zones d’hier restent à faire en tête ; démarrée aujourd’hui, une ligne d’hier compte pour son jour', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_T1]: '6', [MM_H_T2]: '6' });
  await page.getByRole('link', { name: 'Semaine' }).click();
  await planifier(page, 'Aspersion', ['T1', 'T2'], '6', [LUNDI]);
  await ouvrirListe(page, 'Toute la semaine');
  await expect(compte(page)).toHaveText(['0 faite sur 2 cette semaine', '2 zones d’hier restent à faire']);
  const hier = carte(page, '2 zones d’hier restent à faire');
  await expect(ligneDe(hier, 'T1')).toContainText('6 mm · 1 h 00 · fin vers 15 h 05');
  await expect(carte(page, 'Aspersion de jour')).toContainText('Aucune aspersion de jour aujourd’hui.');

  // T2 a été arrosée hier, sans minuteur : cochée à la main, elle quitte la tête.
  await caseDe(hier, 'T2').click();
  const hierUne = carte(page, '1 zone d’hier reste à faire');
  await expect(hierUne).toBeVisible();
  await expect(compte(page)).toHaveText(['1 faite sur 2 cette semaine', '1 zone d’hier reste à faire']);
  const lundi = page.getByRole('region', { name: 'Lundi 30 novembre' });
  await expect(caseDe(lundi, 'T2')).toHaveAttribute('aria-checked', 'true');
  if (surTelephone()) await expect(lundi).toContainText('prévu 6 mm · arrosé 6 mm (coché à la main)');
  await expect.poll(() => ligneGardee(page, '2026-11-30.aspersion.T2', 'coches')).toMatchObject({ valeur: { etat: 'fait', mm: 6 }, efface: false });

  // T1 démarrée aujourd'hui : l'arrosage note le jour de sa ligne, et la tête la garde jusqu'à la fin.
  await hierUne.getByRole('button', { name: 'Démarrer T1' }).click();
  await horlogeReglee(page, 'Réglez votre Horloge sur 1 h 00');
  await expect.poll(() => arrosagesGardes(page)).toHaveLength(1);
  const [garde] = await arrosagesGardes(page);
  expect(garde?.valeur).toMatchObject({ zone: 'T1', facon: 'aspersion', mm: 6, jour: '2026-11-30' });
  await expect(ligneDe(hierUne, 'T1')).toContainText('6 mm · 1 h 00 · en cours, fin vers 15 h 05');

  await page.clock.fastForward('01:00:00');
  await page.getByRole('alertdialog', { name: 'Arrosage terminé' }).getByRole('button', { name: 'Arrêt' }).click();
  await expect(hierUne).toBeHidden();
  await expect(compte(page)).toHaveText(['2 faites sur 2 cette semaine']);
  await expect(caseDe(lundi, 'T1')).toHaveAttribute('aria-checked', 'true');
  await expect(carte(page, 'Hors planning aujourd’hui'), 'l’arrosage compte pour lundi, pas « hors planning » aujourd’hui').toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('goutte-à-goutte du jour : cocher ceux qu’on branche ensemble, les démarrer ensemble ; « Fait à la main » pour un autre', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_GOUTTE]: '2' });
  await page.getByRole('link', { name: 'Semaine' }).click();
  await planifier(page, 'Goutte-à-goutte', ['T2', 'T3', 'BF1'], '2', [MARDI]);
  await ouvrirListe(page, 'Toute la semaine');
  const goutte = carte(page, 'Goutte-à-goutte du jour');
  await expect(goutte).toContainText('Cochez ceux que vous branchez ensemble, puis démarrez : un minuteur et une alarme pour chacun.');
  await expect(ligneDe(goutte, 'T2')).toContainText('2 mm · 1 h 00 · fin vers 15 h 05');
  await expect(goutte.getByRole('button', { name: 'Cochez au moins un goutte-à-goutte' })).toBeDisabled();

  await goutte.getByRole('button', { name: 'Tout sélectionner' }).click();
  await expect(goutte.getByRole('button', { name: 'Démarrer les 3 ensemble' })).toBeEnabled();
  await expect(goutte.getByRole('button', { name: 'Tout désélectionner' })).toBeVisible();
  await goutte.getByRole('checkbox', { name: 'Brancher ensemble : BF1' }).click();
  await expect(goutte.getByRole('checkbox', { name: 'Brancher ensemble : BF1' })).toHaveAttribute('aria-checked', 'false');
  await expect(goutte.getByRole('button', { name: 'Démarrer les 2 ensemble' })).toBeEnabled();

  // BF1 a été arrosé autrement : « Fait à la main ».
  await goutte.getByRole('button', { name: 'Fait à la main : BF1' }).click();
  await expect(goutte.getByRole('heading', { level: 4, name: 'Faits aujourd’hui' })).toBeVisible();
  await expect(ligneDe(goutte, 'BF1')).toContainText('prévu 2 mm · arrosé 2 mm (coché à la main)');
  await expect(compte(page)).toHaveText(['1 faite sur 3 cette semaine']);

  await goutte.getByRole('button', { name: 'Démarrer les 2 ensemble' }).click();
  await horlogeReglee(page, 'Réglez votre Horloge : un minuteur par zone');
  await expect.poll(() => arrosagesGardes(page)).toHaveLength(2);
  expect((await arrosagesGardes(page)).map((a) => [a.valeur.zone, a.valeur.facon, a.valeur.mm]).sort()).toEqual([
    ['T2', 'goutte-a-goutte', 2],
    ['T3', 'goutte-a-goutte', 2],
  ]);
  await expect(goutte.getByRole('heading', { level: 4, name: 'En cours' })).toBeVisible();
  await expect(ligneDe(goutte, 'T3')).toContainText('2 mm · 1 h 00 · en cours, fin vers 15 h 05');
  await expect(goutte.getByRole('button', { name: /^Démarrer|^Cochez au moins/ }), 'plus rien à brancher').toHaveCount(0);

  await page.clock.fastForward('01:00:00');
  const alarme = page.getByRole('alertdialog', { name: 'Arrosages terminés' });
  await alarme.getByRole('button', { name: 'Arrêter tout' }).click();
  await expect(alarme).toBeHidden();
  await expect(goutte.getByRole('heading', { level: 4, name: 'En cours' })).toBeHidden();
  await expect(ligneDe(goutte, 'T2')).toContainText('prévu 2 mm · arrosé 2 mm (minuteur)');
  await expect(compte(page)).toHaveText(['3 faites sur 3 cette semaine']);
  expect(erreurs).toEqual([]);
});

test('« Irriguer maintenant » propose la part du jour ; arrosée hors planning, une zone prévue un autre jour peut cocher ce jour-là', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_T1]: '6', [MM_H_T3]: '6' });
  await page.getByRole('link', { name: 'Semaine' }).click();
  await planifier(page, 'Aspersion', ['T1'], '12', [MARDI, JEUDI]);
  await planifier(page, 'Aspersion', ['T3'], '6', [JEUDI]);

  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await page.getByRole('button', { name: 'T1', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'mm pour T1' })).toHaveValue('6');
  await expect(page.getByText('Proposé : la part du jour.')).toBeVisible();
  await expect(page.getByText('T1 est prévue aujourd’hui : la ligne du planning sera remplie.')).toBeVisible();

  await page.getByRole('button', { name: 'T3', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'mm pour T3' })).toHaveValue('6');
  await expect(page.getByText('Proposé : la part d’un jour de cette zone.')).toBeVisible();
  await expect(
    page.getByText('T3 est prévue jeudi 3 décembre. À la fin, l’appli vous proposera de cocher la ligne de jeudi 3 décembre, pour ne pas arroser deux fois.'),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'mm pour T3' }).fill('1');
  await page.getByRole('button', { name: 'Démarrer', exact: true }).click();
  await horlogeReglee(page, 'Réglez votre Horloge sur 10 min');

  await page.clock.fastForward('10:00');
  await page.getByRole('alertdialog', { name: 'Arrosage terminé' }).getByRole('button', { name: 'Arrêt' }).click();
  const autreJour = page.getByRole('dialog', { name: 'T3 était prévue jeudi 3 décembre' });
  await expect(autreJour).toContainText(
    'Vous venez de l’arroser aujourd’hui (1 mm, notés « hors planning »). Cocher la ligne de jeudi 3 décembre, pour ne pas l’arroser deux fois ?',
  );
  expect(await ciblesTropPetites(page)).toEqual([]);
  await autreJour.getByRole('button', { name: 'Cocher la ligne de jeudi 3 décembre' }).click();
  await expect.poll(() => ligneGardee(page, '2026-12-03.aspersion.T3', 'coches')).toMatchObject({ valeur: { etat: 'fait-un-autre-jour', le: '2026-12-01' }, efface: false });

  // Puis la zone suivante du planning du jour, avec sa part prévue.
  const suivante = page.getByRole('dialog', { name: 'Zone suivante du jour' });
  await expect(suivante).toContainText('T1, 6 mm prévus.');
  await expect(suivante.getByRole('button', { name: 'Démarrer T1' })).toBeVisible();
  await suivante.getByRole('button', { name: 'Plus tard' }).click();
  await expect(suivante).toBeHidden();

  await expect(page.getByRole('heading', { level: 1, name: 'Semaine' })).toBeVisible();
  const jeudi = page.getByRole('region', { name: 'Jeudi 3 décembre' });
  await expect(caseDe(jeudi, 'T3')).toHaveAttribute('aria-checked', 'true');
  if (surTelephone()) await expect(jeudi).toContainText('prévu 6 mm · fait mardi 1er décembre, hors planning');
  const horsPlanning = carte(page, 'Hors planning aujourd’hui');
  await expect(ligneDe(horsPlanning, 'T3')).toContainText('Aspersion · hors planning');
  await expect(ligneDe(horsPlanning, 'T3')).toContainText(/arrosé 1 mm \(minuteur\) · fini à 14 h 1\d/);
  await expect(compte(page)).toHaveText(['1 faite sur 3 cette semaine']);
  expect(erreurs).toEqual([]);
});

test('le soir au programmateur se coche à la main ; aujourd’hui et la semaine se lisent et se touchent au doigt', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6', [DOSE_BLOCS]: '12', [MM_H_T1]: '6', [MM_H_GOUTTE]: '2' });
  await page.getByRole('link', { name: 'Semaine' }).click();
  await planifier(page, 'Aspersion', ['B1 nord', 'T1'], '12', [LUNDI, MARDI]);
  await planifier(page, 'Goutte-à-goutte', ['T2'], '2', [MARDI]);
  await ouvrirListe(page, 'Toute la semaine');

  // L'aspersion de nuit : pas de minuteur, pas de « Démarrer » ; cochée à la main, « programmateur ».
  const soir = carte(page, 'Ce soir, au programmateur');
  await expect(soir).toContainText('Pas de minuteur ni d’alarme : réglez le programmateur, puis cochez chaque ligne une fois arrosée.');
  await expect(ligneDe(soir, 'B1 nord')).toContainText('Aspersion de nuit');
  await expect(ligneDe(soir, 'B1 nord')).toContainText('6 mm · 1 h 00');
  await expect(soir.getByRole('button', { name: /^Démarrer/ })).toHaveCount(0);
  await caseDe(soir, 'B1 nord').click();
  await expect(ligneDe(soir, 'B1 nord')).toContainText('prévu 6 mm · arrosé 6 mm (programmateur)');
  // Cochée à la main, elle se décoche sans question.
  await caseDe(soir, 'B1 nord').click();
  await expect(caseDe(soir, 'B1 nord')).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // L'aspersion de nuit de lundi a sa propre question le lendemain matin : seul T1 reste « d'hier ».
  await expect(carte(page, '1 zone d’hier reste à faire')).toBeVisible();
  await expect(compte(page)).toHaveText(['0 faite sur 5 cette semaine', '1 zone d’hier reste à faire']);
  await expect(carte(page, 'Goutte-à-goutte du jour')).toBeVisible();
  if (surTelephone()) {
    await expect(page.getByRole('heading', { level: 2, name: 'Les jours suivants' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Jours passés' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Mardi 1er décembre' }), 'aujourd’hui est dans ses cartes').toHaveCount(0);
  } else {
    // Sur l'ordinateur, les sept jours en colonnes, une tuile par ligne, qui se coche d'une touche.
    await expect(page.getByRole('heading', { level: 2, name: 'Les sept jours' })).toBeVisible();
    await expect(page.locator('.sept-jours').getByRole('region')).toHaveCount(7);
    const lundi = page.getByRole('region', { name: 'Lundi 30 novembre' });
    await expect(lundi).toContainText('2 zones');
    await caseDe(lundi, 'T1').click();
    await expect(caseDe(lundi, 'T1')).toHaveAttribute('aria-checked', 'true');
    await expect(carte(page, '1 zone d’hier reste à faire')).toHaveCount(0);
    await caseDe(lundi, 'T1').click();
    await expect(carte(page, '1 zone d’hier reste à faire')).toBeVisible();
  }
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBe(0);

  // Une autre semaine : ses sept jours, sans cartes du jour.
  await page.getByRole('button', { name: 'Semaine suivante' }).click();
  await expect(page.getByRole('heading', { level: 2, name: /^Aujourd’hui/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Semaine vide' })).toBeVisible();
  expect(erreurs).toEqual([]);
});
