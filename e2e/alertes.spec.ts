import type { APIRequestContext, Browser, Page, TestInfo } from '@playwright/test';
import { EXEMPLEVILLE, MAINTENANT, PREVISIONS, simulerOpenMeteo } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, fermeDEssai, ligneGardee, ouvrir, test, textesTropPetits } from './outils.ts';
import { surLeServeur, type Donnee } from './tableur.ts';

/**
 * Les alertes météo (cahier des charges, § 4.7 ; maquette version 17 ;
 * D-031), sur la prévision simulée du mardi 1er décembre 2026
 * (e2e/open-meteo.ts) : minimales −1,4 °C aujourd'hui, −0,6 mercredi 2,
 * +2 jeudi 3, +6,1 vendredi 4, +5,5 samedi 5, +3 dimanche 6, +1,2 lundi 7,
 * +0,8 mardi 8 ; rafales de 52,6 km/h vendredi 4 et 48 samedi 5. La
 * commune, notée sur l'ordinateur, est déjà sur le serveur. Aucun orage,
 * sauf dans le parcours de l'orage (D-042).
 */

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MAINTENANT);
});

const COMMUNE: Donnee = { collection: 'reglages', id: 'meteo.commune', valeur: EXEMPLEVILLE };

const rouge = (page: Page) => page.getByRole('region', { name: 'Alerte météo' });
const jaune = (page: Page) => page.getByRole('region', { name: 'À surveiller' });
const carteDuJour = (page: Page) => page.getByRole('region', { name: 'Aujourd’hui, mardi 1er décembre' });
const lignes = (bandeau: ReturnType<Page['getByRole']>) => bandeau.locator('.texte-d-alerte');

const PURGE_DU_JOUR = 'Minimale annoncée : −1,4 °C aujourd’hui. Pensez à purger le circuit d’eau. Régler';
const AUCUNE_CULTURE = 'Gel des cultures : aucune culture cochée, donc aucune alerte.';

/** La page Météo, la prévision lue. */
async function ouvrirLaMeteo(page: Page, request: APIRequestContext, info: TestInfo, donnees: readonly Donnee[] = [], previsions: unknown = PREVISIONS) {
  await surLeServeur(request, info, [COMMUNE, ...donnees]);
  await simulerOpenMeteo(page, previsions);
  const ouverte = await ouvrir(page);
  await expect(carteDuJour(page)).toBeVisible();
  return ouverte;
}

/** La ligne de la purge telle que le serveur la garde : l'appli l'y envoie deux secondes après l'avoir notée. */
async function purgeSurLeServeur(request: APIRequestContext, info: TestInfo): Promise<unknown> {
  const recu = await request.get('/api/synchro/recevoir', { headers: { 'X-Essai-Ferme': fermeDEssai(info) } });
  const { lignes: recues } = (await recu.json()) as { lignes: { collection: string; id: string; valeur: unknown }[] };
  return recues.filter((ligne) => ligne.collection === 'purge' && ligne.id === 'circuit').at(-1)?.valeur;
}

/** L'autre appareil, à la même heure, sur la même ferme, la prévision lue. */
async function lAutreAppareil(browser: Browser, ferme: string): Promise<Page> {
  const contexte = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    viewport: { width: 1280, height: 900 },
    extraHTTPHeaders: { 'X-Essai-Ferme': ferme },
  });
  const autre = await contexte.newPage();
  await autre.clock.setFixedTime(MAINTENANT);
  await simulerOpenMeteo(autre);
  await ouvrir(autre);
  await expect(carteDuJour(autre)).toBeVisible();
  return autre;
}

