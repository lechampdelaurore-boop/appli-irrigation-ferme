/**
 * Les notifications dans la rubrique « Alertes météo » des réglages (cahier
 * des charges, § 4.7 ; maquette version 17 ; D-035) : les recevoir sur cet
 * appareil, chacun de son côté (le navigateur demande l'accord de la
 * personne, appareil par appareil), la notification d'essai, et les heures
 * de silence, communes au téléphone et à l'ordinateur.
 */
import { useId } from 'preact/hooks';
import { nomDeCetAppareil } from '../donnees/appareil.ts';
import { useMagasin, useNotifications } from '../donnees/contexte.ts';
import type { EtatDesNotifications } from '../donnees/notifications.ts';
import { CLE_SILENCE, CLE_SILENCE_A, CLE_SILENCE_DE, estReglageValide, heuresDeSilence } from '../metier/reglages.ts';
import { Interrupteur } from './interrupteurs.tsx';

const ETATS: Readonly<Record<EtatDesNotifications, (ici: string) => string>> = {
  inconnu: () => 'Vérification en cours.',
  impossible: () => 'Ce navigateur ne peut pas recevoir les notifications de l’appli. Les bandeaux de la Météo restent visibles à l’ouverture.',
  bloquees: (ici) =>
    `Bloquées pour l’appli sur ${ici}. Pour les permettre, dans Chrome : l’icône à gauche de l’adresse, puis « Autorisations » ou « Paramètres du site », et autorisez les notifications. Appli installée sur l’écran d’accueil : réglages du téléphone, « Applications », « Arrosage », « Notifications ».`,
  eteintes: (ici) => `Éteintes sur ${ici}. Une fois allumées, les alertes arrivent même appli fermée, comme un message.`,
  allumees: (ici) => `Allumées sur ${ici} : les alertes arrivent même appli fermée.`,
};

/** Recevoir les notifications sur cet appareil, les essayer, ne plus les recevoir. */
export function SousRubriqueNotifications() {
  const notifications = useNotifications();
  const ici = nomDeCetAppareil() === 'téléphone' ? 'ce téléphone' : 'cet ordinateur';
  const { etat, occupe, message } = notifications;
  const statut = occupe ? 'Un instant…' : message;
  return (
    <div class="sous-rubrique" role="group" aria-label={`Notifications sur ${ici}`}>
      <p class="pile-serree">
        <b>{`Notifications sur ${ici}`}</b>
        <span class="sous">{ETATS[etat](ici)}</span>
      </p>
      {(etat === 'eteintes' || etat === 'inconnu') && (
        <button type="button" class="bouton principal" disabled={occupe || etat === 'inconnu'} onClick={() => void notifications.allumer()}>
          {`Recevoir les notifications sur ${ici}`}
        </button>
      )}
      {etat === 'allumees' && (
        <div class="rangee-boutons">
          <button type="button" class="bouton contour" disabled={occupe} onClick={() => void notifications.essayer()}>
            Envoyer une notification d’essai
          </button>
          <button type="button" class="bouton contour" disabled={occupe} onClick={() => void notifications.eteindre()}>
            Ne plus les recevoir ici
          </button>
        </div>
      )}
      {statut && (
        <p class="statut" role="status">
          {statut}
        </p>
      )}
    </div>
  );
}

/** Les heures de silence (§ 4.7, maquette) : facultatives, éteintes au départ. */
export function SousRubriqueSilence() {
  const magasin = useMagasin();
  const silence = heuresDeSilence((cle) => magasin.valeur('reglages', cle));
  const idDe = useId();
  const idA = useId();
  const garder = (cle: string, valeur: string) => {
    if (estReglageValide(cle, valeur)) void magasin.modifier('reglages', cle, valeur);
  };
  return (
    <div class="sous-rubrique" role="group" aria-label="Heures de silence">
      <Interrupteur
        cle={CLE_SILENCE}
        nom="Heures de silence"
        allume="Allumées. Pendant ces heures, pas de notification : elles partent à la fin du silence, et le bandeau reste visible dans l’appli."
        eteint="Éteintes. Facultatif : pendant ces heures, pas de notification ; le bandeau reste visible dans l’appli."
      />
      {silence.allumees && (
        <div class="periode-choisie">
          <div class="champ">
            <label for={idDe}>De</label>
            <input id={idDe} type="time" required value={silence.de} onChange={(evenement) => garder(CLE_SILENCE_DE, evenement.currentTarget.value)} />
          </div>
          <div class="champ">
            <label for={idA}>À</label>
            <input id={idA} type="time" required value={silence.a} onChange={(evenement) => garder(CLE_SILENCE_A, evenement.currentTarget.value)} />
          </div>
        </div>
      )}
    </div>
  );
}
