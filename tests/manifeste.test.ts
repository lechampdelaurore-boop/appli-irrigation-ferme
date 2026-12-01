/**
 * L'appli installable et ses icônes (logo validé par le porteur le
 * 1er décembre 2026) : manifeste complet, icônes présentes à la bonne taille,
 * page reliée au manifeste et aux icônes de l'onglet.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

type Icone = { src: string; sizes: string; type: string; purpose: string };
type Manifeste = Record<string, unknown> & { icons: Icone[] };

const racine = new URL('../', import.meta.url);
const manifeste = JSON.parse(readFileSync(new URL('public/manifest.webmanifest', racine), 'utf8')) as Manifeste;
const page = readFileSync(new URL('index.html', racine), 'utf8');

/** Largeur et hauteur d'un PNG, lues dans son en-tête IHDR. */
function taillePng(chemin: URL): string {
  const octets = readFileSync(chemin);
  assert.equal(octets.subarray(1, 4).toString('ascii'), 'PNG', `${chemin.pathname} n’est pas un PNG`);
  return `${octets.readUInt32BE(16)}x${octets.readUInt32BE(20)}`;
}

test('le manifeste décrit une appli installable, aux couleurs de la charte', () => {
  assert.equal(manifeste.name, 'Irrigation de la ferme');
  assert.equal(typeof manifeste.short_name, 'string');
  assert.ok((manifeste.short_name as string).length <= 12, 'nom court lisible sous l’icône');
  assert.equal(manifeste.lang, 'fr');
  assert.equal(manifeste.start_url, '/');
  assert.equal(manifeste.scope, '/');
  assert.equal(manifeste.display, 'standalone');
  assert.equal(manifeste.theme_color, '#0b694d');
  assert.equal(manifeste.background_color, '#f8f8f8');
});

test('icônes 192 et 512, en « any » et en « maskable »', () => {
  const attendues = ['any 192x192', 'any 512x512', 'maskable 192x192', 'maskable 512x512'];
  const declarees = manifeste.icons.map((i) => `${i.purpose} ${i.sizes}`).sort();
  assert.deepEqual(declarees, attendues);
});

test('chaque icône du manifeste existe, en PNG, à la taille déclarée', () => {
  for (const icone of manifeste.icons) {
    const fichier = new URL(`public${icone.src}`, racine);
    assert.ok(existsSync(fichier), `${icone.src} absent de public/`);
    assert.equal(icone.type, 'image/png');
    assert.equal(taillePng(fichier), icone.sizes, icone.src);
  }
});

test('la page nomme le manifeste, avec le cookie de connexion, et les icônes de l’onglet', () => {
  assert.match(page, /<link rel="manifest" href="\/manifest\.webmanifest" crossorigin="use-credentials" \/>/);
  assert.match(page, /<link rel="icon" href="\/favicon\.svg" type="image\/svg\+xml" \/>/);
  assert.match(page, /<link rel="icon" href="\/favicon\.ico" sizes="32x32" \/>/);
  for (const fichier of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png']) {
    assert.ok(existsSync(new URL(`public/${fichier}`, racine)), `${fichier} absent de public/`);
  }
  assert.equal(taillePng(new URL('public/apple-touch-icon.png', racine)), '180x180');
});

test('la couleur de la barre du téléphone est celle du manifeste', () => {
  assert.match(page, new RegExp(`<meta name="theme-color" content="${manifeste.theme_color as string}" />`));
});
