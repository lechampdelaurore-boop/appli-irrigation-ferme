/**
 * Outils des parcours des minuteurs et de la passerelle (e2e/minuteurs.spec.ts,
 * e2e/passerelle.spec.ts) : régler, démarrer, lire les arrosages gardés dans
 * l'appareil, relever les liens « intent: » que la page veut ouvrir, et
 * choisir l'heure de départ de l'horloge simulée.
 */
import { devices, type Browser, type Page } from '@playwright/test';
import { expect, ouvrir, saisir, test } from './outils.ts';

export const MM_H_BLOCS = 'mm/h : Aspersion des blocs B et BF';
export const DOSE_BLOCS = 'Dose habituelle, en mm par semaine : Aspersion des blocs B et BF';
export const MM_H_GOUTTE = 'mm/h : Goutte-à-goutte';
export const MINUTE = 60_000;

/** Les choix de la carte « Alarme de fin d'arrosage » des réglages. */
export const ALARME = {
  horloge: 'L’Horloge du téléphone, réglée par la passerelle (par défaut)',
  passerelle: 'La passerelle elle-même (secours, à l’essai)',
  aLaMain: 'Sans passerelle : je règle l’Horloge moi-même',
} as const;

type ArrosageGarde = { id: string; valeur: { zone: string; facon: string; mm: number; mmParHeure: number; debut: number; arreteLe: number | null; alarme: string } };

/** Les arrosages gardés dans la base de l'appareil (IndexedDB), dans l'ordre de leur identifiant. */
export function arrosagesGardes(page: Page): Promise<ArrosageGarde[]> {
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

/** Le temps réel qu'un parcours peut prendre, en plus des sauts de son horloge simulée. */
const MARGE_DU_PARCOURS = 5 * MINUTE;

const JOUR_DE_LA_FERME = new Intl.DateTimeFormat('fr-FR', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Paris' });

/**
 * Le départ de l'horloge simulée d'un parcours qui la fait avancer de
 * `avance`, puis cherche ses arrosages sous « aujourd'hui » : l'heure réelle
 * (le serveur refuse une saisie datée de l'avenir), reculée juste assez si
 * le parcours passait sinon minuit, heure de la ferme. Lancé à 23 h 40, il
 * chercherait les arrosages de la veille sous le lendemain.
 */
export function departSansMinuit(avance: number, maintenant: number = Date.now()): number {
  const duree = avance + MARGE_DU_PARCOURS;
  return JOUR_DE_LA_FERME.format(maintenant + duree) === JOUR_DE_LA_FERME.format(maintenant) ? maintenant : maintenant - duree;
}

/** « 15 h 42 » : une heure à la ferme, écrite comme l'appli l'écrit. */
export function heureDeLaFerme(ms: number): string {
  const parties = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' }).formatToParts(new Date(ms));
  const partie = (type: string) => parties.find((p) => p.type === type)?.value ?? '';
  return `${Number(partie('hour'))} h ${partie('minute')}`;
}

/**
 * Note des réglages depuis l'écran des réglages, choisit ce qui sonne à la
 * fin (sans passerelle par défaut : la durée à régler à la main), puis
 * revient à l'accueil.
 */
export async function regler(page: Page, reglages: Readonly<Record<string, string>>, alarme: string = ALARME.aLaMain) {
  const { erreurs } = await ouvrir(page, '/reglages', 'Réglages');
  for (const [nom, valeur] of Object.entries(reglages)) await saisir(page, nom, valeur);
  await page.getByRole('radio', { name: alarme }).check();
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
  return erreurs;
}

/** « Irriguer maintenant », une zone à l'aspersion, ses mm, puis « Démarrer ». */
export async function lancer(page: Page, zone: string, mm: string) {
  await page.getByRole('link', { name: 'Irriguer maintenant' }).click();
  await page.getByRole('button', { name: zone, exact: true }).click();
  await page.getByRole('textbox', { name: `mm pour ${zone}` }).fill(mm);
  await page.getByRole('button', { name: 'Démarrer', exact: true }).click();
}

/** Démarrer sans passerelle : la feuille « Réglez votre Horloge », puis « C’est réglé ». */
export async function demarrer(page: Page, zone: string, mm: string, duree: string) {
  await lancer(page, zone, mm);
  const feuille = page.getByRole('dialog', { name: `Réglez votre Horloge sur ${duree}` });
  await feuille.getByRole('button', { name: 'C’est réglé' }).click();
  await expect(feuille).toBeHidden();
}

export const minuteurs = (page: Page) => page.getByRole('region', { name: 'Minuteurs en cours' });

/** « Arrêter plus tôt » du premier minuteur en vue, par un appui long à la souris. */
export async function arreterPlusTot(page: Page) {
  const arret = minuteurs(page).locator('.appui-long').first();
  await arret.hover();
  await page.mouse.down();
  await expect(arret).toHaveText('Relâchez pour arrêter');
  await page.mouse.up();
}

/**
 * Les liens « intent: » que la page veut ouvrir, relevés au fil du parcours.
 * Chrome sur Android les passerait à la passerelle ; ici, aucune appli ne les
 * reçoit, et la page reste où elle est.
 */
export async function liensVersLaPasserelle(page: Page): Promise<string[]> {
  const liens: string[] = [];
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.enable');
  cdp.on('Page.frameRequestedNavigation', (evenement) => {
    if (evenement.url.startsWith('intent:')) liens.push(evenement.url);
  });
  return liens;
}

/** Un lien « intent: » lu : l'action et ses paramètres, puis ce que Chrome lit après « #Intent; ». */
export function lireIntent(intent: string) {
  const [lien = '', suite = ''] = intent.split('#Intent;');
  const adresse = new URL(lien.replace(/^intent:\/\//, 'http://'));
  const extras = new Map(
    suite
      .split(';')
      .filter((morceau) => morceau.includes('='))
      .map((morceau) => [morceau.slice(0, morceau.indexOf('=')), morceau.slice(morceau.indexOf('=') + 1)] as const),
  );
  return {
    action: adresse.hostname,
    parametres: adresse.searchParams,
    schema: extras.get('scheme'),
    paquet: extras.get('package'),
    secours: decodeURIComponent(extras.get('S.browser_fallback_url') ?? ''),
    fini: suite.endsWith(';end'),
  };
}

/** Un ordinateur et un téléphone (écran tactile, Chrome pour Android s'il le faut), sur la même ferme. */
export async function deuxAppareils(browser: Browser, ferme: string, { android = false } = {}) {
  const commun = { baseURL: test.info().project.use.baseURL, locale: 'fr-FR', timezoneId: 'Europe/Paris', extraHTTPHeaders: { 'X-Essai-Ferme': ferme } };
  const ordinateur = await browser.newContext({ ...commun, viewport: { width: 1280, height: 900 } });
  const telephone = await browser.newContext({
    ...commun,
    viewport: { width: 384, height: 832 },
    isMobile: true,
    hasTouch: true,
    ...(android ? { userAgent: devices['Pixel 7'].userAgent } : {}),
  });
  return { ordinateur, telephone };
}
