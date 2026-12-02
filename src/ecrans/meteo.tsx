/**
 * La page Météo, l'accueil de l'appli (cahier des charges, § 4.1 ; maquette
 * version 17) : aujourd'hui, les 7 prochains jours et les 7 derniers jours,
 * avec la pluie, l'ET0 (eau qui s'évapore), les températures, le vent et le
 * déficit (ET0 − pluie, D-007), puis l'heure de la dernière lecture et
 * « Actualiser ». Une donnée absente s'écrit « — ».
 */
import { Fragment, type ComponentChildren } from 'preact';
import { useMagasin, useMeteo } from '../donnees/contexte.ts';
import type { EtatMeteo } from '../donnees/meteo.ts';
import { Icone, type NomIcone } from '../icones.tsx';
import { ajouterJours, ecrireJourCourt, ecrireJourEtDate } from '../metier/calendrier.ts';
import { capitale, ecrireQuandProche, jourEnChiffres } from '../metier/dates.ts';
import {
  chiffresDuJour,
  cielDu,
  COEFFICIENT_SOUS_TUNNEL,
  cumulDuDeficit,
  deficitDuJour,
  directionDuVent,
  ecrireDegres,
  ecrireKmH,
  ecrireMm,
  estGel,
  JOURS_A_VENIR,
  JOURS_PASSES,
  type Cumul,
  type JourMeteo,
  type LectureMeteo,
  type SorteDeCiel,
} from '../metier/meteo.ts';
import { ecrireNombre } from '../metier/nombres.ts';

const ICONES_DU_CIEL: Readonly<Record<SorteDeCiel, NomIcone>> = { soleil: 'soleil', nuages: 'meteo', pluie: 'pluie', neige: 'neige', orage: 'orage' };

/** Un jour à l'écran : sa date, et ses chiffres s'ils sont connus. */
type JourAffiche = { jour: string; chiffres: JourMeteo | null };

/** `nombre` jours d'affilée à partir d'aujourd'hui plus `decalage` jours. */
function joursDe(lecture: LectureMeteo, aujourdHui: string, decalage: number, nombre: number): JourAffiche[] {
  return Array.from({ length: nombre }, (_, i) => {
    const jour = ajouterJours(aujourdHui, decalage + i);
    return { jour, chiffres: chiffresDuJour(lecture, jour, aujourdHui) };
  });
}

function Tuile({ classe, chiffre, children }: { classe?: string; chiffre: string; children: ComponentChildren }) {
  return (
    <div class={classe ? `tuile ${classe}` : 'tuile'}>
      <p class="tuile-chiffre">{chiffre}</p>
      <p class="tuile-texte">{children}</p>
    </div>
  );
}

const mm = (valeur: number | null) => `${ecrireMm(valeur)} mm`;

function CarteAujourdHui({ aujourdHui, chiffres }: { aujourdHui: string; chiffres: JourMeteo | null }) {
  const ciel = cielDu(chiffres?.code ?? null);
  const direction = directionDuVent(chiffres?.directionDeg ?? null);
  const et0 = chiffres?.et0Mm ?? null;
  const pluie = chiffres?.pluieMm ?? null;
  return (
    <section class="bloc" aria-labelledby="meteo-aujourd-hui">
      <div class="entete-bloc">
        <h2 id="meteo-aujourd-hui">{`Aujourd’hui, ${ecrireJourEtDate(aujourdHui)}`}</h2>
        {ciel && (
          <span class="ciel">
            <Icone nom={ICONES_DU_CIEL[ciel.sorte]} petite />
            {ciel.texte}
          </span>
        )}
      </div>
      <div class="tuiles">
        <Tuile chiffre={`${ecrireDegres(chiffres?.tMinC ?? null)} à ${ecrireDegres(chiffres?.tMaxC ?? null)}°`}>Températures</Tuile>
        <Tuile chiffre={ecrireKmH(chiffres?.ventKmH ?? null)}>{`Vent${direction ? ` ${direction}` : ''}, rafales jusqu’à ${ecrireKmH(chiffres?.rafalesKmH ?? null)}`}</Tuile>
        <Tuile classe="eau" chiffre={mm(pluie)}>
          Pluie prévue
        </Tuile>
        <Tuile classe="terre" chiffre={mm(et0)}>
          <b>ET0</b> (eau qui s’évapore)
        </Tuile>
        <Tuile classe="deficit" chiffre={mm(deficitDuJour(et0, pluie))}>
          <b>Déficit</b> (ET0 − pluie)
        </Tuile>
      </div>
    </section>
  );
}

