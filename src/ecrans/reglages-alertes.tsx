/**
 * La rubrique « Alertes météo » des réglages (cahier des charges, § 4.7 ;
 * maquette version 17 ; D-031) : le gel des cultures (« Mes cultures en
 * place » et le curseur de microclimat), la purge du circuit d'eau (son
 * seuil, et « Circuit remis en eau » après « Purgé »), les rafales de
 * vent, éteintes tant qu'un seuil n'est pas confirmé, et l'orage, allumé
 * au départ (D-042). Une ligne du bandeau
 * de la Météo ouvre directement la sous-rubrique de son alerte
 * (« /reglages#alertes-gel »). Les notifications de cet appareil et les
 * heures de silence sont dans reglages-notifications.tsx (D-035).
 */
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { purgeNotee, remettreEnEau } from '../donnees/alertes.ts';
import { lireReglage, useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import { CULTURES_GEL, CULTURES_SANS_SEUIL, ecrireTemperature, MICROCLIMAT_C, RAFALES_KM_H, seuilDAlerte, type AlerteMeteo } from '../metier/alertes.ts';
import { ecrireJourEtDate } from '../metier/calendrier.ts';
import { ecrireNombre, lireNombre, pluriel } from '../metier/nombres.ts';
import {
  CLE_ALERTE_GEL,
  CLE_ALERTE_ORAGE,
  CLE_ALERTE_PURGE,
  CLE_MICROCLIMAT,
  CLE_SEUIL_PURGE,
  CLE_SEUIL_RAFALES,
  cleCulture,
  estReglageValide,
  messageDeRefus,
  REGLAGES,
  reglagesDesAlertes,
  type DefinitionNombre,
} from '../metier/reglages.ts';
import { useChampNombre } from './champ-nombre.tsx';
import { Interrupteur } from './interrupteurs.tsx';
import { SousRubriqueNotifications, SousRubriqueSilence } from './reglages-notifications.tsx';

const COLLECTION = 'reglages';

/** La sous-rubrique de chaque alerte, que sa ligne du bandeau de la Météo ouvre. */
export const ANCRES_DES_ALERTES: Readonly<Record<AlerteMeteo['sorte'], string>> = { gel: 'alertes-gel', purge: 'alertes-purge', rafales: 'alertes-rafales', orage: 'alertes-orage' };

const estVisee = (ancre: string) => location.hash === `#${ancre}`;

/** La sous-rubrique `ancre`, si l'adresse la nomme, vient en vue à l'ouverture des réglages, et reçoit le focus. */
function useVenirEnVue(ancre: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!estVisee(ancre)) return;
    ref.current?.scrollIntoView({ block: 'start' });
    ref.current?.focus({ preventScroll: true });
  }, [ancre]);
  return ref;
}

