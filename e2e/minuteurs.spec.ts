import type { Browser, Page } from '@playwright/test';
import { ciblesTropPetites, debordement, expect, fermeDEssai, ouvrir, saisir, surTelephone, test, textesTropPetits } from './outils.ts';

/**
 * Les minuteurs (cahier des charges, § 4.2 et § 4.2 ter ; D-022) : « Irriguer
 * maintenant », un ou plusieurs minuteurs, « Réglez votre Horloge » tant que
 * la passerelle n'est pas reliée, « Arrêter plus tôt » par un appui long, la
 * fin qui sonne dans l'appli ouverte jusqu'à « Arrêt », la zone suivante, et
 * les mêmes minuteurs sur les deux appareils. L'horloge de la page est
 * simulée là où le temps compte : partie de l'heure réelle (le serveur refuse
 * une saisie datée de l'avenir), elle avance d'elle-même, et le parcours
 * la fait sauter en avant.
 */

const MM_H_BLOCS = 'mm/h : Aspersion des blocs B et BF';
const DOSE_BLOCS = 'Dose habituelle, en mm par semaine : Aspersion des blocs B et BF';
const MM_H_GOUTTE = 'mm/h : Goutte-à-goutte';
const MINUTE = 60_000;

type ArrosageGarde = { id: string; valeur: { zone: string; facon: string; mm: number; mmParHeure: number; debut: number; arreteLe: number | null; alarme: string } };

/** Les arrosages gardés dans la base de l'appareil (IndexedDB), dans l'ordre de leur identifiant. */
function arrosagesGardes(page: Page): Promise<ArrosageGarde[]> {
  return page.evaluate(
    () =>
      new Promise<ArrosageGarde[]>((ok, echec) => {
        const ouverture = indexedDB.open('irrigation-ferme');
        ouverture.onerror = () => echec(ouverture.error);
        ouverture.onsuccess = () => {
          const base = ouverture.result;
          const lecture = base.transaction('lignes').objectStore('lignes').getAll();
          lecture.onerror = () => echec(lecture.error);
          lecture.onsuccess = () => {
            base.close();
            ok((lecture.result as (ArrosageGarde & { collection: string })[]).filter((l) => l.collection === 'arrosages'));
          };
        };
      }),
  );
}

/** « 15 h 42 » : une heure à la ferme, écrite comme l'appli l'écrit. */
function heureDeLaFerme(ms: number): string {
  const parties = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' }).formatToParts(new Date(ms));
  const partie = (type: string) => parties.find((p) => p.type === type)?.value ?? '';
  return `${Number(partie('hour'))} h ${partie('minute')}`;
}

/** Note des réglages depuis l'écran des réglages, puis revient à l'accueil. */
async function regler(page: Page, reglages: Readonly<Record<string, string>>) {
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  for (const [nom, valeur] of Object.entries(reglages)) await saisir(page, nom, valeur);
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  return erreurs;
}

/** « Irriguer maintenant », une zone à l'aspersion, ses mm, « Démarrer », puis « C’est réglé ». */
async function demarrer(page: Page, zone: string, mm: string, duree: string) {
  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await page.getByRole('button', { name: zone, exact: true }).click();
  await page.getByRole('textbox', { name: `mm pour ${zone}` }).fill(mm);
  await page.getByRole('button', { name: 'Démarrer', exact: true }).click();
  const feuille = page.getByRole('dialog', { name: `Réglez votre Horloge sur ${duree}` });
  await feuille.getByRole('button', { name: 'C’est réglé' }).click();
  await expect(feuille).toBeHidden();
}

const minuteurs = (page: Page) => page.getByRole('region', { name: 'Minuteurs en cours' });

