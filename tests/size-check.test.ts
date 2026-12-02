/** Le contrôle de poids du premier chargement (scripts/size-check.ts) compte ce qu'il doit. */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { BUDGET_HORS_POLICES, BUDGET_POLICES, fichiersDeLEnTete, peser } from '../scripts/size-check.ts';

const dossiers: string[] = [];
after(() => {
  for (const dossier of dossiers) rmSync(dossier, { recursive: true, force: true });
});

function compilation(fichiers: Record<string, string | Buffer>): string {
  const dist = mkdtempSync(join(tmpdir(), 'poids-'));
  dossiers.push(dist);
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    mkdirSync(join(dist, chemin, '..'), { recursive: true });
    writeFileSync(join(dist, chemin), contenu);
  }
  return dist;
}

/** Des octets au hasard, qui ne se compressent pas : leur taille envoyée égale leur taille. */
function incompressible(taille: number): Buffer {
  return randomBytes(taille);
}

const PAGE = `<!doctype html><html><head>
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials" />
<link rel="stylesheet" href="https://exemple.org/externe.css" />
</head><body></body></html>`;

test('l’en-tête compte les icônes de l’onglet et le manifeste, pas l’icône Apple ni un autre site', () => {
  assert.deepEqual(fichiersDeLEnTete(PAGE).sort(), ['favicon.svg', 'manifest.webmanifest']);
});

test('les polices comptent à part, pour leur taille ; le reste compressé', () => {
  const dist = compilation({
    'index.html': PAGE,
    'favicon.svg': '<svg/>',
    'manifest.webmanifest': '{}',
    'apple-touch-icon.png': incompressible(50_000),
    'assets/index.js': 'x'.repeat(10_000),
    'assets/texte.woff2': incompressible(1_000),
    'sw.js': 'self;',
    'robots.txt': 'User-agent: *',
  });
  const bilan = peser(dist);
  assert.deepEqual(bilan.fichiers.map((f) => f.chemin), [
    'assets/index.js',
    'assets/texte.woff2',
    'favicon.svg',
    'index.html',
    'manifest.webmanifest',
    'sw.js',
  ]);
  assert.equal(bilan.polices, 1_000);
  assert.ok(bilan.horsPolices < 10_000, 'le code répétitif est compté compressé');
  assert.deepEqual(bilan.depassements, []);
});

test('un dépassement de chaque budget est signalé', () => {
  const dist = compilation({
    'index.html': PAGE,
    'favicon.svg': '<svg/>',
    'manifest.webmanifest': '{}',
    'assets/gros.js': incompressible(BUDGET_HORS_POLICES + 1),
    'assets/grosse.woff2': incompressible(BUDGET_POLICES + 1),
  });
  const bilan = peser(dist);
  assert.equal(bilan.depassements.length, 2);
  assert.match(bilan.depassements[0] ?? '', /^hors polices/);
  assert.match(bilan.depassements[1] ?? '', /^polices/);
});

test('un fichier nommé par la page mais absent de la compilation arrête le contrôle', () => {
  const dist = compilation({ 'index.html': PAGE, 'favicon.svg': '<svg/>' });
  assert.throws(() => peser(dist), /La page nomme manifest\.webmanifest, absent de la compilation\./);
});
