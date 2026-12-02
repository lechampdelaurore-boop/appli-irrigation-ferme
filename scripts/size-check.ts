/**
 * Budget de poids du premier chargement (cahier des charges, § 7 quinquies) :
 * 150 Ko compressés au plus hors polices, 100 Ko au plus pour les polices.
 *
 * Lit la compilation (dist/, après `pnpm build`). Compte, hors polices, la
 * page, tout ce que la compilation met dans dist/assets et le service worker
 * (même un code chargé seulement après l'affichage : le budget reste
 * prudent), et ce que la page nomme dans son en-tête (icônes de l'onglet,
 * manifeste), chaque fichier compressé en gzip comme le serveur l'envoie au
 * pire. Les polices (WOFF2, déjà compressées) comptent pour leur taille.
 * Échoue au-delà d'un budget.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const BUDGET_HORS_POLICES = 150 * 1024;
export const BUDGET_POLICES = 100 * 1024;

export type Fichier = { chemin: string; brut: number; envoye: number; police: boolean };
export type Bilan = { fichiers: Fichier[]; horsPolices: number; polices: number; depassements: string[] };

const POLICE = /\.(woff2?|ttf|otf)$/i;

/** Les fichiers locaux que l'en-tête de la page demande : icônes de l'onglet et manifeste. */
export function fichiersDeLEnTete(html: string): string[] {
  const chemins = new Set<string>();
  for (const balise of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = /\brel="([^"]*)"/i.exec(balise)?.[1]?.toLowerCase() ?? '';
    const href = /\bhref="([^"]*)"/i.exec(balise)?.[1] ?? '';
    const utile = rel.split(/\s+/).some((mot) => mot === 'icon' || mot === 'manifest');
    if (utile && href.startsWith('/') && !href.startsWith('//')) chemins.add(href.slice(1));
  }
  return [...chemins];
}

function fichiersDuDossier(dossier: string): string[] {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier, { recursive: true, encoding: 'utf8' })
    .map((nom) => join(dossier, nom))
    .filter((chemin) => statSync(chemin).isFile());
}

/** Pèse le premier chargement d'une compilation et dit ce qui dépasse. */
export function peser(dist: string): Bilan {
  const page = join(dist, 'index.html');
  const chemins = new Set<string>([page, ...fichiersDuDossier(join(dist, 'assets'))]);
  const serviceWorker = join(dist, 'sw.js');
  if (existsSync(serviceWorker)) chemins.add(serviceWorker);
  for (const chemin of fichiersDeLEnTete(readFileSync(page, 'utf8'))) {
    if (!existsSync(join(dist, chemin))) throw new Error(`La page nomme ${chemin}, absent de la compilation.`);
    chemins.add(join(dist, chemin));
  }

  const fichiers = [...chemins].sort().map((chemin): Fichier => {
    const contenu = readFileSync(chemin);
    const police = POLICE.test(chemin);
    const envoye = police ? contenu.length : Math.min(contenu.length, gzipSync(contenu, { level: 9 }).length);
    return { chemin: relative(dist, chemin), brut: contenu.length, envoye, police };
  });
  const horsPolices = fichiers.filter((f) => !f.police).reduce((somme, f) => somme + f.envoye, 0);
  const polices = fichiers.filter((f) => f.police).reduce((somme, f) => somme + f.envoye, 0);
  const depassements: string[] = [];
  if (horsPolices > BUDGET_HORS_POLICES) depassements.push(`hors polices : ${ko(horsPolices)} pour ${ko(BUDGET_HORS_POLICES)} permis`);
  if (polices > BUDGET_POLICES) depassements.push(`polices : ${ko(polices)} pour ${ko(BUDGET_POLICES)} permis`);
  return { fichiers, horsPolices, polices, depassements };
}

function ko(octets: number): string {
  return `${(octets / 1024).toFixed(1).replace('.', ',')} Ko`;
}

function main(): void {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  if (!existsSync(join(dist, 'index.html'))) {
    console.error('Pas de compilation dans dist/ : lancer `pnpm build` d’abord.');
    process.exit(1);
  }
  const bilan = peser(dist);
  for (const f of bilan.fichiers) {
    const envoi = f.police ? 'police, déjà compressée' : `${ko(f.envoye)} compressé`;
    console.log(`${f.chemin.padEnd(48)} ${ko(f.brut).padStart(10)}  (${envoi})`);
  }
  console.log(`\nPremier chargement hors polices : ${ko(bilan.horsPolices)} (budget ${ko(BUDGET_HORS_POLICES)})`);
  console.log(`Polices : ${ko(bilan.polices)} (budget ${ko(BUDGET_POLICES)})`);
  if (bilan.depassements.length > 0) {
    console.error(`\nBudget dépassé : ${bilan.depassements.join(' ; ')}`);
    process.exit(1);
  }
  console.log('\nBudgets tenus.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
