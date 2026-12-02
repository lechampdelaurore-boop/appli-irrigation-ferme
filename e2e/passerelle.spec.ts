import {
  ALARME,
  arrosagesGardes,
  arreterPlusTot,
  deuxAppareils,
  heureDeLaFerme,
  lancer,
  liensVersLaPasserelle,
  lireIntent,
  MINUTE,
  minuteurs,
  MM_H_BLOCS,
  MM_H_GOUTTE,
  regler,
} from './arrosages.ts';
import { ciblesTropPetites, debordement, expect, fermeDEssai, ligneGardee, ouvrir, surTelephone, test, textesTropPetits } from './outils.ts';

/**
 * L'alarme par la passerelle Android (cahier des charges, § 4.2, étage D ;
 * D-023) : au départ, l'appli confie les minuteurs à la passerelle par un
 * lien « intent: » ; à l'arrêt plus tôt, elle la prévient ; si la passerelle
 * manque, Chrome rouvre l'appli à son adresse de secours, et l'appli dit de
 * régler l'Horloge. Le projet « telephone » a le navigateur de Chrome pour
 * Android ; aucune passerelle n'y est installée : le lien est relevé tel que
 * la page le donne à Chrome, et la page de secours est ouverte comme Chrome
 * l'ouvrirait. Ce que la passerelle fait du lien est essayé par sa propre CI
 * (passerelle-android/), et la vraie alarme sur le téléphone du porteur.
 */

const RELEASES = 'https://github.com/lechampdelaurore-boop/appli-irrigation-ferme/releases';
const SEULEMENT_ANDROID = 'la passerelle ne s’appelle que depuis Chrome pour Android (projet « telephone »)';

