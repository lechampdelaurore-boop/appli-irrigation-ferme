/**
 * Aujourd'hui, en tête de « Toute la semaine » (cahier des charges, § 4.4,
 * § 4.2 point 1 et § 4.2 ter ; maquette version 17 ; D-025) : les zones
 * d'hier qui restent à faire, l'aspersion de nuit du soir, l'aspersion de
 * jour avec son « Démarrer », le goutte-à-goutte du jour (on coche ceux
 * qu'on branche ensemble, puis « Démarrer » les lance ensemble, un minuteur
 * par zone), et les arrosages du jour hors planning.
 */
import { useId, useState } from 'preact/hooks';
import { arrosagesGardes, lecteurDesReglages } from '../donnees/arrosages.ts';
import { cocher } from '../donnees/cases.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import { arrosagesEnCours, ecrireMmDArrosage, preparerDepart, type ArrosageRange } from '../metier/arrosages.ts';
import { ecrireJourEtDate } from '../metier/calendrier.ts';
import { estFaite, estLigneDeNuit, lignesEnRetard, mmADemarrer, type LigneEtEtat } from '../metier/cases.ts';
import { ecrireHeure } from '../metier/dates.ts';
import { dureeEnMinutes, ecrireDuree } from '../metier/duree.ts';
import { INCONNU } from '../metier/nombres.ts';
import { mmParHeureDe } from '../metier/reglages.ts';
import { MILLISECONDES_PAR_MINUTE } from '../metier/temps.ts';
import { useDemarrer, type DepartPret } from './arrosage.tsx';
import { LigneACocher, LigneHorsPlanning, type Instant } from './cases.tsx';

/** Les lignes pas encore faites d'abord (maquette). */
const pasFaitesDAbord = (lignes: readonly LigneEtEtat[]) => [...lignes.filter((l) => !estFaite(l.etat)), ...lignes.filter((l) => estFaite(l.etat))];

function ListeDeLignes({ lignes, instant, demarrable = false }: { lignes: readonly LigneEtEtat[]; instant: Instant; demarrable?: boolean }) {
  return (
    <ul class="lignes-a-cocher">
      {lignes.map((l) => (
        <LigneACocher key={l.ligne.id} l={l} instant={instant} demarrable={demarrable} />
      ))}
    </ul>
  );
}

/** « 2 zones d'hier restent à faire » : les lignes de jour des jours passés, ni faites ni en cours, en tête (§ 4.4). */
function CarteEnRetard({ lignes, instant }: { lignes: readonly LigneEtEtat[]; instant: Instant }) {
  const id = useId();
  return (
    <section class="bloc sur-deux-colonnes" aria-labelledby={id}>
      <h3 id={id}>{`${lignes.length > 1 ? `${lignes.length} zones d’hier restent` : '1 zone d’hier reste'} à faire`}</h3>
      <ListeDeLignes lignes={lignes} instant={instant} demarrable />
    </section>
  );
}

/** L'aspersion de nuit du jour, au programmateur : pas de minuteur ni d'alarme (§ 4.2 bis). */
function CarteDuSoir({ lignes, instant }: { lignes: readonly LigneEtEtat[]; instant: Instant }) {
  const id = useId();
  return (
    <section class="bloc" aria-labelledby={id}>
      <h3 id={id} class="titre-avec-icone">
        <Icone nom="lune" />
        Ce soir, au programmateur
      </h3>
      <p class="sous">Pas de minuteur ni d’alarme : réglez le programmateur, puis cochez chaque ligne une fois arrosée.</p>
      <ListeDeLignes lignes={pasFaitesDAbord(lignes)} instant={instant} />
    </section>
  );
}

/** L'aspersion de jour : les tunnels, chacun avec son « Démarrer » (§ 4.2 point 1). */
function CarteAspersionDeJour({ lignes, instant }: { lignes: readonly LigneEtEtat[]; instant: Instant }) {
  const id = useId();
  return (
    <section class="bloc" aria-labelledby={id}>
      <h3 id={id} class="titre-avec-icone">
        <Icone nom="aspersion" />
        Aspersion de jour
      </h3>
      {lignes.length === 0 ? <p class="sous">Aucune aspersion de jour aujourd’hui.</p> : <ListeDeLignes lignes={pasFaitesDAbord(lignes)} instant={instant} demarrable />}
      <p class="sous">Tunnels T1 à T4 : toujours de jour.</p>
    </section>
  );
}

