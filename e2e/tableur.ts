/**
 * Outils des parcours des tableurs (exports et bilan, D-028 et D-029) : les
 * données posées sur le serveur avant l'ouverture de l'appli, la feuille
 * d'export, et le fichier téléchargé, lu octet par octet.
 */
import { readFile } from 'node:fs/promises';
import type { APIRequestContext, Page, TestInfo } from '@playwright/test';
import { MAINTENANT } from './open-meteo.ts';
import { ciblesTropPetites, debordement, expect, fermeDEssai, surTelephone, textesTropPetits } from './outils.ts';

/** L'ordinateur, sur le serveur : un identifiant d'appareil inventé. */
const ORDINATEUR = 'a9e3d0c4-5b6f-4e1a-8c2d-3f4e5a6b7c8d';
const UNE_HEURE_MS = 3_600_000;
const MARQUE_UTF8 = '﻿';

export type Donnee = { collection: string; id: string; valeur: unknown };

/** Des données notées sur l'ordinateur une heure plus tôt, déjà sur le serveur à l'ouverture de l'appli. */
export async function surLeServeur(request: APIRequestContext, info: TestInfo, donnees: readonly Donnee[]) {
  const envoi = await request.post('/api/synchro/envoyer', {
    headers: { 'X-Essai-Ferme': fermeDEssai(info) },
    data: { lignes: donnees.map((ligne) => ({ ...ligne, efface: false, modifieLe: MAINTENANT.getTime() - UNE_HEURE_MS, appareil: ORDINATEUR, appareilNom: 'ordinateur' })) },
  });
  expect(await envoi.json()).toEqual({ refus: [], invalides: [] });
}

export const feuille = (page: Page) => page.getByRole('dialog');

/** Télécharge le fichier de la feuille ouverte ; rend son nom et son contenu, octet par octet. */
export async function telecharger(page: Page): Promise<{ nom: string; octets: Buffer }> {
  const telechargement = page.waitForEvent('download');
  await feuille(page).getByRole('button', { name: 'Télécharger le fichier' }).click();
  const fichier = await telechargement;
  return { nom: fichier.suggestedFilename(), octets: await readFile(await fichier.path()) };
}

/** Le texte d'un fichier tableur : la marque UTF-8 au début, des fins de ligne CR LF. */
export function lignesDuFichier(octets: Buffer): string[] {
  expect([...octets.subarray(0, 3)], 'la marque UTF-8').toEqual([0xef, 0xbb, 0xbf]);
  const texte = octets.toString('utf8');
  expect(texte.startsWith(MARQUE_UTF8)).toBe(true);
  expect(texte.endsWith('\r\n')).toBe(true);
  expect(texte.slice(1, -2).split('\r\n').every((l) => !l.includes('\n')), 'chaque ligne finit par CR LF').toBe(true);
  return texte.slice(1, -2).split('\r\n');
}

/** Sur le téléphone, la page ou la feuille ouverte tient dans l'écran, lisible et touchable (§ 7 bis). */
export async function feuilleLisible(page: Page) {
  if (!surTelephone()) return;
  expect(await debordement(page)).toBe(0);
  expect(await textesTropPetits(page)).toEqual([]);
  expect(await ciblesTropPetites(page)).toEqual([]);
}
