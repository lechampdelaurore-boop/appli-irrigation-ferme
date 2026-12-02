/**
 * Le magasin de l'appareil et la synchronisation, accessibles à tout l'écran ;
 * chaque changement redessine ce qui les lit.
 */
import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Magasin } from './magasin.ts';
import type { Synchro } from './synchro.ts';
import { valeurDuReglage, type ValeurReglage } from '../metier/reglages.ts';

export const MagasinContexte = createContext<Magasin | null>(null);
export const SynchroContexte = createContext<Synchro | null>(null);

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