test('au départ, le rappel de purge : sa ligne ouvre son réglage ; « Purgé » l’éteint sur les deux appareils, « Circuit remis en eau » le rallume', async ({
  page,
  request,
  browser,
}, info) => {
  const { erreurs } = await ouvrirLaMeteo(page, request, info);
  // En rouge en haut de la page et dans la carte d'aujourd'hui ; aucune culture cochée : la page le dit.
  await expect(lignes(rouge(page))).toHaveText([PURGE_DU_JOUR]);
  await expect(carteDuJour(page)).toContainText('Alerte aujourd’hui');
  await expect(lignes(carteDuJour(page))).toHaveText([PURGE_DU_JOUR]);
  await expect(jaune(page)).toHaveCount(0);
  await expect(page.getByText(AUCUNE_CULTURE)).toBeVisible();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBe(0);

  // La ligne ouvre la rubrique de la purge, en vue.
  await lignes(rouge(page)).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#alertes-purge');
  const purge = page.getByRole('group', { name: 'Purge du circuit d’eau' });
  await expect(purge).toBeFocused();
  await expect(purge).toBeInViewport();
  await expect(purge.getByRole('switch', { name: 'Purge du circuit d’eau' })).toBeChecked();
  await expect(purge).toContainText('Le bouton « Purgé » du bandeau de la Météo éteint le rappel jusqu’au prochain épisode de froid.');
  await page.getByRole('button', { name: 'Retour' }).click();

  // « Purgé » : le froid de toute la semaine est un seul épisode (jamais 3 jours d'affilée au-dessus de 5 °C).
  await rouge(page).getByRole('button', { name: 'Purgé' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Rappel de purge éteint jusqu’au prochain épisode de froid.' })).toBeVisible();
  await expect(rouge(page)).toHaveCount(0);
  await expect(jaune(page)).toHaveCount(0);
  await expect(carteDuJour(page)).not.toContainText('Alerte aujourd’hui');
  await expect.poll(() => ligneGardee(page, 'circuit', 'purge')).toMatchObject({ valeur: { le: '2026-12-01', jourVise: '2026-12-01' }, efface: false });
  await expect.poll(() => purgeSurLeServeur(request, info)).toEqual({ le: '2026-12-01', jourVise: '2026-12-01' });

  // L'ordinateur ne le rappelle pas non plus.
  const autre = await lAutreAppareil(browser, fermeDEssai(info));
  await expect.poll(() => ligneGardee(autre, 'circuit', 'purge')).toMatchObject({ efface: false });
  await expect(rouge(autre)).toHaveCount(0);
  await autre.context().close();

  // « Circuit remis en eau », dans les réglages : le rappel revient.
  await page.goto('/reglages#alertes-purge');
  await expect(purge).toContainText('Circuit purgé le mardi 1er décembre. Le rappel est éteint jusqu’au prochain épisode de froid, ou jusqu’à la remise en eau.');
  await purge.getByRole('button', { name: 'Circuit remis en eau : rallumer le rappel' }).click();
  await expect(purge.getByRole('status')).toHaveText('Rappel de purge rallumé.');
  await expect.poll(() => ligneGardee(page, 'circuit', 'purge')).toMatchObject({ efface: true });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(lignes(rouge(page))).toHaveText([PURGE_DU_JOUR]);
  expect(erreurs).toEqual([]);
});

test('le gel des cultures : « Cocher mes cultures en place » ouvre la liste ; les cultures cochées préviennent, en rouge à 3 jours, en jaune jusqu’à 7 ; le microclimat déplace les seuils', async ({
  page,
  request,
}, info) => {
  const { erreurs } = await ouvrirLaMeteo(page, request, info);
  await page.getByRole('button', { name: 'Cocher mes cultures en place' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#alertes-gel');
  const gel = page.getByRole('group', { name: 'Gel des cultures' });
  await expect(gel).toBeFocused();
  await expect(gel).toBeInViewport();
  await expect(gel.getByRole('switch', { name: 'Gel des cultures' })).toBeChecked();
  await expect(gel).toContainText('Allumée. Aucune culture cochée : rien ne prévient.');
  const liste = gel.getByRole('button', { name: 'Mes cultures en place (0 sur 51)' });
  await expect(liste).toHaveAttribute('aria-expanded', 'true');
  await expect(gel.getByRole('checkbox')).toHaveCount(51);
  await expect(gel.getByRole('checkbox', { name: 'Ail alerte si ≤ −8 °C' })).not.toBeChecked();
  await expect(gel.getByRole('checkbox', { name: 'Basilic alerte si ≤ +5 °C' })).toBeVisible();
  await expect(gel).toContainText('Sans seuil de gel connu dans le module, donc jamais d’alerte : fraisier, asperge, topinambour, claytonia, cresson de terre, oseille à feuilles étroites.');
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBe(0);

  await gel.getByRole('checkbox', { name: 'Tomate alerte si ≤ +3 °C' }).check();
  await gel.getByRole('checkbox', { name: 'Aubergine alerte si ≤ +3 °C' }).check();
  await expect(gel).toContainText('Allumée. 2 cultures cochées.');
  await expect(gel.getByRole('button', { name: 'Mes cultures en place (2 sur 51)' })).toBeVisible();
  await expect.poll(() => ligneGardee(page, 'alertes.culture.tomate')).toMatchObject({ valeur: true });
  const relue = page.waitForResponse((reponse) => new URL(reponse.url()).pathname === '/api/notifications/envoyees');
  await page.getByRole('button', { name: 'Retour' }).click();

  await expect(lignes(rouge(page))).toHaveText([
    'Gel aujourd’hui : −1,4 °C. Aubergine et tomate à protéger. Régler',
    PURGE_DU_JOUR,
    'Gel demain : −0,6 °C. Aubergine et tomate à protéger. Régler',
    'Risque de gel jeudi 3 : minimale +2 °C. Aubergine et tomate à protéger. Régler',
  ]);
  // Aucun appareil abonné, rien de notifié : pas de pastille « notification envoyée » (D-039).
  expect(await (await relue).json()).toEqual({ envoyees: [] });
  await expect(rouge(page)).not.toContainText('notification envoyée');
  await expect(jaune(page)).toContainText('À surveiller (dans 4 à 7 jours, sans notification)');
  await expect(lignes(jaune(page))).toHaveText([
    'Risque de gel dimanche 6 : minimale +3 °C. Aubergine et tomate à protéger. Régler',
    'Risque de gel lundi 7 : minimale +1,2 °C. Aubergine et tomate à protéger. Régler',
    'Risque de gel mardi 8 : minimale +0,8 °C. Aubergine et tomate à protéger. Régler',
  ]);
  await expect(lignes(carteDuJour(page))).toHaveText(['Gel aujourd’hui : −1,4 °C. Aubergine et tomate à protéger. Régler', PURGE_DU_JOUR]);
  await expect(page.getByText(AUCUNE_CULTURE)).toHaveCount(0);

  // Microclimat −1 °C : les seuils baissent d'un degré, la liste le montre.
  await lignes(jaune(page)).first().click();
  expect(new URL(page.url()).hash).toBe('#alertes-gel');
  const curseur = gel.getByRole('slider', { name: 'Microclimat de votre parcelle' });
  await expect(curseur).toHaveAttribute('aria-valuetext', '0\u00a0°C');
  await curseur.fill('-1');
  await expect(curseur).toHaveAttribute('aria-valuetext', '−1\u00a0°C');
  await expect(gel).toContainText('Microclimat de votre parcelle : −1 °C ajouté aux seuils');
  await expect(gel.getByRole('checkbox', { name: 'Tomate alerte si ≤ +2 °C' })).toBeChecked();
  await expect.poll(() => ligneGardee(page, 'alertes.microclimat')).toMatchObject({ valeur: -1 });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(lignes(jaune(page))).toHaveText([
    'Risque de gel lundi 7 : minimale +1,2 °C. Aubergine et tomate à protéger. Régler',
    'Risque de gel mardi 8 : minimale +0,8 °C. Aubergine et tomate à protéger. Régler',
  ]);

  // L'interrupteur éteint l'alerte de gel des cultures, cultures cochées gardées.
  await page.goto('/reglages#alertes-gel');
  await gel.getByRole('switch', { name: 'Gel des cultures' }).uncheck();
  await expect(gel).toContainText('Éteinte. Aucune alerte de gel des cultures.');
  await expect.poll(() => ligneGardee(page, 'alertes.gel-cultures')).toMatchObject({ valeur: false });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(lignes(rouge(page))).toHaveText([PURGE_DU_JOUR]);
  await expect(jaune(page)).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('les rafales : éteintes tant qu’un seuil n’est pas confirmé ; confirmées, elles préviennent ; « Éteindre » les éteint', async ({ page, request }, info) => {
  const { erreurs } = await ouvrirLaMeteo(page, request, info);
  await page.goto('/reglages#alertes-rafales');
  const rafales = page.getByRole('group', { name: 'Rafales de vent' });
  await expect(rafales).toBeInViewport();
  const champ = rafales.getByRole('textbox', { name: 'Rafales de vent : alerte si la rafale prévue atteint (km/h)' });
  await expect(champ).toHaveValue('60');
  await expect(rafales).toContainText('Éteinte tant que vous n’avez pas confirmé un seuil. 60 km/h est un exemple, pas une recommandation.');
  expect(await ligneGardee(page, 'alertes.rafales-seuil')).toBeNull();

  await champ.fill('0');
  await rafales.getByRole('button', { name: 'Confirmer ce seuil' }).click();
  await expect(rafales.getByRole('alert')).toHaveText('Écrivez un nombre plus grand que 0, jusqu’à 200 km/h, par exemple 60.');
  await champ.fill('50');
  await rafales.getByRole('button', { name: 'Confirmer ce seuil' }).click();
  await expect(rafales.getByRole('status')).toHaveText('Alerte de rafales allumée à 50 km/h.');
  await expect(rafales).toContainText('Allumée. Pour changer le chiffre, éteignez puis confirmez un nouveau seuil.');
  await expect.poll(() => ligneGardee(page, 'alertes.rafales-seuil')).toMatchObject({ valeur: 50 });
  await page.getByRole('button', { name: 'Retour' }).click();

  // 52,6 km/h vendredi 4 : dans les 3 jours ; 48 samedi 5 : sous le seuil.
  const ligne = rouge(page).getByRole('button', { name: 'Rafales vendredi 4 : 53 km/h (votre seuil : 50 km/h). Régler' });
  await expect(ligne).toBeVisible();
  await expect(jaune(page)).toHaveCount(0);
  await ligne.click();
  expect(new URL(page.url()).hash).toBe('#alertes-rafales');
  await expect(rafales).toBeFocused();
  await expect(rafales).toBeInViewport();
  await rafales.getByRole('button', { name: 'Éteindre' }).click();
  await expect(rafales.getByRole('status')).toHaveText('Alerte de rafales éteinte.');
  await expect(champ).toHaveValue('50');
  await expect.poll(() => ligneGardee(page, 'alertes.rafales-seuil')).toMatchObject({ valeur: null });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(lignes(rouge(page))).toHaveText([PURGE_DU_JOUR]);
  expect(erreurs).toEqual([]);
});

test('le seuil de la purge se règle, sous 0 compris ; l’interrupteur éteint le rappel', async ({ page, request }, info) => {
  const { erreurs } = await ouvrirLaMeteo(page, request, info);
  await page.goto('/reglages#alertes-purge');
  const purge = page.getByRole('group', { name: 'Purge du circuit d’eau' });
  const seuil = purge.getByRole('textbox', { name: 'Rappel si la minimale prévue est ≤ (°C)' });
  await expect(seuil).toHaveValue('5');
  await expect(purge).toContainText('5 °C par défaut, par précaution.');

  await seuil.fill('12');
  await seuil.press('Tab');
  await expect(purge.getByRole('alert')).toHaveText('Écrivez un nombre de −10 à 10 °C, par exemple 4,5.');
  // −1 °C : la minimale d'aujourd'hui (−1,4 °C) y est encore.
  await seuil.fill('-1');
  await seuil.press('Tab');
  await expect(purge.getByRole('alert')).toHaveCount(0);
  await expect.poll(() => ligneGardee(page, 'alertes.purge-seuil')).toMatchObject({ valeur: -1 });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(lignes(rouge(page))).toHaveText([PURGE_DU_JOUR]);

  // −2 °C : aucune minimale de la semaine ne l'atteint.
  await page.goto('/reglages#alertes-purge');
  await seuil.fill('-2');
  await seuil.press('Tab');
  await expect.poll(() => ligneGardee(page, 'alertes.purge-seuil')).toMatchObject({ valeur: -2 });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(carteDuJour(page)).toBeVisible();
  await expect(rouge(page)).toHaveCount(0);

  // Éteint : plus de rappel, même revenu à 5 °C.
  await page.goto('/reglages#alertes-purge');
  await seuil.fill('5');
  await seuil.press('Tab');
  await purge.getByRole('switch', { name: 'Purge du circuit d’eau' }).uncheck();
  await expect(purge).toContainText('Éteint. Aucun rappel de purge, même par grand froid.');
  await expect.poll(() => ligneGardee(page, 'alertes.purge')).toMatchObject({ valeur: false });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(carteDuJour(page)).toBeVisible();
  await expect(rouge(page)).toHaveCount(0);
  await expect(carteDuJour(page)).not.toContainText('Alerte aujourd’hui');
  expect(erreurs).toEqual([]);
});

/** La prévision simulée, avec un orage aujourd'hui et un orage avec grêle dimanche 6 (D-042). */
function previsionsAvecOrages() {
  const previsions = structuredClone(PREVISIONS);
  const { time, weather_code: codes } = previsions.daily;
  codes[time.indexOf('2026-12-01')] = 95;
  codes[time.indexOf('2026-12-06')] = 99;
  return previsions;
}

const ORAGE_DU_JOUR = 'Orage annoncé aujourd’hui. Débranchez la pompe d’irrigation et coupez le disjoncteur de la pompe du forage au tableau électrique. Régler';

test('l’orage : en tête de son jour, il dit quoi faire et ouvre son réglage ; allumé au départ, l’interrupteur l’éteint', async ({ page, request }, info) => {
  const { erreurs } = await ouvrirLaMeteo(page, request, info, [], previsionsAvecOrages());
  await expect(lignes(rouge(page))).toHaveText([ORAGE_DU_JOUR, PURGE_DU_JOUR]);
  await expect(lignes(carteDuJour(page))).toHaveText([ORAGE_DU_JOUR, PURGE_DU_JOUR]);
  await expect(lignes(jaune(page))).toHaveText([
    'Orage avec grêle annoncé dimanche 6. Débranchez la pompe d’irrigation et coupez le disjoncteur de la pompe du forage au tableau électrique. Régler',
  ]);
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBe(0);

  // La ligne ouvre la rubrique de l'orage, en vue ; allumée au départ, sans rien noter.
  await lignes(rouge(page)).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#alertes-orage');
  const orage = page.getByRole('group', { name: 'Orage' });
  await expect(orage).toBeFocused();
  await expect(orage).toBeInViewport();
  const interrupteur = orage.getByRole('switch', { name: 'Orage' });
  await expect(interrupteur).toBeChecked();
  await expect(orage).toContainText('Allumée. Quand la prévision annonce un orage : débrancher la pompe d’irrigation et couper le disjoncteur de la pompe du forage.');
  expect(await ligneGardee(page, 'alertes.orage')).toBeNull();
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);

  // Éteinte : plus d'orage dans les bandeaux, le reste ne change pas.
  await interrupteur.uncheck();
  await expect(orage).toContainText('Éteinte. Aucune alerte d’orage.');
  await expect.poll(() => ligneGardee(page, 'alertes.orage')).toMatchObject({ valeur: false });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(lignes(rouge(page))).toHaveText([PURGE_DU_JOUR]);
  await expect(lignes(carteDuJour(page))).toHaveText([PURGE_DU_JOUR]);
  await expect(jaune(page)).toHaveCount(0);
  expect(erreurs).toEqual([]);
});