/** Une ligne de goutte-à-goutte à brancher : la case « Brancher ensemble », la part et sa durée, « Fait à la main ». */
function LigneABrancher({ l, choisie, libre, instant, choisir }: { l: LigneEtEtat; choisie: boolean; libre: boolean; instant: Instant; choisir: () => void }) {
  const magasin = useMagasin();
  const { ligne, etat } = l;
  const mmParHeure = mmParHeureDe(ligne.zone, ligne.facon, lecteurDesReglages(magasin));
  const dose = mmADemarrer(l);
  const minutes = dureeEnMinutes(dose, mmParHeure);
  const tourne = instant.tournent.has(ligne.zone.id);
  const mm = (x: number | null) => (x === null ? INCONNU : ecrireMmDArrosage(x));
  return (
    <li class="ligne-a-cocher">
      <button type="button" class="case-fait" role="checkbox" aria-checked={choisie} aria-label={`Brancher ensemble : ${ligne.zone.nom}`} disabled={!libre} onClick={choisir}>
        {choisie && <Icone nom="coche" />}
      </button>
      <div class="pile-serree">
        <b class="nom-de-ligne">{ligne.zone.nom}</b>
        <span class="sous">
          {etat.quoi === 'en-partie' ? (
            <>
              <b class="chiffre-de-ligne">{`en partie : ${ecrireMmDArrosage(etat.arroseMm)} mm sur ${mm(ligne.prevu)}`}</b>
              <br />
              {`Reste ${mm(dose)} mm · ${ecrireDuree(minutes)}`}
            </>
          ) : (
            <b class="chiffre-de-ligne">{`${mm(ligne.prevu)} mm · ${ecrireDuree(minutes)}`}</b>
          )}
          {tourne
            ? ' · un minuteur de cette zone tourne'
            : minutes !== null
              ? ` · fin vers ${ecrireHeure(new Date(instant.maintenant + minutes * MILLISECONDES_PAR_MINUTE))}`
              : ''}
        </span>
      </div>
      <div class="actions-de-ligne">
        <button type="button" class="bouton contour" aria-label={`Fait à la main : ${ligne.zone.nom}`} onClick={() => void cocher(magasin, l)}>
          Fait à la main
        </button>
      </div>
    </li>
  );
}

/**
 * Le goutte-à-goutte du jour (§ 4.2 ter) : on coche ceux qu'on branche
 * ensemble, on contrôle leurs parts, puis « Démarrer » les lance ensemble,
 * un minuteur et une alarme pour chacun. Ceux qu'on ne lance pas restent
 * pour une autre irrigation, ou se cochent « fait à la main ».
 */
