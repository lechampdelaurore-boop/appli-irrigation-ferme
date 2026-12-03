/**
 * Le cadre de l'appli (cahier des charges, § 6 et § 7 ter ; maquette version
 * 17) : trois onglets, en bas sur le téléphone et à gauche sur l'ordinateur,
 * les réglages derrière l'engrenage, et le gros bouton « Irriguer
 * maintenant » (§ 4.2), au-dessus des onglets sur le téléphone, dans le menu
 * sur l'ordinateur. Les minuteurs en cours restent en vue sous la barre du
 * haut des onglets ; la fin d'un arrosage se montre sur tous les écrans.
 */
import './appli.css';
import { useEffect, useState } from 'preact/hooks';
import { useMagasin } from './donnees/contexte.ts';
import { FeuilleApresArrosage, MontrerFeuilleContexte, useRetourDeLaPasserelle, type FeuilleDArrosage } from './ecrans/arrosage.tsx';
import { EcranBilan } from './ecrans/bilan.tsx';
import { EcranCompteurs } from './ecrans/compteurs.tsx';
import { SuiviDesFins } from './ecrans/fin-arrosage.tsx';
import { EcranIrriguer } from './ecrans/irriguer.tsx';
import { EcranMeteo } from './ecrans/meteo.tsx';
import { BandeauDesMinuteurs } from './ecrans/minuteurs.tsx';
import { EcranReglages } from './ecrans/reglages.tsx';
import { EcranSemaine } from './ecrans/semaine.tsx';
import { useRepriseDeLaSemaine } from './ecrans/semaine-suivante.tsx';
import { BandeauConnexion, BandeauRemplacements, PastilleHorsReseau } from './ecrans/synchro.tsx';
import { Icone, type NomIcone } from './icones.tsx';
import { capitale, ecrireHeure, ecrireJour } from './metier/dates.ts';
import { MILLISECONDES_PAR_MINUTE } from './metier/temps.ts';
import { ADRESSES, ONGLETS, useNavigation, type Ecran, type Onglet } from './navigation.ts';

const ICONES: Readonly<Record<Onglet, NomIcone>> = { meteo: 'meteo', semaine: 'semaine', compteurs: 'compteurs' };

/** Les écrans en pleine page : leur titre et « Retour » dans la barre du haut, sans les onglets du bas. */
const PLEINES_PAGES: Partial<Readonly<Record<Ecran, string>>> = { reglages: 'Réglages', irriguer: 'Irriguer maintenant', bilan: 'Bilan de saison' };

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

/** « Irriguer maintenant » : un lien vers sa page, à l'allure d'un gros bouton (maquette). */
function LienIrriguer({ actuel, aller }: { actuel: Ecran; aller: (e: Ecran) => void }) {
  return (
    <a
      class="bouton principal grand"
      href={ADRESSES.irriguer}
      aria-current={actuel === 'irriguer' ? 'page' : undefined}
      onClick={(evenement) => {
        evenement.preventDefault();
        aller('irriguer');
      }}
    >
      <Icone nom="goutte" />
      Irriguer maintenant
    </a>
  );
}

export function Appli() {
  const magasin = useMagasin();
  const { ecran, aller, revenir, revenirSurPlace } = useNavigation();
  const maintenant = useMaintenant();
  const [feuille, setFeuille] = useState<FeuilleDArrosage | null>(null);
  useRetourDeLaPasserelle(setFeuille);
  // Le lundi à 0 h, la semaine qui commence, si elle n'est qu'un aperçu de reprise, est enregistrée (§ 4.5 bis).
  useRepriseDeLaSemaine(maintenant);
  const titrePleinePage = PLEINES_PAGES[ecran];

  return (
    <MontrerFeuilleContexte.Provider value={setFeuille}>
      <div class={titrePleinePage ? 'cadre cadre-reglages' : 'cadre'}>
        <nav class="cote" aria-label="Pages">
          <p class="cote-nom">Irrigation</p>
          {ONGLETS.map((o) => (
            <LienOnglet key={o.ecran} {...o} actuel={ecran} aller={aller} classe="onglet-cote" />
          ))}
          <span class="cote-espace" />
          <LienIrriguer actuel={ecran} aller={aller} />
          <a
            class="onglet-cote"
            href={ADRESSES.reglages}
            aria-current={ecran === 'reglages' ? 'page' : undefined}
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
          <div class="tete">
            <header class="haut">
              {titrePleinePage ? (
                <>
                  <button type="button" class="bouton-icone" aria-label="Retour" onClick={revenir}>
                    <Icone nom="retour" />
                  </button>
                  <h1 class="haut-titre">{titrePleinePage}</h1>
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
            {!titrePleinePage && <BandeauDesMinuteurs />}
          </div>

          {magasin.erreur && (
            <p class="bandeau danger" role="alert">
              {magasin.erreur}
            </p>
          )}

          <main class={ecran === 'meteo' || ecran === 'semaine' ? 'page page-large' : 'page'}>
            <BandeauConnexion />
            <BandeauRemplacements />
            {ecran === 'meteo' && (
              <EcranMeteo maintenant={maintenant} ouvrirReglages={() => aller('reglages')} ouvrirReglage={(ancre) => aller('reglages', ancre)} ouvrirSemaine={() => aller('semaine')} />
            )}
            {ecran === 'semaine' && <EcranSemaine ouvrirBilan={() => aller('bilan')} />}
            {ecran === 'compteurs' && <EcranCompteurs />}
            {ecran === 'reglages' && <EcranReglages />}
            {ecran === 'irriguer' && <EcranIrriguer revenir={revenirSurPlace} />}
            {ecran === 'bilan' && <EcranBilan maintenant={maintenant} />}
          </main>
        </div>

        {!titrePleinePage && (
          <div class="pied">
            <div class="pied-irriguer">
              <LienIrriguer actuel={ecran} aller={aller} />
            </div>
            <nav class="bas" aria-label="Pages">
              {ONGLETS.map((o) => (
                <LienOnglet key={o.ecran} {...o} actuel={ecran} aller={aller} classe="onglet-bas" />
              ))}
            </nav>
          </div>
        )}

        <SuiviDesFins />
        {feuille && <FeuilleApresArrosage feuille={feuille} fermer={() => setFeuille(null)} />}
      </div>
    </MontrerFeuilleContexte.Provider>
  );
}
