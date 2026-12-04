/** Outils communs des parcours navigateur. */
import { expect, test as base, type Page, type TestInfo } from '@playwright/test';

/** Ce lancement : les fermes d'essai d'un lancement précédent ne resservent jamais. */
const LANCEMENT = Date.now().toString(36);

/**
 * La ferme de ce parcours sur le serveur local (`wrangler dev --env essai`,
 * qui lit l'en-tête X-Essai-Ferme) : une par parcours, vide au départ, pour
 * que les parcours menés en même temps ne se mélangent pas.
 */
export function fermeDEssai(info: TestInfo): string {
  return `${LANCEMENT}-${info.testId}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 64);
}

/**
 * Chaque parcours a sa propre ferme. Aucun ne joint Open-Meteo pour de vrai :
 * ses demandes sont coupées, sauf dans les parcours qui le simulent
 * (e2e/open-meteo.ts).
 */
export const test = base.extend({
  context: async ({ context }, use, info) => {
    await context.setExtraHTTPHeaders({ 'X-Essai-Ferme': fermeDEssai(info) });
    await context.route(/^https:\/\/([a-z-]+\.)?open-meteo\.com\//, (route) => route.abort('internetdisconnected'));
    await use(context);
  },
});

export { expect };

/**
 * Ouvre un écran de l'appli en relevant les erreurs de la console et les
 * demandes vers un autre site, et attend son titre.
 */
export async function ouvrir(page: Page, chemin = '/', titre = 'Météo') {
  const origine = new URL(test.info().project.use.baseURL ?? '').origin;
  const erreurs: string[] = [];
  const ailleurs: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') erreurs.push(message.text());
  });
  page.on('pageerror', (erreur) => erreurs.push(erreur.message));
  page.on('request', (demande) => {
    const adresse = new URL(demande.url());
    if (adresse.protocol.startsWith('http') && adresse.origin !== origine) ailleurs.push(demande.url());
  });
  const reponse = await page.goto(chemin);
  await expect(page.getByRole('heading', { level: 1, name: titre })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return { reponse, erreurs, ailleurs };
}

/** Vrai pour le projet « telephone » de playwright.config.ts. */
export function surTelephone(): boolean {
  return test.info().project.name === 'telephone';
}

/** Les textes visibles écrits sous 16 px (cahier des charges, § 7 bis). */
export function textesTropPetits(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const petits: string[] = [];
    const parcours = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let noeud = parcours.nextNode(); noeud; noeud = parcours.nextNode()) {
      const element = noeud.parentElement;
      if (!element || !noeud.textContent?.trim() || element.closest('noscript')) continue;
      const taille = Number.parseFloat(getComputedStyle(element).fontSize);
      if (taille < 16) petits.push(`${noeud.textContent.trim()} (${taille} px)`);
    }
    return petits;
  });
}

/** De combien la page déborde de l'écran en largeur (0 : rien ne déborde). */
export function debordement(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/** Les cibles visibles (boutons, liens, champs, cases) de moins de 48 px de côté (§ 7 bis). */
export function ciblesTropPetites(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const MINIMUM = 48;
    const petites: string[] = [];
    // Une case à cocher ou à choisir compte avec son libellé : c'est lui, la cible.
    for (const element of document.querySelectorAll<HTMLElement>('button, a[href], input:not([type="checkbox"]):not([type="radio"]), label.case')) {
      const boite = element.getBoundingClientRect();
      if (boite.width === 0 && boite.height === 0) continue;
      if (boite.height < MINIMUM || boite.width < MINIMUM) {
        const nom = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? element.tagName;
        petites.push(`${nom} (${Math.round(boite.width)} × ${Math.round(boite.height)} px)`);
      }
    }
    return petites;
  });
}

/** Écrit dans un champ, puis le quitte, comme au clavier. */
export async function saisir(page: Page, nom: string, valeur: string): Promise<void> {
  const champ = page.getByRole('textbox', { name: nom });
  await champ.fill(valeur);
  await champ.press('Tab');
}

/**
 * Attend que les réglages ne bougent plus après un échange qui a trouvé des
 * données à copier : l'échange fini, et la copie de la semaine affichée
 * dans la carte « Sauvegarde automatique » (D-040), qui grandit alors. Un
 * clic plus bas qui tomberait à ce moment-là se perdrait : le bouton se
 * déplace entre l'appui et le relâchement, et le clic ne lui arrive pas.
 */
export async function attendreLaCopieDeLaSemaine(page: Page): Promise<void> {
  const carte = page.locator('section', { has: page.getByRole('heading', { level: 2, name: 'Sauvegarde automatique' }) });
  await expect(carte.getByText(/^Dernière copie : /)).toBeVisible();
  await expect(page.getByText('À jour avec le serveur.')).toBeVisible();
}

/** Une ligne telle que gardée dans la base de l'appareil (IndexedDB). */
type LigneGardee = { valeur: unknown; efface: boolean };

/**
 * La ligne `id` gardée dans la base de l'appareil, ou null. Une saisie y est
 * écrite juste après s'être affichée : avant de recharger la page, un
 * parcours attend qu'elle y soit, comme tout geste à vitesse humaine le
 * laisse faire.
 */
export function ligneGardee(page: Page, id: string, collection = 'reglages'): Promise<LigneGardee | null> {
  return page.evaluate(
    ([collection, id]) =>
      new Promise<LigneGardee | null>((ok, echec) => {
        const ouverture = indexedDB.open('irrigation-ferme');
        ouverture.onerror = () => echec(ouverture.error);
        ouverture.onsuccess = () => {
          const base = ouverture.result;
          const lecture = base.transaction('lignes').objectStore('lignes').get([collection, id]);
          lecture.onerror = () => echec(lecture.error);
          lecture.onsuccess = () => {
            base.close();
            ok((lecture.result as LigneGardee | undefined) ?? null);
          };
        };
      }),
    [collection, id] as const,
  );
}

/** Le serveur injoignable, comme sans réseau, pour les seules adresses /api/. */
export async function couperLeServeur(page: Page): Promise<void> {
  await page.route('**/api/**', (route) => route.abort('internetdisconnected'));
}
