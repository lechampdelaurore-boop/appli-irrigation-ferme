import { render } from 'preact';
import './styles/jetons.css';
import './styles/polices.css';
import './styles/base.css';
import { Appli } from './appli.tsx';
import { nomDeCetAppareil } from './donnees/appareil.ts';
import { MagasinContexte, MeteoContexte, NotificationsContexte, SynchroContexte } from './donnees/contexte.ts';
import { ouvrirIndexedDB } from './donnees/indexeddb.ts';
import { Magasin, persistanceEnMemoire, type Persistance } from './donnees/magasin.ts';
import { LecteurMeteo } from './donnees/meteo.ts';
import { navigateurDe, Notifications } from './donnees/notifications.ts';
import { Synchro } from './donnees/synchro.ts';
import { transportDesNotifications, transportHttp } from './donnees/transport.ts';
import { inscrireLeServiceWorker } from './hors-reseau/inscription.ts';

const racine = document.getElementById('appli');
if (!racine) throw new Error('Point d’ancrage #appli introuvable dans index.html');
const ancrage = racine;

/**
 * Ouvre la copie des données de l'appareil, puis l'écran. Sans base dans
 * l'appareil (cas qui ne devrait pas arriver dans Chrome), l'appli tourne en
 * mémoire et le dit en rouge : rien ne serait gardé à la fermeture.
 */
async function demarrer(): Promise<void> {
  let persistance: Persistance;
  let erreur: string | null = null;
  try {
    persistance = await ouvrirIndexedDB();
  } catch {
    persistance = persistanceEnMemoire();
    erreur = 'Cet appareil refuse de garder les données de l’appli : vos saisies seront perdues à la fermeture de la page.';
  }
  const magasin = await Magasin.ouvrir(persistance, nomDeCetAppareil());
  magasin.erreur = erreur;
  // Demande au navigateur de ne jamais effacer ces données pour faire de la place (§ 7, règle a).
  void navigator.storage?.persist?.().catch(() => undefined);
  const synchro = new Synchro(magasin, transportHttp());
  const meteo = new LecteurMeteo(magasin);
  const notifications = new Notifications(navigateurDe(window), transportDesNotifications());
  render(
    <MagasinContexte.Provider value={magasin}>
      <SynchroContexte.Provider value={synchro}>
        <MeteoContexte.Provider value={meteo}>
          <NotificationsContexte.Provider value={notifications}>
            <Appli />
          </NotificationsContexte.Provider>
        </MeteoContexte.Provider>
      </SynchroContexte.Provider>
    </MagasinContexte.Provider>,
    ancrage,
  );
  // Repère de mesure : l'appli est à l'écran (§ 7 quinquies, « ouverture sans réseau ≤ 1 s »).
  performance.mark('appli-affichee');
  // En arrière-plan, après le premier affichage : l'écran n'attend jamais le réseau (§ 7 quinquies).
  synchro.brancher(window);
  // La météo est lue par l'appareil lui-même, chez Open-Meteo (§ 4.1), elle aussi en arrière-plan.
  meteo.brancher(window);
  // Les fichiers de l'appli gardés dans l'appareil, pour l'ouvrir sans réseau (src/hors-reseau/) ;
  // puis les notifications de cet appareil, que le service worker montre (D-035).
  const inscription = import.meta.env.PROD ? inscrireLeServiceWorker(window) : Promise.resolve();
  void inscription.then(() => notifications.brancher(window));
}

void demarrer();
