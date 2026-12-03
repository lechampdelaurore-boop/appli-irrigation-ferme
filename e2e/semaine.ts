import type { Locator, Page } from '@playwright/test';
import { expect, saisir } from './outils.ts';

/**
 * Les gestes de la Semaine partagés par les parcours du planning, des cases
 * « fait » et du soir au programmateur : ouvrir une liste, prévoir des
 * zones, trouver une carte, une ligne ou sa case.
 */

export const MARDI = 'mardi 1er décembre';
export const LUNDI = 'lundi 30 novembre';
export const JEUDI = 'jeudi 3 décembre';

const listes = (page: Page) => page.getByRole('group', { name: 'Listes de la semaine' });
export const carte = (page: Page, titre: string) => page.getByRole('region', { name: titre, exact: true });
export const compte = (page: Page) => page.locator('.compte-de-la-semaine .etiquette');
/** La ligne d'une zone dans une carte ou un jour : celle qui porte son nom. */
export const ligneDe = (region: Locator, nom: string) => region.getByRole('listitem').filter({ has: region.page().getByText(nom, { exact: true }) });
export const caseDe = (region: Locator, nom: string) => region.getByRole('checkbox', { name: `Fait : ${nom}` });

export async function ouvrirListe(page: Page, liste: 'Aspersion' | 'Goutte-à-goutte' | 'Toute la semaine') {
  await listes(page).getByRole('button', { name: liste, exact: true }).click();
  await expect(listes(page).getByRole('button', { name: liste, exact: true })).toHaveAttribute('aria-pressed', 'true');
}

/** Prévoit des zones dans une liste de la Semaine : cochées, leur total de la semaine, puis leurs jours. */
export async function planifier(page: Page, liste: 'Aspersion' | 'Goutte-à-goutte', zones: readonly string[], total: string, jours: readonly string[]) {
  await ouvrirListe(page, liste);
  for (const nom of zones) {
    await page.locator('.choix-zones').getByRole('button', { name: nom, exact: true }).click();
    await saisir(page, `mm de la semaine pour ${nom}`, total);
    const ligne = page.getByRole('region', { name: nom, exact: true });
    for (const jour of jours) await ligne.getByRole('group', { name: /^Jours de / }).getByRole('button', { name: new RegExp(`^${jour}`) }).click();
  }
}

/** « C’est réglé » sur la feuille « Réglez votre Horloge » (l'alarme se règle à la main dans ces parcours). */
export async function horlogeReglee(page: Page, titre: string) {
  const feuille = page.getByRole('dialog', { name: titre });
  await feuille.getByRole('button', { name: 'C’est réglé' }).click();
  await expect(feuille).toBeHidden();
}
