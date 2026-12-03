/**
 * Après `vite build` : inscrit dans dist/sw.js (le service worker, voir
 * src/hors-reseau/) les fichiers que l'appli garde dans l'appareil pour
 * s'ouvrir sans réseau, et leur version, empreinte de leurs noms et de leurs
 * contenus. Une nouvelle version de l'appli change donc sw.js : le navigateur
 * l'installe en arrière-plan, et elle sert dès l'ouverture suivante.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGE_DE_L_APPLI } from '../src/hors-reseau/regles.ts';
import { fichiersDeLEnTete } from './size-check.ts';

/** Une adresse de l'appli et le fichier de la compilation qui y est servi. */
export type AGarder = { adresse: string; chemin: string };

const JETON_DE_VERSION = '__VERSION_DE_L_APPLI__';
const JETON_DES_FICHIERS = /(["'`])__FICHIERS_DE_L_APPLI__\1/g;
/** Un import d'un fichier de code compilé (« from"./assets/….js" »), que la compilation fait d'un module commun à la page et au service worker. */
const IMPORT_D_UN_FICHIER = /(\bfrom|\bimport)\s*(["'`])[^"'`]+\.js\2/;
/** Douze chiffres hexadécimaux : assez pour ne jamais confondre deux versions. */
const LONGUEUR_DE_LA_VERSION = 12;

/**
 * Les fichiers à garder : la page (index.html, servie à l'adresse « / »),
 * tout ce que la compilation met dans assets/ (code, style, polices) et ce
 * que la page nomme dans son en-tête (icônes de l'onglet, manifeste). Les
 * grandes icônes de l'écran d'accueil ne servent pas à ouvrir l'appli.
 * `fichiers` : les chemins de la compilation, relatifs à dist/, avec des « / ».
 */
export function fichiersAGarder(fichiers: readonly string[], html: string): AGarder[] {
  const presents = new Set(fichiers);
  if (!presents.has('index.html')) throw new Error('La compilation n’a pas de page index.html.');
  const chemins = new Set(fichiers.filter((chemin) => chemin.startsWith('assets/')));
  for (const chemin of fichiersDeLEnTete(html)) {
    if (!presents.has(chemin)) throw new Error(`La page nomme ${chemin}, absent de la compilation.`);
    chemins.add(chemin);
  }
  const autres = [...chemins].sort().map((chemin) => ({ adresse: `/${chemin}`, chemin }));
  return [{ adresse: PAGE_DE_L_APPLI, chemin: 'index.html' }, ...autres];
}

/** L'empreinte d'un ensemble de fichiers : elle change dès qu'une adresse ou un contenu change. */
export function empreinte(fichiers: readonly { adresse: string; contenu: Uint8Array }[]): string {
  const hachage = createHash('sha256');
  const tries = [...fichiers].sort((a, b) => (a.adresse < b.adresse ? -1 : a.adresse > b.adresse ? 1 : 0));
  for (const { adresse, contenu } of tries) hachage.update(adresse).update('\0').update(contenu).update('\0');
  return hachage.digest('hex').slice(0, LONGUEUR_DE_LA_VERSION);
}

/** Le code du service worker, avec sa version et ses fichiers à la place des repères. */
export function preparerServiceWorker(code: string, adresses: readonly string[], version: string): string {
  if (!/^[0-9a-f]+$/.test(version)) throw new Error(`Version mal formée : ${version}`);
  // Un service worker classique ne sait pas charger un autre fichier de code : tout le sien doit être dans sw.js.
  if (IMPORT_D_UN_FICHIER.test(code)) throw new Error('Le service worker importe un fichier commun avec la page : il ne pourrait pas s’installer.');
  if (!code.includes(JETON_DE_VERSION)) throw new Error('Repère de version absent du service worker.');
  if ((code.match(JETON_DES_FICHIERS) ?? []).length !== 1) throw new Error('Repère des fichiers absent du service worker, ou en double.');
  // Une chaîne JavaScript qui contient la liste en JSON, relue par JSON.parse dans le service worker.
  const liste = JSON.stringify(JSON.stringify(adresses));
  return code.replace(JETON_DES_FICHIERS, () => liste).replaceAll(JETON_DE_VERSION, version);
}

function fichiersDuDossier(dossier: string): string[] {
  return readdirSync(dossier, { recursive: true, encoding: 'utf8' })
    .filter((nom) => statSync(join(dossier, nom)).isFile())
    .map((nom) => relative(dossier, join(dossier, nom)).split(sep).join('/'));
}

function main(): void {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  const serviceWorker = join(dist, 'sw.js');
  if (!existsSync(serviceWorker)) {
    console.error('Pas de service worker dans dist/ : lancer `pnpm build`.');
    process.exit(1);
  }
  const aGarder = fichiersAGarder(fichiersDuDossier(dist), readFileSync(join(dist, 'index.html'), 'utf8'));
  const version = empreinte(aGarder.map(({ adresse, chemin }) => ({ adresse, contenu: readFileSync(join(dist, chemin)) })));
  const adresses = aGarder.map(({ adresse }) => adresse);
  writeFileSync(serviceWorker, preparerServiceWorker(readFileSync(serviceWorker, 'utf8'), adresses, version));
  console.log(`Réserve de l’appareil : ${adresses.length} fichiers, version ${version}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
