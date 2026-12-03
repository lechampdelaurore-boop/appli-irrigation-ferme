/**
 * « Historique des précipitations » (cahier des charges, § 4.8 ; maquette
 * version 17 ; D-021) : replié au départ ; les 7, 30 ou 90 derniers jours,
 * aujourd'hui compris (30 par défaut) ; pour chaque jour, la pluie prévue (annoncée
 * la veille), estimée (par le modèle, après coup) et mesurée (au
 * pluviomètre), et leurs totaux ; un graphique en bâtons, prévue et mesurée
 * côte à côte, dont le doigt choisit un jour ; le tableau des mêmes
 * chiffres, où une pluie notée se modifie ; l'export en tableur (§ 4.9,
 * D-028). Les chiffres viennent de `src/metier/pluie.ts`.
 */
import { useId, useState } from 'preact/hooks';
import { Icone } from '../icones.tsx';
import { ecrireJourEnChiffres, ecrireJourEtDate, ecrireJourMoisAnnee } from '../metier/calendrier.ts';
import { ecrireGraduation, GRADUATIONS, pasDeLAxe } from '../metier/consommation.ts';
import { capitale } from '../metier/dates.ts';
import { ecrireMm } from '../metier/meteo.ts';
import { INCONNU } from '../metier/nombres.ts';
import {
  barresDeLHistorique,
  ecrireDuAu,
  ecrireJoursConnus,
  ecrireLaBarreDePluie,
  ecrireSomme,
  jourDeLaBarre,
  joursDeLHistorique,
  nomDeLaBarreDePluie,
  PERIODE_DE_PLUIE_PAR_DEFAUT,
  PERIODES_DE_PLUIE,
  premierJourPrevu,
  sommeDe,
  type BarreDePluie,
  type JourDePluie,
  type Nature,
  type PeriodeDePluie,
  type SourcesDePluie,
} from '../metier/pluie.ts';
import { BoutonExport } from './export.tsx';

/** Au plus 5 dates sous les barres. */
const DATES_MAX = 5;
/** Une barre de pluie non nulle reste visible : 1 % de la hauteur au moins. */
const HAUTEUR_MIN_POURCENT = 1;
const POURCENT = 100;

const TUILES: readonly { nature: Nature; texte: string; classe: string }[] = [
  { nature: 'prevue', texte: 'Prévue (annoncée la veille)', classe: 'tuile' },
  { nature: 'estimee', texte: 'Estimée par le modèle', classe: 'tuile' },
  { nature: 'mesuree', texte: 'Mesurée à votre pluviomètre', classe: 'tuile eau' },
];

function Tuiles({ jours }: { jours: readonly JourDePluie[] }) {
  return (
    <div class="tuiles">
      {TUILES.map(({ nature, texte, classe }) => {
        const somme = sommeDe(jours, nature);
        const joursConnus = ecrireJoursConnus(somme);
        return (
          <div key={nature} class={classe}>
            <p class="tuile-chiffre">{ecrireSomme(somme)}</p>
            <p class="tuile-texte">{joursConnus ? `${texte}, ${joursConnus}` : texte}</p>
          </div>
        );
      })}
    </div>
  );
}

function hauteur(mm: number | null, haut: number): string | null {
  return mm !== null && mm > 0 ? `${Math.max(HAUTEUR_MIN_POURCENT, (mm / haut) * POURCENT).toFixed(1)}%` : null;
}

