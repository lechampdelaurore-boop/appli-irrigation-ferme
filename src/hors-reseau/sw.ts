/**
 * Le service worker de l'appli (voir regles.ts). À son installation, il garde
 * dans l'appareil la page et les fichiers de cette version de l'appli ;
 * ensuite, il les sert sans attendre le réseau, et sans réseau. Une nouvelle
 * version de l'appli change ce fichier : le navigateur l'installe en
 * arrière-plan, et elle sert dès l'ouverture suivante. Compilé à part
 * (vite.config.ts), vérifié avec les types d'un service worker
 * (tsconfig.sw.json).
 */
import { estUneAncienneReserve, nomDeLaReserve, PAGE_DE_L_APPLI, traitement } from './regles.ts';

declare const self: ServiceWorkerGlobalScope;

// Repères remplacés après la compilation par scripts/reserve.ts.
const VERSION = '__VERSION_DE_L_APPLI__';
const FICHIERS = JSON.parse('__FICHIERS_DE_L_APPLI__') as string[];
const RESERVE = nomDeLaReserve(VERSION);

async function garderLesFichiers(): Promise<void> {
  const reserve = await caches.open(RESERVE);
  // Toujours depuis le serveur, jamais depuis le cache du navigateur : la page
  // gardée nomme exactement les fichiers gardés avec elle.
  await reserve.addAll(FICHIERS.map((fichier) => new Request(fichier, { cache: 'reload' })));
}

async function oublierLesAnciennesReserves(): Promise<void> {
  const noms = await caches.keys();
  await Promise.all(noms.filter((nom) => estUneAncienneReserve(nom, RESERVE)).map((nom) => caches.delete(nom)));
}

async function depuisLaReserve(demande: Request, page: boolean): Promise<Response> {
  const reserve = await caches.open(RESERVE);
  const gardee = await reserve.match(page ? PAGE_DE_L_APPLI : demande, { ignoreVary: true });
  return gardee ?? fetch(demande);
}

self.addEventListener('install', (evenement) => {
  // La nouvelle version prend la place de l'ancienne sans attendre que l'appli soit fermée.
  evenement.waitUntil(garderLesFichiers().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evenement) => {
  evenement.waitUntil(oublierLesAnciennesReserves().then(() => self.clients.claim()));
});

self.addEventListener('fetch', (evenement) => {
  const quoi = traitement(evenement.request, self.location.origin);
  if (quoi === 'reseau') return;
  evenement.respondWith(depuisLaReserve(evenement.request, quoi === 'page'));
});
