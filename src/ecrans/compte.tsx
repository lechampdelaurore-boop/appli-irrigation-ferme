/**
 * La carte « Compte » des réglages (maquette version 17 ; cahier des charges,
 * § 7 quater : « vous pouvez « Fermer la session » depuis les réglages »).
 * Les saisies en attente partent d'abord ; celles qui ne peuvent pas partir
 * restent dans l'appareil et partiront après la reconnexion (§ 7, règle a).
 */
import { useState } from 'preact/hooks';
import { adresseDeFermeture } from '../donnees/connexion.ts';
import { useSynchro } from '../donnees/contexte.ts';

type Etat = 'repos' | 'fermeture' | 'hors-reseau';

export function CarteCompte() {
  const synchro = useSynchro();
  const [etat, setEtat] = useState<Etat>('repos');

  async function fermer() {
    setEtat('fermeture');
    await synchro.synchroniser();
    // Sans réseau, la page de Cloudflare qui ferme la session est hors d'atteinte.
    if (synchro.etat === 'hors-reseau') {
      setEtat('hors-reseau');
      return;
    }
    window.location.assign(adresseDeFermeture(window.location.origin));
  }

  return (
    <section class="bloc" aria-labelledby="titre-compte">
      <h2 id="titre-compte">Compte</h2>
      <p class="sous">Connecté sur ce téléphone et sur l’ordinateur, mêmes données. La connexion dure un mois.</p>
      <button type="button" class="bouton contour plein" disabled={etat === 'fermeture'} onClick={() => void fermer()}>
        Fermer la session
      </button>
      <p class="sous">Il faudra un nouveau code reçu par courriel pour revenir, ici comme sur le module d’irrigation. Vos données restent dans cet appareil.</p>
      {etat === 'fermeture' && <p role="status">Fermeture de la session…</p>}
      {etat === 'hors-reseau' && <p role="status">Hors réseau : fermer la session demande le réseau. Réessayez une fois le réseau revenu.</p>}
    </section>
  );
}
