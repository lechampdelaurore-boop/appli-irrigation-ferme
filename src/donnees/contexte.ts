/**
 * Le magasin de l'appareil, la synchronisation, la lecture de la météo et
 * les notifications de cet appareil, accessibles à tout l'écran ; chaque
 * changement redessine ce qui les lit.
 */
import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Magasin } from './magasin.ts';
import type { LecteurMeteo } from './meteo.ts';
import type { Notifications } from './notifications.ts';
import type { Synchro } from './synchro.ts';
import { valeurDuReglage, type ValeurReglage } from '../metier/reglages.ts';

export const MagasinContexte = createContext<Magasin | null>(null);
export const SynchroContexte = createContext<Synchro | null>(null);
export const MeteoContexte = createContext<LecteurMeteo | null>(null);
export const NotificationsContexte = createContext<Notifications | null>(null);

/** Ce qui prévient de ses changements et les compte. */
interface Source {
  readonly version: number;
  ecouter(abonne: () => void): () => void;
}

/**
 * Redessine le composant à chaque changement de la source. L'écoute ne
 * commence qu'après l'affichage : un changement survenu entre-temps (un
 * échange avec le serveur très rapide, au démarrage) se voit à la version,
 * et redessine aussitôt.
 */
function useSuivre(source: Source): void {
  const [, setVersion] = useState(source.version);
  useEffect(() => {
    const suivre = () => setVersion(source.version);
    const arreter = source.ecouter(suivre);
    suivre();
    return arreter;
  }, [source]);
}

export function useMagasin(): Magasin {
  const magasin = useContext(MagasinContexte);
  if (!magasin) throw new Error('Magasin absent : l’appli doit être ouverte par main.tsx');
  useSuivre(magasin);
  return magasin;
}

/** La valeur d'un réglage, enregistrée ou de départ. */
export function lireReglage(magasin: Magasin, cle: string): ValeurReglage {
  return valeurDuReglage(cle, (c) => magasin.valeur('reglages', c));
}

export function useSynchro(): Synchro {
  const synchro = useContext(SynchroContexte);
  if (!synchro) throw new Error('Synchronisation absente : l’appli doit être ouverte par main.tsx');
  useSuivre(synchro);
  return synchro;
}

export function useMeteo(): LecteurMeteo {
  const meteo = useContext(MeteoContexte);
  if (!meteo) throw new Error('Lecture de la météo absente : l’appli doit être ouverte par main.tsx');
  useSuivre(meteo);
  return meteo;
}

export function useNotifications(): Notifications {
  const notifications = useContext(NotificationsContexte);
  if (!notifications) throw new Error('Notifications absentes : l’appli doit être ouverte par main.tsx');
  useSuivre(notifications);
  return notifications;
}
