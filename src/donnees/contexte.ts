/** Le magasin de l'appareil, accessible à tout l'écran ; chaque changement redessine ce qui le lit. */
import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Magasin } from './magasin.ts';
import { valeurDuReglage, type ValeurReglage } from '../metier/reglages.ts';

export const MagasinContexte = createContext<Magasin | null>(null);

export function useMagasin(): Magasin {
  const magasin = useContext(MagasinContexte);
  if (!magasin) throw new Error('Magasin absent : l’appli doit être ouverte par main.tsx');
  const [, setVersion] = useState(magasin.version);
  useEffect(() => magasin.ecouter(() => setVersion(magasin.version)), [magasin]);
  return magasin;
}

/** La valeur d'un réglage, enregistrée ou de départ. */
export function lireReglage(magasin: Magasin, cle: string): ValeurReglage {
  return valeurDuReglage(cle, (c) => magasin.valeur('reglages', c));
}
