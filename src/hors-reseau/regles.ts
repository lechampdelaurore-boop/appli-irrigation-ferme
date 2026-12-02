/**
 * L'ouverture sans réseau (cahier des charges, § 7 ; § 7 quinquies :
 * « ouverture sans réseau ≤ 1 s ») : un « service worker », petit programme
 * que le navigateur garde et lance devant chaque page de l'appli, garde ses
 * fichiers dans l'appareil (sa « réserve ») et les sert sans attendre le
 * réseau. Ces règles disent ce qu'il fait de chaque demande ; sw.ts les
 * applique, scripts/reserve.ts y inscrit les fichiers à garder.
 */

/** Toutes les adresses de l'appli ouvrent la même page, qui choisit elle-même son écran. */
export const PAGE_DE_L_APPLI = '/';

const PREFIXE_DES_RESERVES = 'irrigation-';

/** La réserve d'une version de l'appli. */
export function nomDeLaReserve(version: string): string {
  return `${PREFIXE_DES_RESERVES}${version}`;
}

/** La réserve d'une autre version de l'appli : effacée une fois la nouvelle en place. */
export function estUneAncienneReserve(nom: string, actuelle: string): boolean {
  return nom.startsWith(PREFIXE_DES_RESERVES) && nom !== actuelle;
}

/** La page de l'appli depuis la réserve, un de ses fichiers depuis la réserve, ou le réseau tel quel. */
export type Traitement = 'page' | 'fichier' | 'reseau';

type Demande = Pick<Request, 'url' | 'method' | 'mode' | 'cache'>;

/**
 * Que faire d'une demande. Le serveur (/api/) et la connexion par code de
 * Cloudflare (/cdn-cgi/) ne passent jamais par la réserve : leurs réponses
 * viennent toujours du réseau, et « Se reconnecter » atteint toujours la page
 * de connexion. Rien d'un autre site non plus.
 */
export function traitement(demande: Demande, origine: string): Traitement {
  if (demande.method !== 'GET') return 'reseau';
  // Une demande que le navigateur réserve à son propre cache (outils de développement de Chrome).
  if (demande.cache === 'only-if-cached' && demande.mode !== 'same-origin') return 'reseau';
  const adresse = new URL(demande.url);
  if (adresse.origin !== origine) return 'reseau';
  if (adresse.pathname.startsWith('/api/') || adresse.pathname.startsWith('/cdn-cgi/')) return 'reseau';
  return demande.mode === 'navigate' ? 'page' : 'fichier';
}
