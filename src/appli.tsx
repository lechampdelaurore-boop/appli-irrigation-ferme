/**
 * Le cadre de l'appli (cahier des charges, § 6 et § 7 ter ; maquette version
 * 17) : trois onglets, en bas sur le téléphone et à gauche sur l'ordinateur,
 * et les réglages derrière l'engrenage.
 */
import './appli.css';
import { useEffect, useState } from 'preact/hooks';
import { useMagasin } from './donnees/contexte.ts';
import { EcranCompteurs } from './ecrans/compteurs.tsx';
import { EcranMeteo } from './ecrans/meteo.tsx';
import { EcranSemaine } from './ecrans/onglets.tsx';
import { EcranReglages } from './ecrans/reglages.tsx';
import { BandeauConnexion, BandeauRemplacements, PastilleHorsReseau } from './ecrans/synchro.tsx';
import { Icone, type NomIcone } from './icones.tsx';
import { capitale, ecrireHeure, ecrireJour } from './metier/dates.ts';
import { MILLISECONDES_PAR_MINUTE } from './metier/temps.ts';
import { ADRESSES, ONGLETS, useNavigation, type Ecran, type Onglet } from './navigation.ts';

const ICONES: Readonly<Record<Onglet, NomIcone>> = { meteo: 'meteo', semaine: 'semaine', compteurs: 'compteurs' };

/** L'heure qu'il est, remise à jour chaque minute. */
function useMaintenant(): Date {
  const [maintenant, setMaintenant] = useState(() => new Date());
  useEffect(() => {
    const minuterie = setInterval(() => setMaintenant(new Date()), MILLISECONDES_PAR_MINUTE);
    return () => clearInterval(minuterie);
  }, []);
  return maintenant;
}

function LienOnglet({ ecran, titre, actuel, aller, classe }: { ecran: Onglet; titre: string; actuel: Ecran; aller: (e: Ecran) => void; classe: string }) {
  return (
    <a
      class={classe}
      href={ADRESSES[ecran]}
      aria-current={actuel === ecran ? 'page' : undefined}
      onClick={(evenement) => {
        evenement.preventDefault();
        aller(ecran);
      }}
    >
      <span class="onglet-icone">
        <Icone nom={ICONES[ecran]} />
      </span>
      {titre}
    </a>
  );
}

export function Appli() {
  const magasin = useMagasin();
  const { ecran, aller, revenir } = useNavigation();
  const maintenant = useMaintenant();
  const reglages = ecran === 'reglages';

  return (
    <div class={reglages ? 'cadre cadre-reglages' : 'cadre'}>
      <nav class="cote" aria-label="Pages">
        <p class="cote-nom">Irrigation</p>
        {ONGLETS.map((o) => (
          <LienOnglet key={o.ecran} {...o} actuel={ecran} aller={aller} classe="onglet-cote" />
        ))}
        <span class="cote-espace" />
        <a
          class="onglet-cote"
          href={ADRESSES.reglages}
          aria-current={reglages ? 'page' : undefined}
          onClick={(evenement) => {
            evenement.preventDefault();
            aller('reglages');
          }}
        >
          <span class="onglet-icone">
            <Icone nom="reglages" />
          </span>
          Réglages
        </a>
      </nav>

      <div class="colonne">
        <header class="haut">
          {reglages ? (
            <>
              <button type="button" class="bouton-icone" aria-label="Retour" onClick={revenir}>
                <Icone nom="retour" />
              </button>
              <h1 class="haut-titre">Réglages</h1>
              <PastilleHorsReseau />
            </>
          ) : (
            <>
              <p class="haut-titre">
                <span class="haut-telephone">
                  Irrigation
                  <small>{ecrireJour(maintenant)}</small>
                </span>
                <span class="haut-ordinateur">{`${capitale(ecrireJour(maintenant))}, ${ecrireHeure(maintenant)}`}</span>
              </p>
              <PastilleHorsReseau />
              <button type="button" class="bouton-icone haut-telephone" aria-label="Réglages" onClick={() => aller('reglages')}>
                <Icone nom="reglages" />
              </button>
            </>
          )}
        </header>

        {magasin.erreur && (
          <p class="bandeau danger" role="alert">
            {magasin.erreur}
          </p>
        )}

        <main class={ecran === 'meteo' ? 'page page-large' : 'page'}>
          <BandeauConnexion />
          <BandeauRemplacements />
          {ecran === 'meteo' && <EcranMeteo maintenant={maintenant} ouvrirReglages={() => aller('reglages')} />}
          {ecran === 'semaine' && <EcranSemaine />}
          {ecran === 'compteurs' && <EcranCompteurs />}
          {reglages && <EcranReglages />}
        </main>
      </div>

      {!reglages && (
        <nav class="bas" aria-label="Pages">
          {ONGLETS.map((o) => (
            <LienOnglet key={o.ecran} {...o} actuel={ecran} aller={aller} classe="onglet-bas" />
          ))}
        </nav>
      )}
    </div>
  );
}
