/**
 * « Graphique de consommation » d'un compteur (cahier des charges, § 4.6 ;
 * maquette version 17 ; D-019) : replié au départ ; un simple graphique en
 * bâtons, sur une période réglable, un an par défaut ; le chiffre d'une
 * barre au toucher ; le tableau des mêmes chiffres ; les totaux par année
 * dessous. Les chiffres viennent de `src/metier/consommation.ts`.
 */
import { useId, useState } from 'preact/hooks';
import { Icone } from '../icones.tsx';
import { ajouterMois, jourDe } from '../metier/calendrier.ts';
import { ecrireM3, type ReleveCalcule } from '../metier/compteurs.ts';
import {
  calculerGraphique,
  ecrireConsommation,
  ecrireGraduation,
  ecrireLaBarre,
  ecrireLaPeriode,
  ecrireSansReleve,
  ecrireTotalAnnuel,
  etendueDeLaPeriode,
  etiquetteDeLaBarre,
  GRADUATIONS,
  nomDeLaBarre,
  pasDeLAxe,
  PERIODE_PAR_DEFAUT,
  PERIODES,
  totauxParAnnee,
  type CleDePeriode,
  type Etendue,
  type Graphique,
} from '../metier/consommation.ts';
import { jourEnChiffres } from '../metier/dates.ts';
import { INCONNU } from '../metier/nombres.ts';

/** Au plus 5 dates sous les barres d'une semaine (« 30/11 ») ; 6 noms de mois, ou 12 initiales. */
const DATES_MAX = 5;
const MOIS_MAX_EN_NOMS = 6;
const INITIALES_MAX = 12;
/** La période choisie, au départ : le mois en cours et les 11 d'avant, comme « 1 an ». */
const MOIS_AVANT_LA_PERIODE_CHOISIE = 11;
/** Une barre de consommation non nulle reste visible : 1 % de la hauteur au moins. */
const HAUTEUR_MIN_POURCENT = 1;
const POURCENT = 100;

