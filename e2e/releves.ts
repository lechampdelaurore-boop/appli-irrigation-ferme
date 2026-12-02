/** Outils des parcours de l'onglet Compteurs : noter un relevé, compter ce qui est gardé. */
import type { Page } from '@playwright/test';
import { expect } from './outils.ts';

export const INDEX = 'Index lu, en m³ (virgule acceptée)';
export const ANCIEN = 'Dernier index de l’ancien compteur (facultatif, pour garder le bon volume)';

type Releve = { date: string; index: string; remplace?: boolean; ancien?: string; note?: string };

/** Ouvre « Nouveau relevé » si besoin, remplit la feuille et l'enregistre. */
export async function remplir(page: Page, { date, index, remplace, ancien, note }: Releve): Promise<void> {
  const feuille = page.getByRole('dialog');
  if (!(await feuille.isVisible())) await page.getByRole('button', { name: 'Nouveau relevé' }).click();
  await feuille.getByLabel('Date et heure').fill(date);
  await feuille.getByLabel(INDEX).fill(index);
  if (remplace) {
    await feuille.getByLabel('Compteur remplacé').check();
    if (ancien !== undefined) await feuille.getByLabel(ANCIEN).fill(ancien);
  }
  if (note !== undefined) await feuille.getByLabel('Note (facultatif)').fill(note);
  await feuille.getByRole('button', { name: 'Enregistrer' }).click();
}

/** Note un relevé accepté : la feuille se ferme. */
export async function noter(page: Page, releve: Releve): Promise<void> {
  await remplir(page, releve);
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** Les relevés en place (non supprimés) gardés dans la base de l'appareil, et les saisies en attente d'envoi. */
export function compter(page: Page): Promise<{ releves: number; enAttente: number }> {
  return page.evaluate(
    () =>
      new Promise<{ releves: number; enAttente: number }>((ok, echec) => {
        const ouverture = indexedDB.open('irrigation-ferme');
        ouverture.onerror = () => echec(ouverture.error);
        ouverture.onsuccess = () => {
          const base = ouverture.result;
          const transaction = base.transaction(['lignes', 'envois']);
          const lignes = transaction.objectStore('lignes').getAll();
          const envois = transaction.objectStore('envois').count();
          transaction.oncomplete = () => {
            base.close();
            const releves = (lignes.result as { collection: string; efface: boolean }[]).filter((l) => l.collection === 'releves' && !l.efface).length;
            ok({ releves, enAttente: envois.result });
          };
          transaction.onerror = () => echec(transaction.error);
        };
      }),
  );
}

/** Le bloc du haut : les deux tuiles du dernier relevé, « Nouveau relevé » et le message de la dernière action. */
export const dernier = (page: Page) => page.getByRole('region', { name: /^Dernier relevé/ });
export const historique = (page: Page) => page.getByRole('button', { name: /^Historique des relevés/ });