function TuilesDuCumul({ cumul, quoi }: { cumul: Cumul; quoi: string }) {
  return (
    <div class="tuiles">
      <Tuile classe="terre" chiffre={mm(cumul.et0Mm)}>
        ET0 (eau qui s’évapore), cumul
      </Tuile>
      <Tuile classe="eau" chiffre={mm(cumul.pluieMm)}>
        Pluie, cumul
      </Tuile>
      <Tuile classe="deficit" chiffre={mm(cumul.pleinChampMm)}>
        <b>{`Déficit ${quoi}`}</b> (ET0 − pluie), plein champ
      </Tuile>
      <Tuile classe="deficit" chiffre={mm(cumul.sousTunnelMm)}>
        <b>Sous tunnel</b>
        {` : ET0 × ${ecrireNombre(COEFFICIENT_SOUS_TUNNEL, 2, 2)}, sans pluie`}
      </Tuile>
    </div>
  );
}

function LignesDuJour({ jour, chiffres }: JourAffiche) {
  const ciel = cielDu(chiffres?.code ?? null);
  const tMin = chiffres?.tMinC ?? null;
  const deficit = deficitDuJour(chiffres?.et0Mm ?? null, chiffres?.pluieMm ?? null);
  const direction = directionDuVent(chiffres?.directionDeg ?? null);
  return (
    <>
      <tr class="jour-meteo">
        <th scope="row">
          <span aria-hidden="true">{capitale(ecrireJourCourt(jour))}</span>
          <span class="pour-lecteur">{ecrireJourEtDate(jour)}</span>
        </th>
        <td class="ciel-du-jour">
          {ciel && (
            <>
              <Icone nom={ICONES_DU_CIEL[ciel.sorte]} petite />
              <span class="pour-lecteur">{ciel.texte}</span>
            </>
          )}
        </td>
        <td class={estGel(tMin) ? 'droite gel' : 'droite'}>{`${ecrireDegres(tMin)}/${ecrireDegres(chiffres?.tMaxC ?? null)}°`}</td>
        <td class="droite pluie">{ecrireMm(chiffres?.pluieMm ?? null)}</td>
        <td class="droite et0">{ecrireMm(chiffres?.et0Mm ?? null)}</td>
        <td class="droite">
          <span class={deficit === 0 ? 'deficit-du-jour nul' : 'deficit-du-jour'}>{ecrireMm(deficit)}</span>
        </td>
      </tr>
      <tr class="vent-du-jour">
        <td colSpan={6}>
          {`Vent ${ecrireKmH(chiffres?.ventKmH ?? null)}${direction ? ` ${direction}` : ''}, rafales `}
          <b>{ecrireKmH(chiffres?.rafalesKmH ?? null)}</b>
        </td>
      </tr>
    </>
  );
}