function Barres({ graphique }: { graphique: Graphique }) {
  const [choisie, setChoisie] = useState<number | null>(null);
  const [tableau, setTableau] = useState(false);
  const { barres, pas, totalM3, moyenneM3ParJour } = graphique;
  const nombre = barres.length;
  const pasDesGraduations = pasDeLAxe(Math.max(0, ...barres.map((b) => b.m3 ?? 0)));
  const haut = pasDesGraduations * GRADUATIONS;
  const initiales = pas === 'mois' && nombre > MOIS_MAX_EN_NOMS;
  const maximum = pas === 'semaine' ? DATES_MAX : initiales ? INITIALES_MAX : MOIS_MAX_EN_NOMS;
  const uneSur = Math.ceil(nombre / maximum);
  const rang = choisie ?? nombre - 1;
  const barreChoisie = choisie === null ? undefined : barres[choisie];
  const decrire = (i: number) => {
    const barre = barres[i];
    return barre ? `${nomDeLaBarre(barre, pas)} : ${ecrireLaBarre(barre)}` : '';
  };

  /** La barre sous le doigt (ou la souris), d'après sa place dans la largeur du graphique. */
  function toucher(evenement: PointerEvent) {
    const zone = evenement.currentTarget as HTMLElement;
    const boite = zone.getBoundingClientRect();
    const i = Math.floor(((evenement.clientX - boite.left) / boite.width) * nombre);
    setChoisie(Math.min(nombre - 1, Math.max(0, i)));
  }

  function clavier(evenement: KeyboardEvent) {
    const pas1 = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 } as const;
    let suivant: number;
    if (evenement.key === 'Home') suivant = 0;
    else if (evenement.key === 'End') suivant = nombre - 1;
    else if (evenement.key in pas1) suivant = choisie === null ? nombre - 1 : choisie + pas1[evenement.key as keyof typeof pas1];
    else return;
    evenement.preventDefault();
    setChoisie(Math.min(nombre - 1, Math.max(0, suivant)));
  }

  if (barres.every((b) => b.etat === 'sans-releve')) {
    return <p class="sous">{ecrireSansReleve(graphique.etendue)}</p>;
  }

  return (
    <>
      <p class="sous">{ecrireLaPeriode(graphique)}</p>
      <div class="tuiles">
        <div class="tuile eau">
          <p class="tuile-chiffre">{ecrireConsommation(totalM3)}</p>
          <p class="tuile-texte">m³ sur la période</p>
        </div>
        <div class="tuile">
          <p class="tuile-chiffre">{moyenneM3ParJour === null ? INCONNU : ecrireM3(moyenneM3ParJour)}</p>
          <p class="tuile-texte">m³ par jour en moyenne</p>
        </div>
      </div>
      <p class="graphique-chiffre">
        {barreChoisie ? (
          <>
            <b>{nomDeLaBarre(barreChoisie, pas)}</b>
            {` : ${ecrireLaBarre(barreChoisie)}`}
          </>
        ) : (
          'Touchez une barre pour voir son chiffre.'
        )}
      </p>
      <div class="graphique">
        <div class="graphique-axe" aria-hidden="true">
          {Array.from({ length: GRADUATIONS + 1 }, (_, i) => (
            <span key={i}>{ecrireGraduation(pasDesGraduations * (GRADUATIONS - i))}</span>
          ))}
        </div>
        <div
          class="graphique-barres"
          role="slider"
          tabIndex={0}
          aria-label={`Consommation par ${pas}`}
          aria-valuemin={1}
          aria-valuemax={nombre}
          aria-valuenow={rang + 1}
          aria-valuetext={decrire(rang)}
          onPointerDown={(evenement) => {
            (evenement.currentTarget as HTMLElement).setPointerCapture(evenement.pointerId);
            toucher(evenement);
          }}
          onPointerMove={(evenement) => {
            // En glissant le doigt (ou la souris, bouton enfoncé) d'une barre à l'autre.
            if (evenement.buttons !== 0) toucher(evenement);
          }}
          onKeyDown={clavier}
        >
          {barres.map((barre, i) => (
            <span key={barre.debut} class={i === choisie ? 'barre choisie' : 'barre'}>
              {barre.m3 !== null && barre.m3 > 0 && <i style={{ height: `${Math.max(HAUTEUR_MIN_POURCENT, (barre.m3 / haut) * POURCENT).toFixed(1)}%` }} />}
            </span>
          ))}
        </div>
        <div class="graphique-dates" aria-hidden="true">
          {barres.map((barre, i) => (
            // Comptées depuis la dernière barre, la plus récente, qui a toujours sa date.
            <span key={barre.debut}>{(nombre - 1 - i) % uneSur === 0 ? etiquetteDeLaBarre(barre, pas, initiales) : ''}</span>
          ))}
        </div>
      </div>
      <p class="sous">Le volume entre deux relevés est réparti sur le temps écoulé entre eux. Rien n’est compté avant le premier relevé ni après le dernier.</p>
      {barres.some((b) => b.etat === 'inconnue') && (
        <p class="sous">{`« ${INCONNU} » : un relevé de la période n’a pas de volume connu (compteur remplacé sans le dernier index de l’ancien, ou relevé à vérifier) ; l’historique dit lequel.`}</p>
      )}
      <button type="button" class="bouton contour" aria-expanded={tableau} onClick={() => setTableau(!tableau)}>
        {tableau ? 'Cacher le tableau' : 'Voir en tableau'}
      </button>
      {tableau && (
        <div class="defile">
          <table class="tableau">
            <thead>
              <tr>
                <th scope="col">{pas === 'semaine' ? 'Semaine' : 'Mois'}</th>
                <th scope="col" class="droite">
                  m³
                </th>
              </tr>
            </thead>
            <tbody>
              {[...barres].reverse().map((barre) => (
                <tr key={barre.debut}>
                  <th scope="row">{nomDeLaBarre(barre, pas)}</th>
                  <td class="droite">{barre.etat === 'connue' ? ecrireConsommation(barre.m3) : ecrireLaBarre(barre)}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">
                  <b>Total</b>
                </th>
                <td class="droite">
                  <b>{ecrireConsommation(totalM3)}</b>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Consommation({ calcules }: { calcules: readonly ReleveCalcule[] }) {
  const aujourdhui = jourEnChiffres(new Date());
  const [cle, setCle] = useState<CleDePeriode>(PERIODE_PAR_DEFAUT);
  const [choisie, setChoisie] = useState<Etendue>(() => ({ du: ajouterMois(aujourdhui, -MOIS_AVANT_LA_PERIODE_CHOISIE), au: aujourdhui }));
  const id = useId();
  const premier = calcules[0];
  const etendue = etendueDeLaPeriode(cle, aujourdhui, premier ? jourDe(premier.releve.dateHeure) : null, choisie);
  const totaux = totauxParAnnee(calcules);

  return (
    <>
      <div class="pilules periodes" role="group" aria-label="Période du graphique">
        {PERIODES.map((p) => (
          <button key={p.cle} type="button" aria-pressed={p.cle === cle} onClick={() => setCle(p.cle)}>
            {p.nom}
          </button>
        ))}
      </div>
      {cle === 'choisie' && (
        <div class="periode-choisie">
          <div class="champ">
            <label for={`${id}-du`}>Du</label>
            <input id={`${id}-du`} type="date" min="2000-01-01" max={aujourdhui} value={choisie.du} onInput={(e) => setChoisie({ ...choisie, du: e.currentTarget.value })} />
          </div>
          <div class="champ">
            <label for={`${id}-au`}>Au</label>
            <input id={`${id}-au`} type="date" min="2000-01-01" max={aujourdhui} value={choisie.au} onInput={(e) => setChoisie({ ...choisie, au: e.currentTarget.value })} />
          </div>
        </div>
      )}
      {calcules.length < 2 && <p class="sous">{`${INCONNU} : il faut au moins deux relevés pour calculer une consommation.`}</p>}
      {calcules.length >= 2 && etendue === null && <p class="sous">Indiquez les deux dates de la période.</p>}
      {calcules.length >= 2 && etendue !== null && (
        // Une autre période : un autre graphique, sans barre choisie ni tableau ouvert.
        <Barres key={`${etendue.du}/${etendue.au}`} graphique={calculerGraphique(calcules, etendue)} />
      )}
      {totaux.length > 0 && (
        <div class="pile-serree">
          <p>
            <b>Par année</b>, d’après tous les relevés :
          </p>
          <ul class="totaux">
            {totaux.map((total) => (
              <li key={total.annee}>{ecrireTotalAnnuel(total)}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/** La rubrique repliée, sous l'historique des relevés. */
export function GraphiqueDeConsommation({ calcules }: { calcules: readonly ReleveCalcule[] }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  return (
    <section class="bloc">
      <button type="button" class="replie" aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert(!ouvert)}>
        <span>Graphique de consommation</span>
        <Icone nom="ouvrir" />
      </button>
      {ouvert && (
        <div id={id} class="pile">
          <Consommation calcules={calcules} />
        </div>
      )}
    </section>
  );
}
