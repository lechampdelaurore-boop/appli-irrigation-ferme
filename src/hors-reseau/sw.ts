/**
 * Le service worker de l'appli (voir regles.ts). À son installation, il garde
 * dans l'appareil la page et les fichiers de cette version de l'appli ;
 * ensuite, il les sert sans attendre le réseau, et sans réseau. Une nouvelle
 * version de l'appli change ce fichier : le navigateur l'installe en
 * arrière-plan, et elle sert dès l'ouverture suivante. Il montre aussi les
 * notifications des alertes météo envoyées par le serveur, même appli fermée
 * (D-035). Compilé à part (vite.config.ts), vérifié avec les types d'un
 * service worker (tsconfig.sw.json).
 *
 * Ce fichier ne doit rien partager avec le code de la page : un module
 * importé des deux côtés partirait dans un fichier commun, qu'un service
 * worker classique ne sait pas charger. src/metier/notifications.ts n'est
 * donc importé que d'ici et du serveur.
 */
import { estPageDeLAppli, lireUnContenuDeNotification, NOTIFICATION_PAR_DEFAUT, type ContenuDeNotification } from '../metier/notifications.ts';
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

/** L'icône des notifications : celle de l'appli (public/manifest.webmanifest). */
const ICONE = '/icones/icone-192.png';

/** Le contenu d'un message du serveur ; s'il est illisible, celui par défaut : le navigateur exige une notification par message. */
function contenuDuMessage(evenement: PushEvent): ContenuDeNotification {
  try {
    return lireUnContenuDeNotification(evenement.data?.json()) ?? NOTIFICATION_PAR_DEFAUT;
  } catch {
    return NOTIFICATION_PAR_DEFAUT;
  }
}

self.addEventListener('push', (evenement) => {
  const contenu = contenuDuMessage(evenement);
  // Une notification de même étiquette encore affichée est remplacée : une alerte aggravée ne s'empile pas.
  evenement.waitUntil(self.registration.showNotification(contenu.titre, { body: contenu.texte, tag: contenu.etiquette, icon: ICONE, lang: 'fr', data: { adresse: contenu.adresse } }));
});

/** Ouvre l'appli à la page `adresse` : la fenêtre déjà ouverte, sinon une nouvelle. */
async function ouvrirLAppli(adresse: string): Promise<void> {
  const [fenetre] = await self.clients.matchAll({ type: 'window' });
  if (!fenetre) {
    await self.clients.openWindow(adresse);
    return;
  }
  await fenetre.focus();
  if (new URL(fenetre.url).pathname !== adresse) await fenetre.navigate(adresse);
}

self.addEventListener('notificationclick', (evenement) => {
  evenement.notification.close();
  const adresse: unknown = (evenement.notification.data as { adresse?: unknown } | null)?.adresse;
  evenement.waitUntil(ouvrirLAppli(estPageDeLAppli(adresse) ? adresse : PAGE_DE_L_APPLI));
});