test('« Irriguer maintenant » : aucune zone choisie à l’ouverture, lisible, et « Retour » revient', async ({ page }) => {
  const { erreurs } = await ouvrir(page, '/compteurs', 'Compteurs');
  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await expect(page).toHaveURL(/\/irriguer$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Irriguer maintenant' })).toBeVisible();
  if (surTelephone()) await expect(page.locator('nav.bas')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Aspersion' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.zone-a-choisir[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('.zone-a-choisir')).toHaveCount(31);
  await expect(page.locator('.resume-depart')).toContainText('Choisissez une zone');
  await expect(page.getByRole('button', { name: 'Démarrer', exact: true })).toBeDisabled();

  // Sans mm/h, la durée ne se calcule pas : l'écran le dit, et rien ne démarre.
  await page.getByRole('button', { name: 'B3 sud', exact: true }).click();
  await expect(page.getByText('Le mm/h n’est pas encore noté pour « Aspersion des blocs B et BF » : sans lui, la durée ne se calcule pas. Notez-le dans les réglages.')).toBeVisible();
  await expect(page.getByText('Aucune dose habituelle notée dans les réglages.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Démarrer', exact: true })).toBeDisabled();

  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compteurs' })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('aspersion : dose proposée, durée, « Réglez votre Horloge », minuteur en vue et arrosage gardé', async ({ page }) => {
  await page.clock.install({ time: Date.now() });
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6', [DOSE_BLOCS]: '10' });
  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await page.getByRole('button', { name: 'B1 nord', exact: true }).click();
  const mm = page.getByRole('textbox', { name: 'mm pour B1 nord' });
  await expect(mm).toHaveValue('10');
  await expect(page.getByText('Proposé : dose habituelle de la semaine, à corriger si besoin.')).toBeVisible();
  await expect(page.locator('.resume-depart')).toContainText('1 h 40');
  await expect(page.locator('.resume-depart')).toContainText(/B1 nord · 10 mm ÷ 6 mm\/h · fin vers \d{1,2} h \d{2}/);

  // Rien n'est arrondi en douce : une saisie refusée dit quoi écrire.
  await mm.fill('6,55');
  await expect(page.getByText('Écrivez les mm avec une décimale au plus, par exemple 6,5.')).toBeVisible();
  await expect(mm).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('button', { name: 'Démarrer', exact: true })).toBeDisabled();
  await mm.fill('10');
  await page.getByRole('button', { name: 'Démarrer', exact: true }).click();

  // La passerelle n'est pas reliée : la durée à régler, en très gros.
  const feuille = page.getByRole('dialog', { name: 'Réglez votre Horloge sur 1 h 40' });
  await expect(feuille).toContainText('réglez vous-même un minuteur dans l’Horloge du téléphone');
  await expect(feuille.locator('.duree-geante')).toHaveText('1 h 40');
  await expect(feuille.locator('.duree-geante')).toHaveCSS('font-size', '40px');
  await feuille.getByRole('button', { name: 'C’est réglé' }).click();
  await expect(feuille).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();

  await expect.poll(() => arrosagesGardes(page), { message: 'l’arrosage est gardé dans l’appareil' }).toHaveLength(1);
  const [garde] = await arrosagesGardes(page);
  expect(garde?.valeur).toMatchObject({ zone: 'B1n', facon: 'aspersion', mm: 10, mmParHeure: 6, arreteLe: null, alarme: 'sans-passerelle' });
  const fin = (garde?.valeur.debut ?? 0) + 100 * MINUTE;

  await expect(minuteurs(page)).toContainText('1 minuteur en cours · réglez vous-même l’Horloge du téléphone');
  await expect(minuteurs(page)).toContainText(`B1 nord10 mm · fin vers ${heureDeLaFerme(fin)}`);
  const reste = minuteurs(page).locator('.minuteur-reste');
  await expect(reste).toHaveText(/^Il reste 1:(40:00|39:5\d)$/);
  await expect(reste).toHaveCSS('font-size', '30px');
  // Le temps qui reste suit l'heure de départ.
  await page.clock.fastForward('20:00');
  await expect(reste).toHaveText(/^Il reste 1:(20:00|19:[45]\d)$/);
  await expect(minuteurs(page).locator('progress')).toHaveAttribute('value', /^0\.2/);

  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  expect(erreurs).toEqual([]);
});

