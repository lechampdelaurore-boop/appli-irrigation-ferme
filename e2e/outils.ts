/** Outils communs des parcours navigateur. */
import { expect, test, type Page } from '@playwright/test';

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
    for (const element of document.querySelectorAll<HTMLElement>('button, a[href], input:not([type="checkbox"]), label.case')) {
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
