/**
 * Ce qui fait vivre les minuteurs à l'écran (cahier des charges, § 4.2) : un
 * redessin chaque seconde tant qu'un minuteur tourne, et au retour sur
 * l'appli ; l'écran gardé allumé pendant un minuteur sans passerelle
 * (étage B). Le temps qui reste se calcule toujours d'après l'heure de fin
 * (src/metier/arrosages.ts) : un redessin manqué, quand Chrome endort la
 * page, ne fausse rien.
 */
import { useEffect, useState } from 'preact/hooks';
import { MILLISECONDES_PAR_SECONDE } from '../metier/temps.ts';

/** Redessine le composant chaque seconde tant que `actif`, et à chaque retour sur l'appli. */
export function useTicTac(actif: boolean): void {
  const [, setTic] = useState(0);
  useEffect(() => {
    const tic = () => setTic((n) => n + 1);
    document.addEventListener('visibilitychange', tic);
    const minuterie = actif ? setInterval(tic, MILLISECONDES_PAR_SECONDE) : null;
    return () => {
      document.removeEventListener('visibilitychange', tic);
      if (minuterie !== null) clearInterval(minuterie);
    };
  }, [actif]);
}

/**
 * Garde l'écran allumé tant que `actif` et que l'appli est à l'écran (§ 4.2,
 * étage B : « écran maintenu allumé pendant un minuteur »). Chrome rend la
 * main quand la page est cachée : la demande est refaite au retour.
 */
export function useEcranAllume(actif: boolean): void {
  useEffect(() => {
    if (!actif || !('wakeLock' in navigator)) return;
    let verrou: WakeLockSentinel | null = null;
    let fini = false;
    const demander = () => {
      if (fini || verrou || document.visibilityState !== 'visible') return;
      navigator.wakeLock
        .request('screen')
        .then((v) => {
          if (fini) {
            void v.release();
            return;
          }
          verrou = v;
          v.addEventListener('release', () => {
            verrou = null;
          });
        })
        .catch(() => undefined);
    };
    demander();
    document.addEventListener('visibilitychange', demander);
    return () => {
      fini = true;
      document.removeEventListener('visibilitychange', demander);
      void verrou?.release();
    };
  }, [actif]);
}