function Graphique({ barres, parSemaine }: { barres: readonly BarreDePluie[]; parSemaine: boolean }) {
  const [choisie, setChoisie] = useState<number | null>(null);
  const nombre = barres.length;
  const pas = pasDeLAxe(Math.max(0, ...barres.map((b) => Math.max(b.prevue.mm ?? 0, b.mesuree.mm ?? 0))));
  const haut = pas * GRADUATIONS;
  const uneSur = Math.ceil(nombre / DATES_MAX);
  const rang = choisie ?? nombre - 1;
  const barreChoisie = choisie === null ? undefined : barres[choisie];
  const decrire = (i: number) => {
    const barre = barres[i];
    return barre ? `${nomDeLaBarreDePluie(barre, parSemaine)} : ${ecrireLaBarreDePluie(barre)}` : '';
  };

  /** La barre sous le doigt (ou la souris), d'après sa place dans la largeur du graphique. */
  function toucher(evenement: PointerEvent) {
    const boite = (evenement.currentTarget as HTMLElement).getBoundingClientRect();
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

  return (
    <>
      <div class="legende-pluie" aria-hidden="true">
        <span>
          <i class="carre-legende prevue" />
          Prévue
        </span>
        <span>
          <i class="carre-legende mesuree" />
          Mesurée
        </span>
        {parSemaine && <span>une barre par semaine</span>}
      </div>
      <p class="graphique-chiffre">
        {barreChoisie ? (
          <>
            <b>{nomDeLaBarreDePluie(barreChoisie, parSemaine)}</b>
            {` : ${ecrireLaBarreDePluie(barreChoisie)}`}
          </>
        ) : (
          `Touchez ${parSemaine ? 'une semaine' : 'un jour'} pour voir ses trois chiffres.`
        )}
      </p>
      <div class="graphique">
        <div class="graphique-axe" aria-hidden="true">
          {Array.from({ length: GRADUATIONS + 1 }, (_, i) => (
            <span key={i}>{ecrireGraduation(pas * (GRADUATIONS - i))}</span>
          ))}
        </div>
        <div
          class="graphique-barres"
          role="slider"
          tabIndex={0}
          aria-label={`Pluie prévue et mesurée, par ${parSemaine ? 'semaine' : 'jour'}`}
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
          {barres.map((barre, i) => {
            const prevue = hauteur(barre.prevue.mm, haut);
            const mesuree = hauteur(barre.mesuree.mm, haut);
            return (
              <span key={barre.debut} class={i === choisie ? 'barre pluie choisie' : 'barre pluie'}>
                <i class="prevue" style={{ height: prevue ?? '0' }} />
                <i class="mesuree" style={{ height: mesuree ?? '0' }} />
              </span>
            );
          })}
        </div>
        <div class="graphique-dates" aria-hidden="true">
          {barres.map((barre, i) => (
            // Comptées depuis la dernière barre, la plus récente, qui a toujours sa date.
            <span key={barre.debut}>{(nombre - 1 - i) % uneSur === 0 ? ecrireJourEnChiffres(jourDeLaBarre(barre, parSemaine)) : ''}</span>
          ))}
        </div>
      </div>
    </>
  );
}

function Tableau({ jours, modifier }: { jours: readonly JourDePluie[]; modifier: (jour: string) => void }) {
  const mm = (valeur: number | null) => (valeur === null ? INCONNU : ecrireMm(valeur));
  return (
    <div class="defile">
      <table class="tableau tableau-pluie">
        <caption class="pour-lecteur">Pluie de chaque jour, en mm</caption>
        <thead>
          <tr>
            <th scope="col">Jour</th>
            <th scope="col" class="droite">
              Prévue
            </th>
            <th scope="col" class="droite">
              Estimée
            </th>
            <th scope="col" class="droite">
              Mesurée
            </th>
          </tr>
        </thead>
        <tbody>
          {[...jours].reverse().map((j) => (
            <tr key={j.jour}>
              <th scope="row">
                <span aria-hidden="true">{ecrireJourEnChiffres(j.jour)}</span>
                <span class="pour-lecteur">{ecrireJourEtDate(j.jour)}</span>
              </th>
              <td class="droite">{mm(j.prevue)}</td>
              <td class="droite">{mm(j.estimee)}</td>
              <td class="droite">
                {j.mesuree === null ? (
                  INCONNU
                ) : (
                  <button type="button" class="chiffre-modifiable" aria-label={`Modifier la pluie du ${ecrireJourEtDate(j.jour)} : ${ecrireMm(j.mesuree)} mm`} onClick={() => modifier(j.jour)}>
                    {ecrireMm(j.mesuree)}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Historique({ sources, aujourdHui, modifier }: { sources: SourcesDePluie; aujourdHui: string; modifier: (jour: string) => void }) {
  const [periode, setPeriode] = useState<PeriodeDePluie>(PERIODE_DE_PLUIE_PAR_DEFAUT);
  const [tableau, setTableau] = useState(false);
  const jours = joursDeLHistorique(periode, aujourdHui, sources);
  const { parSemaine, barres } = barresDeLHistorique(jours);
  const premier = premierJourPrevu(sources.prevues);
  const debut = jours[0]?.jour ?? aujourdHui;
  const fin = jours.at(-1)?.jour ?? aujourdHui;

  return (
    <>
      <div class="pilules periodes" role="group" aria-label="Période de l’historique">
        {PERIODES_DE_PLUIE.map((p) => (
          <button key={p} type="button" aria-pressed={p === periode} onClick={() => setPeriode(p)}>
            {`${p} jours`}
          </button>
        ))}
      </div>
      <p class="sous">{`${capitale(ecrireDuAu(debut, fin))}, en mm par ${parSemaine ? 'semaine' : 'jour'}.`}</p>
      <Tuiles jours={jours} />
      {/* Une autre période : un autre graphique, sans barre choisie. */}
      <Graphique key={periode} barres={barres} parSemaine={parSemaine} />
      <p class="sous">
        {premier
          ? `L’appli garde chaque jour la prévision du lendemain : rien de « prévu » avant le ${ecrireJourMoisAnnee(premier)}, premier jour gardé (« ${INCONNU} »).`
          : `L’appli garde chaque jour la prévision du lendemain : rien de « prévu » pour l’instant (« ${INCONNU} »).`}{' '}
        La pluie estimée d’un jour vient le lendemain, quand il est fini. Une pluie non notée n’est pas comptée comme un zéro.
      </p>
      <div class="rangee-boutons">
        <button type="button" class="bouton contour" aria-expanded={tableau} onClick={() => setTableau(!tableau)}>
          {tableau ? 'Cacher le tableau' : 'Voir en tableau'}
        </button>
        <BoutonExport sorte="pluies" classe="bouton contour">
          Exporter en tableur
        </BoutonExport>
      </div>
      {tableau && (
        <>
          <Tableau jours={jours} modifier={modifier} />
          <p class="sous">Chiffres en mm. Touchez une pluie mesurée pour la modifier ou la supprimer.</p>
        </>
      )}
    </>
  );
}

/** La rubrique repliée de la page Météo. */
export function HistoriqueDesPluies({ sources, aujourdHui, modifier }: { sources: SourcesDePluie; aujourdHui: string; modifier: (jour: string) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  return (
    <section class="bloc">
      <button type="button" class="replie" aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert(!ouvert)}>
        <span>Historique des précipitations</span>
        <Icone nom="ouvrir" />
      </button>
      {ouvert && (
        <div id={id} class="pile">
          <Historique sources={sources} aujourdHui={aujourdHui} modifier={modifier} />
        </div>
      )}
    </section>
  );
}