function SousRubriqueGel() {
  const magasin = useMagasin();
  const reglages = reglagesDesAlertes((cle) => lireReglage(magasin, cle));
  const ref = useVenirEnVue(ANCRES_DES_ALERTES.gel);
  // Ouverte d'office quand on vient du bandeau de la Météo, pour cocher tout de suite (maquette).
  const [ouverte, setOuverte] = useState(() => estVisee(ANCRES_DES_ALERTES.gel));
  // Le curseur en cours de glissement : les seuils suivent, le réglage n'est gardé qu'au lâcher.
  const [microEnCours, setMicroEnCours] = useState<number | null>(null);
  const micro = microEnCours ?? reglages.microclimatC;
  const cochees = CULTURES_GEL.filter((c) => reglages.cultures.has(c.cle)).length;
  const idListe = useId();
  const idMicro = useId();
  const idNoteMicro = useId();
  const garderMicro = (valeur: number) => {
    setMicroEnCours(null);
    if (valeur !== reglages.microclimatC && estReglageValide(CLE_MICROCLIMAT, valeur)) void magasin.modifier(COLLECTION, CLE_MICROCLIMAT, valeur);
  };
  return (
    <div ref={ref} id={ANCRES_DES_ALERTES.gel} class="sous-rubrique" tabIndex={-1} role="group" aria-label="Gel des cultures">
      <Interrupteur
        cle={CLE_ALERTE_GEL}
        nom="Gel des cultures"
        allume={cochees === 0 ? 'Allumée. Aucune culture cochée : rien ne prévient.' : `Allumée. ${pluriel(cochees, 'culture cochée', 'cultures cochées')}.`}
        eteint="Éteinte. Aucune alerte de gel des cultures."
      />
      <button type="button" class="replie" aria-expanded={ouverte} aria-controls={idListe} onClick={() => setOuverte(!ouverte)}>
        <span>{`Mes cultures en place (${cochees} sur ${CULTURES_GEL.length})`}</span>
        <Icone nom="ouvrir" />
      </button>
      {ouverte && (
        <div id={idListe} class="pile">
          <p class="sous">
            Cochez ce qui est en place en ce moment. Seuils repris du module, non modifiables ici : l’alerte part quand la minimale prévue est inférieure ou égale au seuil.
          </p>
          <div class="liste-cultures">
            {CULTURES_GEL.map((culture) => (
              <label key={culture.cle} class="case">
                <input
                  type="checkbox"
                  checked={reglages.cultures.has(culture.cle)}
                  onChange={(evenement) => void magasin.modifier(COLLECTION, cleCulture(culture), evenement.currentTarget.checked)}
                />
                <span class="etire">{culture.nom}</span>
                <span class="sous">{`alerte si ≤ ${ecrireTemperature(seuilDAlerte(culture, micro))}`}</span>
              </label>
            ))}
          </div>
          <p class="sous">{`Sans seuil de gel connu dans le module, donc jamais d’alerte : ${CULTURES_SANS_SEUIL.join(', ')}.`}</p>
        </div>
      )}
      <div class="champ">
        <label for={idMicro}>
          Microclimat de votre parcelle : <b>{ecrireTemperature(micro)}</b> ajouté aux seuils
        </label>
        <input
          id={idMicro}
          type="range"
          min={MICROCLIMAT_C.min}
          max={MICROCLIMAT_C.max}
          step={MICROCLIMAT_C.pas}
          value={micro}
          aria-valuetext={ecrireTemperature(micro)}
          aria-describedby={idNoteMicro}
          onInput={(evenement) => setMicroEnCours(Number(evenement.currentTarget.value))}
          onChange={(evenement) => garderMicro(Number(evenement.currentTarget.value))}
        />
        <p id={idNoteMicro} class="sous">
          Plus haut si votre parcelle est plus froide que la prévision. 0 par défaut.
        </p>
      </div>
    </div>
  );
}