test('« Arrêter plus tôt » : un toucher ne coupe pas, l’appui long arrête et note les mm du temps écoulé', async ({ page }) => {
  await page.clock.install({ time: Date.now() });
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await demarrer(page, 'B1 nord', '10', '1 h 40');
  await page.clock.fastForward('34:00');

  const arret = minuteurs(page).locator('.appui-long');
  await arret.click();
  await expect(page.getByRole('status').filter({ hasText: 'Gardez le doigt appuyé pour arrêter : un simple toucher ne coupe pas l’arrosage.' })).toBeVisible();
  await expect(minuteurs(page)).toContainText('B1 nord');

  // Appui long : le bouton dit quand relâcher ; l'arrêt se fait au doigt levé.
  await arret.hover();
  await page.mouse.down();
  await page.clock.runFor(800);
  await expect(arret).toHaveText('Relâchez pour arrêter');
  await page.mouse.up();

  const feuille = page.getByRole('dialog', { name: 'B1 nord arrêté plus tôt' });
  await expect(feuille).toContainText('3,4 mm notés sur 10 mm demandés.');
  await expect(feuille).toContainText('Arrêtez aussi le minuteur de l’Horloge du téléphone.');
  const [garde] = await arrosagesGardes(page);
  const fin = (garde?.valeur.debut ?? 0) + 100 * MINUTE;
  await expect(feuille).toContainText(`Sinon elle sonnera à ${heureDeLaFerme(fin)}, l’heure prévue au départ.`);
  expect(garde?.valeur.arreteLe).toBeGreaterThan(garde?.valeur.debut ?? 0);
  await feuille.getByRole('button', { name: 'C’est fait' }).click();
  await expect(minuteurs(page)).toBeHidden();

  await page.getByRole('link', { name: 'Semaine' }).click();
  await expect(page.getByRole('main')).toContainText(`B1 nord · Aspersion · 3,4 mm notés sur 10 · arrêté à ${heureDeLaFerme(garde?.valeur.arreteLe ?? 0)}`);
  expect(erreurs).toEqual([]);
});

test('au clavier, « Arrêter plus tôt » se tient aussi : Entrée gardée, puis relâchée', async ({ page }) => {
  test.skip(surTelephone(), 'le clavier est celui de l’ordinateur');
  await page.clock.install({ time: Date.now() });
  await regler(page, { [MM_H_BLOCS]: '6' });
  await demarrer(page, 'B2 sud', '10', '1 h 40');
  const arret = minuteurs(page).locator('.appui-long');
  await arret.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Gardez le doigt appuyé pour arrêter')).toBeVisible();
  await expect(minuteurs(page)).toBeVisible();
  await page.keyboard.down('Enter');
  await page.clock.runFor(800);
  await page.keyboard.up('Enter');
  await expect(page.getByRole('dialog', { name: 'B2 sud arrêté plus tôt' })).toBeVisible();
});

test('à la fin, l’appli ouverte sonne jusqu’à « Arrêt », puis propose l’autre moitié du bloc', async ({ page }) => {
  // Les vibrations de la sonnerie, relevées : une par bip.
  await page.addInitScript(() => {
    const vibrations: unknown[] = [];
    Object.assign(window, { vibrations });
    Object.defineProperty(navigator, 'vibrate', { value: (motif: unknown) => vibrations.push(motif) > 0 });
  });
  await page.clock.install({ time: Date.now() });
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await demarrer(page, 'B4 sud', '1', '10 min');
  await page.clock.fastForward('10:00');

  const alarme = page.getByRole('alertdialog', { name: 'Arrosage terminé' });
  await expect(alarme).toBeVisible();
  await expect(alarme).toContainText('B4 sud · 1 mm');
  await expect(alarme).toContainText('Ça sonne jusqu’à votre appui. L’arrosage est noté fait.');
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);

  // Elle ne s'arrête jamais toute seule, ni par Échap (« retour ») : le bip revient toutes les 0,8 seconde.
  const vibrations = () => page.evaluate(() => (window as unknown as { vibrations: unknown[] }).vibrations.length);
  const avant = await vibrations();
  await page.keyboard.press('Escape');
  await page.clock.runFor(10 * 800);
  await expect(alarme).toBeVisible();
  expect(await vibrations()).toBeGreaterThanOrEqual(avant + 10);

  await alarme.getByRole('button', { name: 'Arrêt' }).click();
  await expect(alarme).toBeHidden();
  const apres = await vibrations();
  await page.clock.runFor(5 * 800);
  expect(await vibrations(), 'plus aucun bip après « Arrêt »').toBe(apres);

  const suivante = page.getByRole('dialog', { name: 'Zone suivante' });
  await expect(suivante).toContainText('Déplacez le matériel, puis B4 nord, 1 mm (même dose).');
  await suivante.getByRole('button', { name: 'Démarrer B4 nord' }).click();
  const horloge = page.getByRole('dialog', { name: 'Réglez votre Horloge sur 10 min' });
  await horloge.getByRole('button', { name: 'C’est réglé' }).click();
  await expect(minuteurs(page)).toContainText('B4 nord');

  await page.getByRole('link', { name: 'Semaine' }).click();
  await expect(page.getByRole('main')).toContainText(/B4 sud · Aspersion · 1 mm notés · fini à \d{1,2} h \d{2}/);
  await expect(page.getByRole('main')).toContainText(/B4 nord · Aspersion · 1 mm · en cours, fin vers \d{1,2} h \d{2}/);
  expect(erreurs).toEqual([]);
});