test('au départ, l’appli confie le minuteur à la passerelle, puis la prévient de l’arrêt plus tôt', async ({ page }) => {
  test.skip(!surTelephone(), SEULEMENT_ANDROID);
  await page.clock.install({ time: Date.now() });
  const liens = await liensVersLaPasserelle(page);
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' }, ALARME.horloge);
  await lancer(page, 'B1 nord', '10');

  // Retour à l'écran précédent, sans feuille : la passerelle règle l'Horloge.
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  await expect.poll(() => liens.length).toBe(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const [garde] = await arrosagesGardes(page);
  expect(garde?.valeur).toMatchObject({ zone: 'B1n', mm: 10, arreteLe: null, alarme: 'horloge' });
  const fin = (garde?.valeur.debut ?? 0) + 100 * MINUTE;
  const depart = lireIntent(liens[0] ?? '');
  expect(depart.action).toBe('minuteur');
  expect([...depart.parametres]).toEqual([
    ['v', '1'],
    ['id', garde?.id],
    ['fin', String(fin)],
    ['nom', 'B1 nord'],
    ['sonnerie', 'horloge'],
  ]);
  expect(depart.schema).toBe('irrigation-ferme');
  expect(depart.paquet).toBe('io.github.lechampdelaurore_boop.passerelle');
  expect(depart.secours).toBe(new URL(`/?passerelle=absente&id=${garde?.id}`, page.url()).href);
  expect(depart.fini).toBe(true);
  await expect(minuteurs(page)).toContainText('1 minuteur en cours · l’Horloge du téléphone sonnera à la fin');

  // « Arrêter plus tôt » : la passerelle ouvre l'Horloge, pour qu'on y arrête aussi le minuteur.
  await page.clock.fastForward('34:00');
  await arreterPlusTot(page);
  const feuille = page.getByRole('dialog', { name: 'B1 nord arrêté plus tôt' });
  await expect(feuille).toContainText('3,4 mm notés sur 10 mm demandés.');
  await expect(feuille).toContainText(`La passerelle ouvre l’Horloge : arrêtez-y aussi le minuteur. Sinon elle sonnera à ${heureDeLaFerme(fin)}, l’heure prévue au départ.`);
  await expect.poll(() => liens.length).toBe(2);
  const arret = lireIntent(liens[1] ?? '');
  expect(arret.action).toBe('arreter');
  expect([...arret.parametres]).toEqual([
    ['v', '1'],
    ['id', garde?.id],
  ]);
  expect(arret.secours).toBe(new URL('/?passerelle=absente', page.url()).href);
  await feuille.getByRole('button', { name: 'C’est fait' }).click();
  await expect(minuteurs(page)).toBeHidden();
  expect(erreurs).toEqual([]);
});

test('la passerelle elle-même : un lien pour plusieurs goutte-à-goutte, et l’arrêt plus tôt annule son alarme', async ({ page }) => {
  test.skip(!surTelephone(), SEULEMENT_ANDROID);
  await page.clock.install({ time: Date.now() });
  const liens = await liensVersLaPasserelle(page);
  const erreurs = await regler(page, { [MM_H_GOUTTE]: '2' }, ALARME.passerelle);
  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await page.getByRole('button', { name: 'Goutte-à-goutte' }).click();
  for (const zone of ['T1', 'T2']) await page.getByRole('button', { name: zone, exact: true }).click();
  await page.getByRole('textbox', { name: 'La même dose pour toutes les zones cochées (facultatif), en mm' }).fill('4');
  await page.getByRole('button', { name: 'Démarrer 2 minuteurs ensemble' }).click();

  await expect.poll(() => liens.length).toBe(1);
  const gardes = await arrosagesGardes(page);
  expect(gardes.map((g) => [g.valeur.zone, g.valeur.alarme]).sort()).toEqual([
    ['T1', 'passerelle'],
    ['T2', 'passerelle'],
  ]);
  const depart = lireIntent(liens[0] ?? '');
  expect(depart.parametres.getAll('id').sort()).toEqual(gardes.map((g) => g.id).sort());
  expect(depart.parametres.getAll('nom').sort()).toEqual(['T1', 'T2']);
  expect(depart.parametres.getAll('fin')).toEqual(gardes.map((g) => String(g.valeur.debut + 120 * MINUTE)));
  expect(depart.parametres.get('sonnerie')).toBe('passerelle');
  await expect(minuteurs(page)).toContainText('2 minuteurs en cours · la passerelle sonnera à chaque fin');

  await minuteurs(page).getByRole('button', { name: 'Arrêter un minuteur…' }).click();
  await arreterPlusTot(page);
  const feuille = page.getByRole('dialog', { name: /arrêté plus tôt$/ });
  await expect(feuille).toContainText('L’appli a demandé à la passerelle d’annuler l’alarme de');
  await expect(feuille.locator('.bandeau')).toHaveCount(0);
  await expect.poll(() => liens.length).toBe(2);
  expect(lireIntent(liens[1] ?? '').action).toBe('arreter');
  expect(erreurs).toEqual([]);
});

test('passerelle absente : Chrome rouvre l’appli, qui dit de régler l’Horloge, et sonne elle-même à la fin', async ({ page }) => {
  test.skip(!surTelephone(), SEULEMENT_ANDROID);
  await page.clock.install({ time: Date.now() });
  const liens = await liensVersLaPasserelle(page);
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' }, ALARME.horloge);
  await lancer(page, 'B2 sud', '1');
  await expect.poll(() => liens.length).toBe(1);

  // Chrome n'a pas trouvé la passerelle : il ouvre l'adresse de secours.
  await page.goto(lireIntent(liens[0] ?? '').secours);
  const feuille = page.getByRole('dialog', { name: 'Réglez votre Horloge sur 10 min' });
  await expect(feuille).toContainText('La passerelle n’est pas installée sur ce téléphone : réglez vous-même un minuteur dans l’Horloge du téléphone.');
  await expect(feuille.getByRole('link', { name: 'Télécharger la passerelle' })).toHaveAttribute('href', RELEASES);
  // Le focus sur l'action principale, pas sur le lien qui la précède.
  await expect(feuille.getByRole('button', { name: 'C’est réglé' })).toBeFocused();
  await expect(page).toHaveURL(new URL('/', page.url()).href);
  await expect.poll(async () => (await arrosagesGardes(page))[0]?.valeur.alarme).toBe('sans-passerelle');
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  await feuille.getByRole('button', { name: 'C’est réglé' }).click();
  await expect(minuteurs(page)).toContainText('1 minuteur en cours · réglez vous-même l’Horloge du téléphone');

  // Désormais « sans passerelle » : l'appli ouverte sonne à la fin, jusqu'à « Arrêt ».
  await page.clock.fastForward('10:00');
  const alarme = page.getByRole('alertdialog', { name: 'Arrosage terminé' });
  await expect(alarme).toBeVisible();
  await alarme.getByRole('button', { name: 'Arrêt' }).click();
  await expect(alarme).toBeHidden();
  await page.getByRole('button', { name: 'Plus tard' }).click();

  // La page rechargée ne redit rien.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('passerelle absente à l’arrêt plus tôt : l’appli dit d’arrêter l’Horloge soi-même', async ({ page }) => {
  test.skip(!surTelephone(), SEULEMENT_ANDROID);
  const liens = await liensVersLaPasserelle(page);
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' }, ALARME.horloge);
  await lancer(page, 'B3 nord', '10');
  await expect.poll(() => liens.length).toBe(1);
  await arreterPlusTot(page);
  await expect.poll(() => liens.length).toBe(2);

  await page.goto(lireIntent(liens[1] ?? '').secours);
  const feuille = page.getByRole('dialog', { name: 'La passerelle n’est pas installée' });
  await expect(feuille).toContainText('L’appli n’a pas pu joindre la passerelle : elle n’est pas installée sur ce téléphone.');
  await expect(feuille).toContainText('Si un minuteur de l’Horloge tourne encore pour un arrosage arrêté, arrêtez-le vous-même.');
  await expect(feuille.getByRole('link', { name: 'Télécharger la passerelle' })).toHaveAttribute('href', RELEASES);
  await expect(feuille.getByRole('button', { name: 'Compris' })).toBeFocused();
  await expect(page).toHaveURL(new URL('/', page.url()).href);
  await feuille.getByRole('button', { name: 'Compris' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('réglages : ce qui sonne à la fin, et l’essai de la passerelle dans une minute', async ({ page }) => {
  test.skip(!surTelephone(), SEULEMENT_ANDROID);
  const liens = await liensVersLaPasserelle(page);
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const carte = page.getByRole('region', { name: 'Alarme de fin d’arrosage' });
  await expect(carte.getByRole('radio', { name: ALARME.horloge })).toBeChecked();
  await expect(carte).toContainText('C’est l’Horloge qui sonne, écran verrouillé, appli fermée, sans réseau, jusqu’à votre appui sur Arrêt.');
  await expect(carte.getByRole('link', { name: 'Télécharger la passerelle' })).toHaveAttribute('href', RELEASES);
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);

  const avant = Date.now();
  await carte.getByRole('button', { name: 'Essayer l’alarme dans 1 minute' }).click();
  await expect(carte.getByRole('status')).toContainText(/^Essai envoyé à la passerelle : ça doit sonner vers \d{1,2} h \d{2}, jusqu’à votre appui sur Arrêt\.$/);
  await expect.poll(() => liens.length).toBe(1);
  const essai = lireIntent(liens[0] ?? '');
  expect(essai.action).toBe('minuteur');
  expect(essai.parametres.get('id')).toMatch(/^essai-[0-9a-f-]{36}$/);
  expect(essai.parametres.get('nom')).toBe('Essai de l’appli');
  expect(essai.parametres.get('sonnerie')).toBe('horloge');
  const fin = Number(essai.parametres.get('fin'));
  expect(fin - avant).toBeGreaterThanOrEqual(MINUTE);
  expect(fin - Date.now()).toBeLessThanOrEqual(MINUTE);
  expect(essai.secours).toBe(new URL('/reglages?passerelle=absente', page.url()).href);
  expect(await arrosagesGardes(page), 'un essai n’est pas un arrosage').toEqual([]);

  // La passerelle elle-même : l'essai le dit à la passerelle.
  await carte.getByRole('radio', { name: ALARME.passerelle }).check();
  await expect(carte).toContainText('sonne elle-même, écran verrouillé');
  await carte.getByRole('button', { name: 'Essayer l’alarme dans 1 minute' }).click();
  await expect.poll(() => liens.length).toBe(2);
  expect(lireIntent(liens[1] ?? '').parametres.get('sonnerie')).toBe('passerelle');

  // Sans passerelle : rien à essayer, la durée se règle à la main.
  await carte.getByRole('radio', { name: ALARME.aLaMain }).check();
  await expect(carte).toContainText('l’appli vous écrit en très gros la durée à régler vous-même dans l’Horloge');
  await expect(carte.getByRole('button', { name: 'Essayer l’alarme dans 1 minute' })).toHaveCount(0);
  await expect.poll(async () => (await ligneGardee(page, 'alarme.sonnerie'))?.valeur).toBe('sans-passerelle');
  await page.reload();
  await expect(page.getByRole('radio', { name: ALARME.aLaMain })).toBeChecked();
  expect(erreurs).toEqual([]);
});

test('depuis l’ordinateur, la passerelle ne s’appelle pas : l’Horloge se règle à la main', async ({ page }) => {
  test.skip(surTelephone(), 'l’ordinateur n’a pas Chrome pour Android');
  const liens = await liensVersLaPasserelle(page);
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  const carte = page.getByRole('region', { name: 'Alarme de fin d’arrosage' });
  await expect(carte.getByRole('radio', { name: ALARME.horloge })).toBeChecked();
  await expect(carte).toContainText('Sur cet appareil, l’appli ne peut pas appeler la passerelle');
  await expect(carte.getByRole('button', { name: 'Essayer l’alarme dans 1 minute' })).toHaveCount(0);
  await page.getByRole('textbox', { name: MM_H_BLOCS }).fill('6');
  await page.getByRole('textbox', { name: MM_H_BLOCS }).press('Tab');
  await page.getByRole('button', { name: 'Retour' }).click();

  await lancer(page, 'B4 nord', '10');
  const feuille = page.getByRole('dialog', { name: 'Réglez votre Horloge sur 1 h 40' });
  await expect(feuille).toContainText('Depuis l’ordinateur, l’appli ne peut pas appeler la passerelle du téléphone : réglez vous-même un minuteur dans l’Horloge du téléphone.');
  await expect.poll(async () => (await arrosagesGardes(page))[0]?.valeur.alarme).toBe('sans-passerelle');
  expect(liens).toEqual([]);
  expect(erreurs).toEqual([]);
});

test('démarré par la passerelle sur le téléphone, arrêté sur l’ordinateur : l’ordinateur dit d’arrêter l’Horloge', async ({ browser }, info) => {
  test.skip(surTelephone(), 'les deux appareils sont simulés dans le même parcours');
  const { ordinateur, telephone } = await deuxAppareils(browser, fermeDEssai(info), { android: true });
  const surLeTelephone = await telephone.newPage();
  const liens = await liensVersLaPasserelle(surLeTelephone);
  await regler(surLeTelephone, { [MM_H_BLOCS]: '6' }, ALARME.horloge);
  await lancer(surLeTelephone, 'B6 sud', '10');
  await expect.poll(() => liens.length).toBe(1);
  await surLeTelephone.getByRole('banner').getByRole('button', { name: 'Réglages' }).click();
  await expect(surLeTelephone.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();

  const surLOrdinateur = await ordinateur.newPage();
  const liensDeLOrdinateur = await liensVersLaPasserelle(surLOrdinateur);
  const { erreurs } = await ouvrir(surLOrdinateur);
  await expect(minuteurs(surLOrdinateur)).toContainText('1 minuteur en cours · l’Horloge du téléphone sonnera à la fin');
  await arreterPlusTot(surLOrdinateur);
  const feuille = surLOrdinateur.getByRole('dialog', { name: 'B6 sud arrêté plus tôt' });
  await expect(feuille).toContainText('Arrêtez aussi le minuteur de l’Horloge du téléphone.');
  expect(liensDeLOrdinateur).toEqual([]);
  expect(erreurs).toEqual([]);
  await ordinateur.close();
  await telephone.close();
});
