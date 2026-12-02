/**
 * Inscrit le service worker de l'appli (voir regles.ts et sw.ts) : le
 * navigateur garde alors les fichiers de l'appli dans l'appareil. À chaque
 * retour sur l'appli, une nouvelle version est cherchée ; installée en
 * arrière-plan, elle sert dès l'ouverture suivante. Un échec ne gêne rien :
 * l'appli marche, seulement pas encore sans réseau, et réessaie à la
 * prochaine ouverture.
 */
export const ADRESSE_DU_SERVICE_WORKER = '/sw.js';

/** Ce que l'inscription utilise de la fenêtre du navigateur. */
interface Fenetre {
  readonly navigator: { readonly serviceWorker?: { register(adresse: string): Promise<{ update(): Promise<unknown> }> } };
  readonly document: { readonly visibilityState: string; addEventListener(type: 'visibilitychange', ecouteur: () => void): void };
}

export async function inscrireLeServiceWorker(fenetre: Fenetre): Promise<void> {
  const conteneur = fenetre.navigator.serviceWorker;
  if (!conteneur) return;
  let inscription: { update(): Promise<unknown> };
  try {
    inscription = await conteneur.register(ADRESSE_DU_SERVICE_WORKER);
  } catch {
    return;
  }
  fenetre.document.addEventListener('visibilitychange', () => {
    if (fenetre.document.visibilityState === 'visible') inscription.update().catch(() => undefined);
  });
}