test('une fin passée appli fermée est dite sans sonner, une seule fois', async ({ page }) => {
  await page.clock.install({ time: Date.now() });
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await demarrer(page, 'B5 nord', '1', '10 min');
  // L'appli est fermée pendant l'arrosage, et rouverte une demi-heure plus tard.
  await page.goto('about:blank');
  await page.clock.fastForward('30:00');
  await page.goto('/');
  const fin = page.getByRole('dialog', { name: 'B5 nord : arrosage terminé' });
  await expect(fin).toContainText(/B5 nord · 1 mm notés, fini à \d{1,2} h \d{2}/);
  await expect(fin).toContainText('L’arrosage est noté fait.');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await fin.getByRole('button', { name: 'Compris' }).click();
  await expect(page.getByRole('dialog', { name: 'Zone suivante' })).toContainText('Déplacez le matériel, puis B5 sud, 1 mm (même dose).');
  await page.getByRole('button', { name: 'Plus tard' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('goutte-à-goutte : plusieurs zones cochées démarrent ensemble, un minuteur par zone', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_GOUTTE]: '2' });
  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await page.getByRole('button', { name: 'Goutte-à-goutte' }).click();
  await expect(page.getByRole('heading', { name: '1. Cochez les zones à arroser' })).toBeVisible();
  await page.getByRole('button', { name: 'Tout sélectionner' }).click();
  await expect(page.locator('.zone-a-choisir[aria-pressed="true"]')).toHaveCount(31);
  await page.getByRole('button', { name: 'Tout désélectionner' }).click();
  await expect(page.locator('.zone-a-choisir[aria-pressed="true"]')).toHaveCount(0);

  // Nord et sud d'un bloc tournent ensemble au goutte-à-goutte.
  for (const zone of ['B1 nord', 'B1 sud', 'T2']) await page.getByRole('button', { name: zone, exact: true }).click();
  await expect(page.getByText('Écrivez les mm de cet arrosage, par exemple 8.')).toHaveCount(3);
  await saisir(page, 'La même dose pour toutes les zones cochées (facultatif), en mm', '8');
  await expect(page.getByRole('textbox', { name: 'mm pour B1 nord' })).toHaveValue('8');
  await page.getByRole('textbox', { name: 'mm pour T2' }).fill('4');
  await expect(page.locator('.resume-depart')).toContainText('de 2 h 00 à 4 h 00');
  await expect(page.locator('.resume-depart')).toContainText(/B1 nord, B1 sud, T2 · 2 mm\/h · dernière fin vers \d{1,2} h \d{2}/);
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Démarrer 3 minuteurs ensemble' }).click();

  const feuille = page.getByRole('dialog', { name: 'Réglez votre Horloge : un minuteur par zone' });
  await expect(feuille.locator('.horloge-a-regler')).toHaveText(['B1 nord4 h 00', 'B1 sud4 h 00', 'T22 h 00']);
  await feuille.getByRole('button', { name: 'C’est réglé' }).click();

  // Une ligne par zone, démarrées à la même heure.
  await expect.poll(() => arrosagesGardes(page)).toHaveLength(3);
  const gardes = await arrosagesGardes(page);
  expect(new Set(gardes.map((g) => g.valeur.debut)).size).toBe(1);
  expect(gardes.map((g) => [g.valeur.zone, g.valeur.facon, g.valeur.mm]).sort()).toEqual([
    ['B1n', 'goutte-a-goutte', 8],
    ['B1s', 'goutte-a-goutte', 8],
    ['T2', 'goutte-a-goutte', 4],
  ]);

  // Réduits à une ligne par zone, la première fin d'abord ; « Arrêter un minuteur… » les déplie.
  await expect(minuteurs(page)).toContainText('3 minuteurs en cours · réglez vous-même l’Horloge du téléphone');
  await expect(minuteurs(page).locator('.minuteur-court b')).toHaveText(['T2', 'B1 nord', 'B1 sud']);
  await minuteurs(page).getByRole('button', { name: 'Arrêter un minuteur…' }).click();
  await expect(minuteurs(page).getByRole('button', { name: 'Arrêter plus tôt (appui long)' })).toHaveCount(3);
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  await minuteurs(page).getByRole('button', { name: 'Réduire la liste' }).click();
  await expect(minuteurs(page).locator('.minuteur-court')).toHaveCount(3);

  // Une zone qui tourne ne se choisit plus.
  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await expect(page.getByRole('button', { name: 'B1 nord, en cours' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'B2 nord', exact: true })).toBeEnabled();
  expect(erreurs).toEqual([]);
});

