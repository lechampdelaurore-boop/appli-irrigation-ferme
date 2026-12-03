/**
 * Les écrans de l'appli et leurs adresses (cahier des charges, § 6) : trois
 * onglets, Météo (l'accueil), Semaine et Compteurs, les réglages derrière
 * l'engrenage, « Irriguer maintenant » (§ 4.2) et le bilan de saison, ouvert
 * depuis la Semaine (§ 4.9, D-029). Chaque écran a son adresse, pour que le
 * bouton « retour » du téléphone ramène à l'écran précédent.
 */
import { useCallback, useEffect, useState } from 'preact/hooks';

export type Onglet = 'meteo' | 'semaine' | 'compteurs';
export type Ecran = Onglet | 'reglages' | 'irriguer' | 'bilan';

export const ONGLETS: readonly { ecran: Onglet; titre: string }[] = [
  { ecran: 'meteo', titre: 'Météo' },
  { ecran: 'semaine', titre: 'Semaine' },
  { ecran: 'compteurs', titre: 'Compteurs' },
];

export const ADRESSES: Readonly<Record<Ecran, string>> = {
  meteo: '/',
  semaine: '/semaine',
  compteurs: '/compteurs',
  reglages: '/reglages',
  irriguer: '/irriguer',
  bilan: '/bilan',
};

/** L'écran d'une adresse ; une adresse inconnue ouvre l'accueil. */
export function ecranDeLAdresse(chemin: string): Ecran {
  const sansBarreFinale = chemin.length > 1 ? chemin.replace(/\/+$/, '') : chemin;
  const trouve = (Object.entries(ADRESSES) as [Ecran, string][]).find(([, adresse]) => adresse === sansBarreFinale);
  return trouve ? trouve[0] : 'meteo';
}

/**
 * Marque des pas d'historique posés par l'appli : « retour » peut alors y
 * revenir. `page` dit quelle page les a posés : rechargée, l'appli est une
 * autre page.
 */
const ETAT_APPLI = { appli: true, page: crypto.randomUUID() };

export function useNavigation() {
  const [ecran, setEcran] = useState<Ecran>(() => ecranDeLAdresse(location.pathname));

  useEffect(() => {
    const suivre = () => setEcran(ecranDeLAdresse(location.pathname));
    addEventListener('popstate', suivre);
    return () => removeEventListener('popstate', suivre);
  }, []);

  /**
   * Ouvre un écran ; avec `ancre`, à une rubrique précise (« /reglages#alertes-gel »),
   * que l'écran fait venir en vue (src/ecrans/reglages-alertes.tsx).
   */
  const aller = useCallback((cible: Ecran, ancre?: string) => {
    const adresse = ancre ? `${ADRESSES[cible]}#${ancre}` : ADRESSES[cible];
    if (adresse !== `${location.pathname}${location.hash}`) history.pushState(ETAT_APPLI, '', adresse);
    setEcran(cible);
    scrollTo(0, 0);
  }, []);

  /** Revenir à l'écran précédent de l'appli, sinon à l'accueil. */
  const revenir = useCallback(() => {
    if ((history.state as typeof ETAT_APPLI | null)?.appli) {
      history.back();
      return;
    }
    history.replaceState(null, '', ADRESSES.meteo);
    setEcran('meteo');
  }, []);

  /**
   * Revenir à l'écran précédent sans quitter la page, puis seulement après,
   * continuer : « retour » attendu jusqu'au bout quand le pas précédent a été
   * posé par cette page ; sinon (page rechargée entre-temps), l'accueil à la
   * place de l'écran actuel. Rien ne vient alors couper l'appel de la
   * passerelle qui suit un départ (D-023).
   */
  const revenirSurPlace = useCallback(
    () =>
      new Promise<void>((fini) => {
        if ((history.state as Partial<typeof ETAT_APPLI> | null)?.page === ETAT_APPLI.page) {
          addEventListener('popstate', () => fini(), { once: true });
          history.back();
          return;
        }
        history.replaceState(null, '', ADRESSES.meteo);
        setEcran('meteo');
        scrollTo(0, 0);
        fini();
      }),
    [],
  );

  return { ecran, aller, revenir, revenirSurPlace };
}