function TableauDesJours({ titre, jours }: { titre: string; jours: readonly JourAffiche[] }) {
  return (
    <table class="tableau-meteo">
      <caption class="pour-lecteur">{`${titre}, chiffres en mm`}</caption>
      <thead>
        <tr>
          <th scope="col">Jour</th>
          <th scope="col">
            <span class="pour-lecteur">Ciel</span>
          </th>
          <th scope="col" class="droite">
            Temp.
          </th>
          <th scope="col" class="droite">
            Pluie
          </th>
          <th scope="col" class="droite">
            ET0
          </th>
          <th scope="col" class="droite">
            Déficit
          </th>
        </tr>
      </thead>
      <tbody>
        {jours.map((j) => (
          <Fragment key={j.jour}>
            <LignesDuJour {...j} />
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

function CarteDesJours({ titre, quoi, jours, children }: { titre: string; quoi: string; jours: readonly JourAffiche[]; children: ComponentChildren }) {
  const cumul = cumulDuDeficit(jours.map((j) => ({ et0Mm: j.chiffres?.et0Mm ?? null, pluieMm: j.chiffres?.pluieMm ?? null })));
  return (
    <section class="bloc" aria-label={titre}>
      <h2>{titre}</h2>
      <TuilesDuCumul cumul={cumul} quoi={quoi} />
      <p class="sous">{children}</p>
      <TableauDesJours titre={titre} jours={jours} />
    </section>
  );
}

/** Ce que dit l'écran pendant et après une lecture. */
function messageDeLaLecture(etat: EtatMeteo, lecture: LectureMeteo | null): string {
  if (etat === 'en-cours') return 'Lecture de la météo en cours…';
  if (etat === 'erreur') return 'Open-Meteo n’a pas répondu comme prévu. Réessayez plus tard avec « Actualiser ».';
  if (etat === 'hors-reseau') return 'Pas de réseau : la météo sera lue dès son retour.';
  return lecture ? '' : 'La météo n’a pas encore été lue sur cet appareil.';
}

function CarteDeLaLecture({ lecture, maintenant }: { lecture: LectureMeteo | null; maintenant: Date }) {
  const meteo = useMeteo();
  const enCours = meteo.etat === 'en-cours';
  return (
    <section class="bloc" aria-label="Lecture de la météo">
      <p>
        {'Dernière lecture : '}
        <b>{lecture ? ecrireQuandProche(new Date(lecture.luLe), maintenant) : 'aucune'}</b>
      </p>
      <p class="sous">Modèle de prévision : « Automatique » d’Open-Meteo, le choix par défaut du module.</p>
      <button type="button" class="bouton contour plein" disabled={enCours} onClick={() => void meteo.lire(true)}>
        <Icone nom="actualiser" />
        {enCours ? 'Lecture en cours…' : 'Actualiser'}
      </button>
      <p role="status" class="sous">
        {messageDeLaLecture(meteo.etat, lecture)}
      </p>
      <p class="sous">
        {`Source : Open-Meteo, gratuite, pour la commune de vos réglages (${meteo.lieu?.nom ?? ''}). Lue par l’appareil à l’ouverture de l’appli, au plus une fois par quart d’heure, et sur « Actualiser ». Une donnée absente s’écrit « — ».`}
      </p>
    </section>
  );
}

/** Sans réseau ou après un refus : la dernière lecture reste affichée, et l'écran le dit. */
function BandeauDeLaLecture({ etat, lecture, maintenant }: { etat: EtatMeteo; lecture: LectureMeteo; maintenant: Date }) {
  const quand = ecrireQuandProche(new Date(lecture.luLe), maintenant);
  if (etat === 'hors-reseau') {
    return (
      <div class="bandeau attention" role="status">
        <Icone nom="horsReseau" />
        <p>
          <b>Pas de réseau.</b>
          {` La dernière lecture reste affichée (${quand}). Le reste de l’appli marche quand même : ce que vous notez est gardé dans cet appareil et part dès le retour du réseau.`}
        </p>
      </div>
    );
  }
  if (etat === 'erreur') {
    return (
      <p class="bandeau erreur" role="status">
        {`Open-Meteo n’a pas répondu comme prévu. La dernière lecture reste affichée (${quand}) ; réessayez plus tard avec « Actualiser ».`}
      </p>
    );
  }
  return null;
}

function SansCommune({ ouvrirReglages }: { ouvrirReglages: () => void }) {
  return (
    <section class="bloc">
      <h2>Choisissez d’abord votre commune</h2>
      <p>La météo est lue chez Open-Meteo, gratuitement, pour la commune de vos réglages. Aucune commune n’est encore choisie : rien n’est lu.</p>
      <button type="button" class="bouton principal plein" onClick={ouvrirReglages}>
        <Icone nom="reglages" />
        Choisir la commune
      </button>
    </section>
  );
}

export function EcranMeteo({ maintenant, ouvrirReglages }: { maintenant: Date; ouvrirReglages: () => void }) {
  // La lecture est gardée dans le magasin : chaque changement redessine la page.
  useMagasin();
  const meteo = useMeteo();
  const lecture = meteo.lecture;
  const aujourdHui = jourEnChiffres(maintenant);
  if (!meteo.lieu) {
    return (
      <>
        <h1 class="titre-page">Météo</h1>
        <SansCommune ouvrirReglages={ouvrirReglages} />
      </>
    );
  }
  if (!lecture) {
    return (
      <>
        <h1 class="titre-page">Météo</h1>
        <CarteDeLaLecture lecture={null} maintenant={maintenant} />
      </>
    );
  }
  return (
    <>
      <h1 class="titre-page">Météo</h1>
      <BandeauDeLaLecture etat={meteo.etat} lecture={lecture} maintenant={maintenant} />
      <div class="meteo-grille">
        <div class="meteo-colonne">
          <CarteAujourdHui aujourdHui={aujourdHui} chiffres={chiffresDuJour(lecture, aujourdHui, aujourdHui)} />
          <CarteDesJours titre={`Les ${JOURS_A_VENIR} prochains jours`} quoi="prévu" jours={joursDe(lecture, aujourdHui, 1, JOURS_A_VENIR)}>
            Chiffres en mm. <b>Déficit = ET0 − pluie</b> : l’eau que la pluie n’a pas rendue. 0 quand la pluie couvre l’évaporation. Le cumul compte toute la
            pluie de la période : un jour très pluvieux y compense des jours secs, il peut donc être plus petit que la somme de la colonne.
          </CarteDesJours>
        </div>
        <div class="meteo-colonne">
          <CarteDesJours titre={`Les ${JOURS_PASSES} derniers jours`} quoi={`des ${JOURS_PASSES} jours`} jours={joursDe(lecture, aujourdHui, -JOURS_PASSES, JOURS_PASSES)}>
            Cette pluie est <b>estimée par le modèle météo</b>, pas mesurée par votre pluviomètre.
          </CarteDesJours>
          <CarteDeLaLecture lecture={lecture} maintenant={maintenant} />
        </div>
      </div>
    </>
  );
}