test('à l’aspersion, nord et sud d’un bloc ne tournent jamais ensemble, sauf « Deux lignes dans un bloc »', async ({ page }) => {
  const erreurs = await regler(page, { [MM_H_BLOCS]: '6' });
  await demarrer(page, 'B1 sud', '10', '1 h 40');
  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await page.getByRole('button', { name: 'B1 nord', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'B1 sud tourne encore à l’aspersion. Le même matériel arrose le nord puis le sud du bloc : jamais les deux ensemble. Attendez la fin de B1 sud, ou cochez B1 dans « Deux lignes dans un bloc », dans les réglages.',
  );
  await expect(page.getByRole('button', { name: 'Démarrer', exact: true })).toBeDisabled();

  await page.getByRole('button', { name: 'Retour' }).click();
  if (surTelephone()) await page.getByRole('banner').getByRole('button', { name: 'Réglages' }).click();
  else await page.locator('nav.cote').getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('checkbox', { name: 'B1', exact: true }).check();
  await page.getByRole('button', { name: 'Retour' }).click();
  await demarrer(page, 'B1 nord', '10', '1 h 40');
  await expect(minuteurs(page)).toContainText('2 minuteurs en cours');
  expect(erreurs).toEqual([]);
});

test('le minuteur démarré sur le téléphone se voit et s’arrête sur l’ordinateur', async ({ browser }, info) => {
  test.skip(surTelephone(), 'les deux appareils sont simulés dans le même parcours');
  const { ordinateur, telephone } = await deuxAppareils(browser, fermeDEssai(info));
  const surTelephoneSimule = await telephone.newPage();
  await regler(surTelephoneSimule, { [MM_H_BLOCS]: '6' });
  await demarrer(surTelephoneSimule, 'B6 nord', '10', '1 h 40');
  await surTelephoneSimule.getByRole('banner').getByRole('button', { name: 'Réglages' }).click();
  await expect(surTelephoneSimule.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();

  const surOrdinateur = await ordinateur.newPage();
  const { erreurs } = await ouvrir(surOrdinateur);
  await expect(minuteurs(surOrdinateur)).toContainText('B6 nord');
  const arret = minuteurs(surOrdinateur).locator('.appui-long');
  await arret.hover();
  await surOrdinateur.mouse.down();
  await expect(arret).toHaveText('Relâchez pour arrêter');
  await surOrdinateur.mouse.up();
  await expect(surOrdinateur.getByRole('dialog', { name: 'B6 nord arrêté plus tôt' })).toBeVisible();
  await surOrdinateur.getByRole('button', { name: 'C’est fait' }).click();
  await surOrdinateur.locator('nav.cote').getByRole('link', { name: 'Réglages' }).click();
  await expect(surOrdinateur.getByText('Aucune saisie en attente d’envoi.')).toBeVisible();

  // Le téléphone rouvert : plus de minuteur, et l'appli dit qui l'a arrêté.
  await surTelephoneSimule.goto('/');
  await expect(surTelephoneSimule.getByText(/^Arrosage de B6 nord arrêté plus tôt sur l’ordinateur/)).toBeVisible();
  await expect(minuteurs(surTelephoneSimule)).toBeHidden();
  expect(erreurs).toEqual([]);
  await ordinateur.close();
  await telephone.close();
});

/** Un ordinateur et un téléphone (écran tactile), sur la même ferme. */
async function deuxAppareils(browser: Browser, ferme: string) {
  const commun = { baseURL: test.info().project.use.baseURL, locale: 'fr-FR', timezoneId: 'Europe/Paris', extraHTTPHeaders: { 'X-Essai-Ferme': ferme } };
  const ordinateur = await browser.newContext({ ...commun, viewport: { width: 1280, height: 900 } });
  const telephone = await browser.newContext({ ...commun, viewport: { width: 384, height: 832 }, isMobile: true, hasTouch: true });
  return { ordinateur, telephone };
}
