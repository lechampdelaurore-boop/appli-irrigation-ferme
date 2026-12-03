/**
 * Les alertes météo de la page Météo (cahier des charges, § 4.7 ; maquette
 * version 17 ; D-031) : en haut, le bandeau rouge « Alerte météo »
 * (aujourd'hui et les 3 jours suivants) et le bandeau jaune « À surveiller »
 * (du 4e au 7e jour) ; dans la carte d'aujourd'hui, « Alerte aujourd'hui ».
 * Chaque ligne ouvre le réglage de son alerte ; celle de la purge a son
 * bouton « Purgé ». Rien d'autre ne change : ce sont des informations.
 */
import { useState } from 'preact/hooks';
import { alertesDeLaLecture, noterLaPurge, type AlertesDuJour } from '../donnees/alertes.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import { ecrireAlerte, type AlerteMeteo } from '../metier/alertes.ts';
import type { LectureMeteo } from '../metier/meteo.ts';
import { ANCRES_DES_ALERTES } from './reglages-alertes.tsx';

export type Alertes = AlertesDuJour & {
  aujourdHui: string;
  ouvrirReglage: (ancre: string) => void;
  purger: (jourVise: string) => void;
  /** Ce que dit l'écran après « Purgé ». */
  message: string | null;
};

const AUCUNE: AlertesDuJour = { alertes: [], sansCultureCochee: false };

/** Les alertes de la dernière lecture, une seule fois pour le haut de la page et la carte d'aujourd'hui. */
export function useAlertes(lecture: LectureMeteo | null, aujourdHui: string, ouvrirReglage: (ancre: string) => void): Alertes {
  const magasin = useMagasin();
  const [message, setMessage] = useState<string | null>(null);
  const purger = (jourVise: string) =>
    void noterLaPurge(magasin, aujourdHui, jourVise).then(() =>
      setMessage('Rappel de purge éteint jusqu’au prochain épisode de froid. « Circuit remis en eau », dans les réglages, le rallume.'),
    );
  return { ...(lecture ? alertesDeLaLecture(magasin, lecture, aujourdHui) : AUCUNE), aujourdHui, ouvrirReglage, purger, message };
}

/** Une alerte : son texte, qui ouvre son réglage (« Régler »), et « Purgé » pour la purge. */
function LigneDAlerte({ alerte, alertes }: { alerte: AlerteMeteo; alertes: Alertes }) {
  return (
    <div class="ligne-d-alerte">
      <button type="button" class="texte-d-alerte" onClick={() => alertes.ouvrirReglage(ANCRES_DES_ALERTES[alerte.sorte])}>
        {`${ecrireAlerte(alerte, alertes.aujourdHui)} `}
        <u>Régler</u>
      </button>
      {alerte.sorte === 'purge' && (
        <button type="button" class="bouton contour" onClick={() => alertes.purger(alerte.jour)}>
          Purgé
        </button>
      )}
    </div>
  );
}

function Lignes({ liste, alertes }: { liste: readonly AlerteMeteo[]; alertes: Alertes }) {
  return (
    <>
      {liste.map((alerte) => (
        <LigneDAlerte key={`${alerte.sorte}/${alerte.jour}`} alerte={alerte} alertes={alertes} />
      ))}
    </>
  );
}

/** En haut de la page Météo : le bandeau rouge, le jaune, et ce que dit l'écran sans culture cochée. */
export function BandeauxDAlerte({ alertes }: { alertes: Alertes }) {
  const rouges = alertes.alertes.filter((a) => a.niveau === 'alerte');
  const jaunes = alertes.alertes.filter((a) => a.niveau === 'a-surveiller');
  return (
    <>
      {rouges.length > 0 && (
        <section class="bandeau alerte" aria-label="Alerte météo">
          <Icone nom="info" />
          <div class="pile">
            <p>
              <b>Alerte météo</b>
            </p>
            <Lignes liste={rouges} alertes={alertes} />
          </div>
        </section>
      )}
      {jaunes.length > 0 && (
        <section class="bandeau attention" aria-label="À surveiller">
          <Icone nom="semaine" />
          <div class="pile">
            <p>
              <b>À surveiller</b> (dans 4 à 7 jours, sans notification)
            </p>
            <Lignes liste={jaunes} alertes={alertes} />
          </div>
        </section>
      )}
      {alertes.sansCultureCochee && (
        <p class="sous">
          {'Gel des cultures : aucune culture cochée, donc aucune alerte. '}
          <button type="button" class="bouton-lien" onClick={() => alertes.ouvrirReglage(ANCRES_DES_ALERTES.gel)}>
            Cocher mes cultures en place
          </button>
        </p>
      )}
      {alertes.message && (
        <p class="statut" role="status">
          {alertes.message}
        </p>
      )}
    </>
  );
}

/** Dans la carte d'aujourd'hui : les alertes du jour même (maquette). */
export function AlerteDuJour({ alertes }: { alertes: Alertes }) {
  const duJour = alertes.alertes.filter((a) => a.jour === alertes.aujourdHui);
  if (duJour.length === 0) return null;
  return (
    <div class="bandeau alerte">
      <Icone nom="info" />
      <div class="pile">
        <p>
          <b>Alerte aujourd’hui</b>
        </p>
        <Lignes liste={duJour} alertes={alertes} />
      </div>
    </div>
  );
}