function SousRubriquePurge() {
  const magasin = useMagasin();
  const ref = useVenirEnVue(ANCRES_DES_ALERTES.purge);
  const champ = useChampNombre(CLE_SEUIL_PURGE);
  const idSeuil = useId();
  const purge = purgeNotee(magasin);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div ref={ref} id={ANCRES_DES_ALERTES.purge} class="sous-rubrique" tabIndex={-1} role="group" aria-label="Purge du circuit d’eau">
      <Interrupteur cle={CLE_ALERTE_PURGE} nom="Purge du circuit d’eau" allume="Allumé. Sans rapport avec les cultures." eteint="Éteint. Aucun rappel de purge, même par grand froid." />
      <div class="champ">
        <label for={idSeuil}>Rappel si la minimale prévue est ≤ (°C)</label>
        <input id={idSeuil} class="champ-chiffre" {...champ.proprietes} />
        {champ.message}
        <p class="sous">5 °C par défaut, par précaution.</p>
      </div>
      {purge ? (
        <div class="bandeau fait">
          <Icone nom="coche" />
          <div class="pile">
            <p>
              <b>{`Circuit purgé le ${ecrireJourEtDate(purge.le)}.`}</b> Le rappel est éteint jusqu’au prochain épisode de froid, ou jusqu’à la remise en eau.
            </p>
            <button
              type="button"
              class="bouton contour"
              onClick={() => void remettreEnEau(magasin).then(() => setMessage(lireReglage(magasin, CLE_ALERTE_PURGE) === true ? 'Rappel de purge rallumé.' : 'Circuit noté remis en eau.'))}
            >
              Circuit remis en eau : rallumer le rappel
            </button>
          </div>
        </div>
      ) : (
        <p class="sous">Le bouton « Purgé » du bandeau de la Météo éteint le rappel jusqu’au prochain épisode de froid.</p>
      )}
      {message && (
        <p class="statut" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

const DEFINITION_RAFALES = REGLAGES.get(CLE_SEUIL_RAFALES) as DefinitionNombre;

function SousRubriqueRafales() {
  const magasin = useMagasin();
  const ref = useVenirEnVue(ANCRES_DES_ALERTES.rafales);
  const seuil = lireReglage(magasin, CLE_SEUIL_RAFALES) as number | null;
  // Le chiffre d'exemple est déjà écrit : il ne compte qu'une fois confirmé (§ 4.7).
  const [brouillon, setBrouillon] = useState(() => ecrireNombre(RAFALES_KM_H.exemple));
  const [refuse, setRefuse] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const idChamp = useId();
  const idRefus = useId();
  const confirmer = () => {
    const lecture = lireNombre(brouillon);
    const valeur = lecture.ok ? lecture.valeur : null;
    if (valeur === null || !estReglageValide(CLE_SEUIL_RAFALES, valeur)) {
      setRefuse(true);
      return;
    }
    setRefuse(false);
    void magasin.modifier(COLLECTION, CLE_SEUIL_RAFALES, valeur).then(() => setMessage(`Alerte de rafales allumée à ${ecrireNombre(valeur, 1)} km/h.`));
  };
  const eteindre = (ancien: number) => {
    setBrouillon(ecrireNombre(ancien, 1));
    void magasin.modifier(COLLECTION, CLE_SEUIL_RAFALES, null).then(() => setMessage('Alerte de rafales éteinte.'));
  };
  return (
    <div ref={ref} id={ANCRES_DES_ALERTES.rafales} class="sous-rubrique" tabIndex={-1} role="group" aria-label="Rafales de vent">
      {seuil === null ? (
        <div class="pile-serree">
          <label for={idChamp}>
            <b>Rafales de vent</b> : alerte si la rafale prévue atteint (km/h)
          </label>
          <div class="rangee-boutons">
            <input
              id={idChamp}
              class="champ-chiffre large"
              inputMode="decimal"
              autoComplete="off"
              value={brouillon}
              aria-invalid={refuse}
              aria-describedby={refuse ? idRefus : undefined}
              onInput={(evenement) => setBrouillon(evenement.currentTarget.value)}
            />
            <button type="button" class="bouton principal" onClick={confirmer}>
              Confirmer ce seuil
            </button>
          </div>
          {refuse && (
            <p id={idRefus} class="refus" role="alert">
              {messageDeRefus(DEFINITION_RAFALES)}
            </p>
          )}
          <p class="sous">
            <b>Éteinte</b>
            {` tant que vous n’avez pas confirmé un seuil. ${ecrireNombre(RAFALES_KM_H.exemple)} km/h est un exemple, pas une recommandation.`}
          </p>
        </div>
      ) : (
        <div class="pile-serree">
          <p>
            <b>Rafales de vent</b> : alerte si la rafale prévue atteint
          </p>
          <div class="rangee-boutons">
            <b class="seuil-confirme">{`${ecrireNombre(seuil, 1)} km/h`}</b>
            <button type="button" class="bouton contour" onClick={() => eteindre(seuil)}>
              Éteindre
            </button>
          </div>
          <p class="sous">Allumée. Pour changer le chiffre, éteignez puis confirmez un nouveau seuil.</p>
        </div>
      )}
      {message && (
        <p class="statut" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

/** L'orage (D-042) : un interrupteur, allumé au départ ; la ligne du bandeau dit quoi faire. */
function SousRubriqueOrage() {
  const ref = useVenirEnVue(ANCRES_DES_ALERTES.orage);
  return (
    <div ref={ref} id={ANCRES_DES_ALERTES.orage} class="sous-rubrique" tabIndex={-1} role="group" aria-label="Orage">
      <Interrupteur
        cle={CLE_ALERTE_ORAGE}
        nom="Orage"
        allume="Allumée. Quand la prévision annonce un orage : débrancher la pompe d’irrigation et couper le disjoncteur de la pompe du forage."
        eteint="Éteinte. Aucune alerte d’orage."
      />
    </div>
  );
}

/** « Alertes météo » (§ 4.7, maquette) : les notifications de cet appareil, une sous-rubrique par alerte, puis les heures de silence. */
export function CarteAlertes() {
  return (
    <section class="bloc" aria-labelledby="titre-alertes">
      <h2 id="titre-alertes">Alertes météo</h2>
      <p class="sous">
        Des informations, pas des alarmes. Aujourd’hui et les 3 jours suivants : bandeau rouge en haut de la Météo et notification, même appli fermée ; du 4e au 7e jour :
        bandeau jaune « à surveiller », sans notification.
      </p>
      <SousRubriqueNotifications />
      <SousRubriqueGel />
      <SousRubriquePurge />
      <SousRubriqueRafales />
      <SousRubriqueOrage />
      <SousRubriqueSilence />
    </section>
  );
}