function CarteGoutteAGoutte({ lignes, instant }: { lignes: readonly LigneEtEtat[]; instant: Instant }) {
  const magasin = useMagasin();
  const demarrer = useDemarrer();
  const [choisies, setChoisies] = useState<readonly string[]>([]);
  const [refus, setRefus] = useState<string | null>(null);
  const id = useId();
  const aBrancher = lignes.filter((l) => l.etat.quoi === 'a-faire' || l.etat.quoi === 'en-partie');
  const enCours = lignes.filter((l) => l.etat.quoi === 'en-cours');
  const faits = lignes.filter((l) => estFaite(l.etat));
  const libres = aBrancher.filter((l) => !instant.tournent.has(l.ligne.zone.id) && mmADemarrer(l) !== null);
  const retenues = libres.filter((l) => choisies.includes(l.ligne.id));
  const n = retenues.length;

  const lancer = async () => {
    const maintenant = Date.now();
    const tournent = arrosagesEnCours(arrosagesGardes(magasin), maintenant).map((r) => r.arrosage);
    const lire = lecteurDesReglages(magasin);
    const departs = retenues.map((l) => preparerDepart(l.ligne.zone, l.ligne.facon, ecrireMmDArrosage(mmADemarrer(l) ?? 0), lire, tournent));
    const refuse = departs.find((d) => !d.ok);
    if (refuse && !refuse.ok) {
      setRefus(refuse.message);
      return;
    }
    setRefus(null);
    setChoisies([]);
    await demarrer(departs.filter((d): d is DepartPret => d.ok));
  };

  return (
    <section class="bloc sur-deux-colonnes" aria-labelledby={id}>
      <h3 id={id} class="titre-avec-icone">
        <Icone nom="goutteAGoutte" />
        Goutte-à-goutte du jour
      </h3>
      {lignes.length === 0 && <p class="sous">Aucun goutte-à-goutte prévu aujourd’hui.</p>}
      {aBrancher.length > 0 && (
        <>
          <p class="sous">Cochez ceux que vous branchez ensemble, puis démarrez : un minuteur et une alarme pour chacun.</p>
          {libres.length > 0 && (
            <div class="rangee-boutons">
              <button type="button" class="bouton contour" onClick={() => setChoisies(n < libres.length ? libres.map((l) => l.ligne.id) : [])}>
                {n < libres.length ? 'Tout sélectionner' : 'Tout désélectionner'}
              </button>
            </div>
          )}
          <ul class="lignes-a-cocher">
            {aBrancher.map((l) => {
              const choisie = retenues.includes(l);
              return (
                <LigneABrancher
                  key={l.ligne.id}
                  l={l}
                  choisie={choisie}
                  libre={libres.includes(l)}
                  instant={instant}
                  choisir={() => setChoisies(choisie ? choisies.filter((c) => c !== l.ligne.id) : [...choisies, l.ligne.id])}
                />
              );
            })}
          </ul>
          {refus && (
            <p class="bandeau attention" role="alert">
              {refus}
            </p>
          )}
          <button type="button" class="bouton principal grand" disabled={n === 0} onClick={() => void lancer()}>
            {n === 0 ? 'Cochez au moins un goutte-à-goutte' : n > 1 ? `Démarrer les ${n} ensemble` : 'Démarrer celui-ci'}
          </button>
        </>
      )}
      {enCours.length > 0 && (
        <>
          <h4>En cours</h4>
          <ListeDeLignes lignes={enCours} instant={instant} />
        </>
      )}
      {faits.length > 0 && (
        <>
          <h4>Faits aujourd’hui</h4>
          <ListeDeLignes lignes={faits} instant={instant} />
        </>
      )}
    </section>
  );
}

/** Les arrosages du jour au minuteur qui n'ont pas de ligne aujourd'hui (§ 4.4, « hors planning »). */
export function CarteHorsPlanning({ arrosages, maintenant }: { arrosages: readonly ArrosageRange[]; maintenant: number }) {
  const id = useId();
  return (
    <section class="bloc sur-deux-colonnes" aria-labelledby={id}>
      <h3 id={id}>Hors planning aujourd’hui</h3>
      <ul class="lignes-a-cocher">
        {arrosages.map((r) => (
          <LigneHorsPlanning key={r.id} r={r} maintenant={maintenant} />
        ))}
      </ul>
    </section>
  );
}

/** Aujourd'hui : les cartes du jour, dans l'ordre de la maquette. */
export function CartesDuJour({
  semaine,
  horsPlanning,
  instant,
  aujourdHui,
}: {
  semaine: readonly LigneEtEtat[];
  horsPlanning: readonly ArrosageRange[];
  instant: Instant;
  aujourdHui: string;
}) {
  const duJour = semaine.filter((l) => l.ligne.jour === aujourdHui);
  const enRetard = lignesEnRetard(semaine, aujourdHui);
  const deNuit = duJour.filter((l) => estLigneDeNuit(l.ligne));
  return (
    <>
      <h2 class="titre-section">{`Aujourd’hui, ${ecrireJourEtDate(aujourdHui)}`}</h2>
      <div class="cartes-du-jour">
        {enRetard.length > 0 && <CarteEnRetard lignes={enRetard} instant={instant} />}
        {deNuit.length > 0 && <CarteDuSoir lignes={deNuit} instant={instant} />}
        <CarteAspersionDeJour lignes={duJour.filter((l) => l.ligne.facon === 'aspersion' && !estLigneDeNuit(l.ligne))} instant={instant} />
        <CarteGoutteAGoutte lignes={duJour.filter((l) => l.ligne.facon === 'goutte-a-goutte')} instant={instant} />
        {horsPlanning.length > 0 && <CarteHorsPlanning arrosages={horsPlanning} maintenant={instant.maintenant} />}
      </div>
    </>
  );
}
