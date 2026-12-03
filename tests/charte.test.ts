/**
 * Couleurs de la charte (cahier des charges, § 7 bis) : textes et chiffres à
 * 7:1 au moins sur leur fond, boutons à 4,5:1 au moins, barres d'un graphique
 * à 3:1 au moins (WCAG 1.4.11). Les couleurs sont lues dans
 * src/styles/jetons.css, seule source des jetons.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const TEXTE = 7;
const BOUTON = 4.5;
const GRAPHIQUE = 3;

function jetons(css: string): Map<string, string> {
  const couleurs = new Map<string, string>();
  for (const [, nom, valeur] of css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{3}|#[0-9a-f]{6})\s*;/gi)) {
    if (nom && valeur) couleurs.set(nom, valeur.toLowerCase());
  }
  return couleurs;
}

function canal(octet: number): number {
  const c = octet / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminance relative WCAG 2 d'une couleur #rgb ou #rrggbb. */
function luminance(hex: string): number {
  const court = hex.length === 4;
  const chiffres = court ? [...hex.slice(1)].map((c) => c + c) : [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)];
  const [r = 0, v = 0, b = 0] = chiffres.map((paire) => canal(Number.parseInt(paire, 16)));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (clair + 0.05) / (sombre + 0.05);
}

const couleurs = jetons(readFileSync(new URL('../src/styles/jetons.css', import.meta.url), 'utf8'));

// [premier plan, fond, minimum, emploi]
const PAIRES: [string, string, number, string][] = [
  ['ink', 'bg', TEXTE, 'texte sur la feuille'],
  ['ink', 'card', TEXTE, 'texte dans un bloc'],
  ['ink2', 'bg', TEXTE, 'texte secondaire sur la feuille'],
  ['ink2', 'card', TEXTE, 'texte secondaire dans un bloc'],
  ['ink', 'green-bg', TEXTE, 'texte sur fond vert pâle'],
  ['ink', 'tile', TEXTE, 'texte dans une tuile'],
  ['ink2', 'tile', TEXTE, 'légende d’une tuile'],
  ['ink', 'water-bg', TEXTE, 'chiffre d’une tuile d’eau (compteurs)'],
  ['ink2', 'water-bg', TEXTE, 'légende d’une tuile d’eau (compteurs)'],
  ['ink', 'menu', TEXTE, 'texte du menu'],
  ['ink', 'earth', TEXTE, 'texte sur fond terre'],
  ['ink2', 'earth', TEXTE, 'légende d’une tuile terre (ET0, météo)'],
  ['ink', 'deficit-bg', TEXTE, 'déficit d’un jour (météo)'],
  ['water-ink', 'card', TEXTE, 'pluie et gel dans le tableau de la météo'],
  ['sur-anth', 'anth', TEXTE, 'texte de la barre du haut'],
  ['water-ink', 'water-bg', TEXTE, 'texte sur fond bleu eau'],
  ['ok-ink', 'card', TEXTE, 'texte de succès'],
  ['ok-ink', 'bg', TEXTE, 'texte de succès sur la feuille (« Purgé », page Météo)'],
  ['ok-ink', 'tile', TEXTE, 'bandeau « Circuit purgé » (alertes météo)'],
  ['warn-ink', 'warn-bg', TEXTE, 'texte d’attention'],
  ['warn-ink', 'card', TEXTE, 'volume à vérifier dans l’historique des relevés'],
  ['bad-ink', 'bad-bg', TEXTE, 'texte de danger'],
  ['sur-alarme', 'alarme', TEXTE, 'écran rouge de la fin d’un arrosage'],
  ['sur-alarme', 'alarme-sombre', TEXTE, 'écran rouge de la fin d’un arrosage, l’autre temps du clignotement'],
  ['bad-ink', 'card', TEXTE, 'bouton « Arrêt » de l’alarme'],
  ['sur-green', 'green', BOUTON, 'bouton principal'],
  ['green', 'green-bg', BOUTON, 'bouton secondaire'],
  ['green', 'card', BOUTON, 'bouton à contour vert'],
  ['green', 'bg', BOUTON, 'bouton en forme de lien sur la feuille (« Cocher mes cultures en place »)'],
  ['prevue', 'card', GRAPHIQUE, 'barre « prévue » de l’historique des précipitations'],
];

for (const [avant, fond, minimum, emploi] of PAIRES) {
  test(`${emploi} : --${avant} sur --${fond} atteint ${minimum}:1`, () => {
    const a = couleurs.get(avant);
    const b = couleurs.get(fond);
    assert.ok(a, `jeton --${avant} absent de jetons.css`);
    assert.ok(b, `jeton --${fond} absent de jetons.css`);
    const mesure = contraste(a, b);
    assert.ok(mesure >= minimum, `${a} sur ${b} : ${mesure.toFixed(2)}:1, il faut ${minimum}:1`);
  });
}

test('le calcul de contraste rend les valeurs de référence WCAG', () => {
  assert.equal(contraste('#000', '#fff').toFixed(2), '21.00');
  assert.equal(contraste('#fff', '#fff').toFixed(2), '1.00');
  // Le bouton vert de la charte : 6,7:1 selon le cahier des charges.
  assert.equal(contraste('#ffffff', '#0b694d').toFixed(1), '6.7');
});

test('le bleu eau n’est le fond d’aucun texte ni d’aucun bouton', () => {
  assert.ok(!PAIRES.some(([avant, fond]) => fond === 'water' || avant === 'water'));
  assert.equal(couleurs.get('water'), '#1f6fb2');
});
