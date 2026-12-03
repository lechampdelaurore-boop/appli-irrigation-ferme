/**
 * Les lignes du planning et leur case « fait » (cahier des charges, § 4.4,
 * § 4.2 point 1 et § 4.2 bis ; maquette version 17 ; D-025, D-026). Chaque ligne dit son prévu
 * et son arrosé : « prévu 6 mm · arrosé 6 mm (minuteur) », « en partie :
 * 3 mm sur 10 », « en cours, fin vers 15 h 42 ». Une ligne du jour porte son
 * « Démarrer », la part du jour déjà remplie ; arrêtée plus tôt, « Démarrer
 * le reste ». Cocher = arrosé tel que prévu ; décocher une ligne remplie par
 * un minuteur demande confirmation avant d'effacer les mm notés. Une ligne
 * de bloc passée « de jour cette fois » se démarre comme un tunnel, ou se
 * remet de nuit ; démarrée avant l'autre moitié du bloc, là où est restée
 * la ligne d'aspersion, l'appli le signale (§ 4.5). Sur l'ordinateur, les
 * sept jours sont en colonnes, une tuile par ligne.
 */
import { useEffect, useState } from 'preact/hooks';
import { arrosagesGardes, lecteurDesReglages } from '../donnees/arrosages.ts';
import { autreMoitieDAbord, cocher, decocher, remettreDeNuit } from '../donnees/cases.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import { arrosagesEnCours, dureeDe, ecrireMmDArrosage, etatDe, finDe, mmArroses, nomDeLaFacon, preparerDepart, type ArrosageRange } from '../metier/arrosages.ts';
import { ecrireJourEtDate } from '../metier/calendrier.ts';
import { estLigneDeNuit, mmADemarrer, type EtatDeLaLigne, type Ligne, type LigneEtEtat } from '../metier/cases.ts';
import { ecrireHeure, jourEnChiffres } from '../metier/dates.ts';
import { dureeEnMinutes, ecrireDuree } from '../metier/duree.ts';
import { INCONNU } from '../metier/nombres.ts';
import { mmParHeureDe, type Facon } from '../metier/reglages.ts';
import { MILLISECONDES_PAR_MINUTE } from '../metier/temps.ts';
import { zoneParId } from '../metier/zones.ts';
import { useDemarrer } from './arrosage.tsx';
import { Feuille } from './feuille.tsx';

/** Ce que les lignes d'un écran partagent : l'heure, et les zones dont un minuteur tourne. */
export type Instant = { maintenant: number; tournent: ReadonlySet<string> };

/** L'heure et les zones qui tournent, lues une fois pour toutes les lignes d'un écran. */
export function instantDe(tous: readonly ArrosageRange[], maintenant: number): Instant {
  return { maintenant, tournent: new Set(arrosagesEnCours(tous, maintenant).map((r) => r.arrosage.zone)) };
}

const mm = (x: number | null) => (x === null ? INCONNU : ecrireMmDArrosage(x));
const heure = (ms: number) => ecrireHeure(new Date(ms));

/** L'icône d'une ligne : la lune pour l'aspersion de nuit. */
function IconeDeLaLigne({ facon, deNuit }: { facon: Facon; deNuit: boolean }) {
  const nom = facon === 'goutte-a-goutte' ? 'goutteAGoutte' : deNuit ? 'lune' : 'aspersion';
  return <Icone nom={nom} petite />;
}

const deNuit = (l: LigneEtEtat) => l.quand.de === 'nuit';

/** « Aspersion de nuit », « Aspersion » (tunnel, ou bloc passé de jour cette fois), « Goutte-à-goutte » */
function nomDeLaLigne(l: LigneEtEtat): string {
  return `${nomDeLaFacon(l.ligne.facon)}${deNuit(l) ? ' de nuit' : ''}`;
}

/** La durée d'une dose sur la zone d'une ligne, d'après le mm/h des réglages (« — » sans lui). */
function useDureeDe(ligne: Ligne): (x: number | null) => number | null {
  const magasin = useMagasin();
  const mmParHeure = mmParHeureDe(ligne.zone, ligne.facon, lecteurDesReglages(magasin));
  return (x) => dureeEnMinutes(x, mmParHeure);
}

/** Comment une ligne faite l'a été, entre parenthèses (maquette). */
function comment(l: LigneEtEtat, etat: Extract<EtatDeLaLigne, { quoi: 'fait' }>): string {
  if (etat.comment === 'minuteur') return 'minuteur';
  if (etat.comment === 'minuteur-et-main') return 'minuteur, puis coché à la main';
  return deNuit(l) ? 'programmateur' : 'coché à la main';
}

/** Ce que dit une ligne de son prévu et de son arrosé (§ 4.4). `fin` : l'heure de fin si elle démarrait maintenant. */
function PrevuEtArrose({ l, instant, fin }: { l: LigneEtEtat; instant: Instant; fin: boolean }) {
  const duree = useDureeDe(l.ligne);
  const { ligne, etat } = l;
  const prevu = `${mm(ligne.prevu)} mm`;
  if (etat.quoi === 'fait') {
    if (etat.comment === 'un-autre-jour') {
      return (
        <span class="sous">
          {`prévu ${prevu} · `}
          <b class="chiffre-de-ligne">{`fait ${etat.le === null ? '' : ecrireJourEtDate(etat.le)}, hors planning`}</b>
        </span>
      );
    }
    return (
      <span class="sous">
        {`prévu ${prevu} · `}
        <b class="chiffre-de-ligne">{`arrosé ${mm(etat.arroseMm)} mm`}</b>
        {` (${comment(l, etat)})`}
      </span>
    );
  }
  if (etat.quoi === 'en-partie') {
    const reste = etat.resteMm;
    return (
      <span class="sous">
        <b class="chiffre-de-ligne">{`en partie : ${ecrireMmDArrosage(etat.arroseMm)} mm sur ${prevu}`}</b>
        <br />
        {reste === null
          ? 'Cochez si cela suffit.'
          : reste === 0
            ? 'Le prévu est atteint : cochez la ligne.'
            : `Reste ${ecrireMmDArrosage(reste)} mm (${ecrireDuree(duree(reste))}), ou cochez si cela suffit.`}
      </span>
    );
  }
  if (etat.quoi === 'en-cours') {
    // Les mm et la durée du minuteur qui tourne : la part du jour, ou le reste d'une ligne en partie.
    const { arrosage } = etat.arrosage;
    return <span class="sous">{`${mm(arrosage.mm)} mm · ${ecrireDuree(dureeDe(arrosage))} · en cours, fin vers ${heure(finDe(arrosage))}`}</span>;
  }
  const dureePrevue = ecrireDuree(duree(ligne.prevu));
  const minutes = duree(ligne.prevu);
  return (
    <span class="sous">
      <b class="chiffre-de-ligne">{`${prevu} · ${dureePrevue}`}</b>
      {fin && minutes !== null ? ` · fin vers ${heure(instant.maintenant + minutes * MILLISECONDES_PAR_MINUTE)}` : ''}
    </span>
  );
}

/** « Décocher B1 nord ? » : les mm notés par le minuteur seront effacés (§ 4.4). */
function FeuilleDecocher({ ligne, fermer }: { ligne: Ligne; fermer: () => void }) {
  const magasin = useMagasin();
  return (
    <Feuille titre={`Décocher ${ligne.zone.nom} ?`} fermer={fermer}>
      <p class="sous">Les mm notés par le minuteur seront effacés.</p>
      <button
        type="button"
        class="bouton danger grand"
        onClick={() => {
          fermer();
          void decocher(magasin, ligne, Date.now());
        }}
      >
        Décocher et effacer
      </button>
      <button type="button" class="bouton contour plein" autoFocus onClick={fermer}>
        Annuler
      </button>
    </Feuille>
  );
}

/**
 * Le geste sur la case d'une ligne : cocher (arrosé tel que prévu, une ligne
 * en partie se complète jusqu'au prévu), décocher (avec confirmation si un
 * minuteur l'a remplie), ou dire qu'un minuteur tourne.
 */
function useCaseFait(l: LigneEtEtat) {
  const magasin = useMagasin();
  const [confirmer, setConfirmer] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { etat } = l;
  // Le message d'un minuteur en cours s'efface quand la ligne change d'état.
  useEffect(() => setMessage(null), [etat.quoi]);
  const basculer = () => {
    setMessage(null);
    if (etat.quoi === 'en-cours') {
      setMessage('Le minuteur tourne : la ligne se cochera seule à la fin.');
      return;
    }
    if (etat.quoi !== 'fait') {
      void cocher(magasin, l);
      return;
    }
    if (etat.comment === 'minuteur' || etat.comment === 'minuteur-et-main') setConfirmer(true);
    else void decocher(magasin, l.ligne, Date.now());
  };
  const feuille = confirmer ? <FeuilleDecocher ligne={l.ligne} fermer={() => setConfirmer(false)} /> : null;
  return { basculer, feuille, message };
}

const coche = (etat: EtatDeLaLigne) => (etat.quoi === 'fait' ? 'true' : etat.quoi === 'en-partie' ? 'mixed' : 'false');

/** La case d'une ligne : cochée, à moitié (en partie) ou non. */
function CaseFait({ l, basculer }: { l: LigneEtEtat; basculer: () => void }) {
  const etat = coche(l.etat);
  return (
    <button type="button" class="case-fait" role="checkbox" aria-checked={etat} aria-label={`Fait : ${l.ligne.zone.nom}`} onClick={basculer}>
      {etat === 'true' ? <Icone nom="coche" /> : etat === 'mixed' ? '½' : null}
    </button>
  );
}

/** Démarrer le minuteur d'une ligne, avec sa part du jour ou son reste ; la ligne d'un jour passé garde son jour (D-025). */
function useDemarrerUneLigne(): { lancer: (l: LigneEtEtat) => Promise<void>; refus: string | null } {
  const magasin = useMagasin();
  const demarrer = useDemarrer();
  const [refus, setRefus] = useState<string | null>(null);
  const lancer = async (l: LigneEtEtat) => {
    const dose = mmADemarrer(l);
    if (dose === null) return;
    const enCours = arrosagesEnCours(arrosagesGardes(magasin), Date.now()).map((r) => r.arrosage);
    const depart = preparerDepart(l.ligne.zone, l.ligne.facon, ecrireMmDArrosage(dose), lecteurDesReglages(magasin), enCours);
    if (!depart.ok) {
      setRefus(depart.message);
      return;
    }
    setRefus(null);
    await demarrer([{ ...depart, jour: l.ligne.jour }]);
  };
  return { lancer, refus };
}

/**
 * « Votre ligne est au nord : commencez par B1 nord ? » (§ 4.5, maquette) :
 * un seul déplacement de ligne par bloc et par semaine. Rien n'est bloqué.
 */
function FeuilleCoteDeLaLigne({ l, autre, lancer, fermer }: { l: LigneEtEtat; autre: LigneEtEtat; lancer: (l: LigneEtEtat) => Promise<void>; fermer: () => void }) {
  const demarrer = (quelle: LigneEtEtat) => {
    fermer();
    void lancer(quelle);
  };
  return (
    <Feuille titre={`Votre ligne est au ${autre.ligne.zone.cote ?? ''} : commencez par ${autre.ligne.zone.nom} ?`} fermer={fermer}>
      <p class="sous">Un seul déplacement de ligne par bloc et par semaine.</p>
      <button type="button" class="bouton principal grand" onClick={() => demarrer(autre)}>
        {`Commencer par ${autre.ligne.zone.nom}`}
      </button>
      <button type="button" class="bouton plein" onClick={() => demarrer(l)}>
        {`Démarrer ${l.ligne.zone.nom} quand même`}
      </button>
      <button type="button" class="bouton contour plein" onClick={fermer}>
        Fermer
      </button>
    </Feuille>
  );
}

/**
 * Une ligne du planning, sur le téléphone et dans les cartes du jour : sa
 * case, sa zone, sa façon, son prévu et son arrosé. `demarrable` : une
 * ligne d'aujourd'hui ou en retard, qui porte son « Démarrer » (pas
 * l'aspersion de nuit, réglée au programmateur) ; passée « de jour cette
 * fois », elle peut aussi revenir dans la liste du soir.
 */
export function LigneACocher({ l, instant, demarrable = false }: { l: LigneEtEtat; instant: Instant; demarrable?: boolean }) {
  const magasin = useMagasin();
  const { basculer, feuille, message } = useCaseFait(l);
  const { lancer, refus } = useDemarrerUneLigne();
  const [autre, setAutre] = useState<LigneEtEtat | null>(null);
  const { ligne, etat } = l;
  // La moitié d'un bloc démarrée avant celle où est la ligne : l'appli le signale d'abord (§ 4.5).
  const essayer = () => {
    const dAbord = autreMoitieDAbord(magasin, ligne, Date.now());
    if (dAbord) setAutre(dAbord);
    else void lancer(l);
  };
  const libre = demarrable && !deNuit(l) && !instant.tournent.has(ligne.zone.id) && mmADemarrer(l) !== null;
  const demarrer = libre && etat.quoi === 'a-faire';
  const reste = libre && etat.quoi === 'en-partie';
  const remettre = demarrable && estLigneDeNuit(ligne) && !deNuit(l) && etat.quoi === 'a-faire';
  return (
    <li class={etat.quoi === 'fait' ? 'ligne-a-cocher faite' : 'ligne-a-cocher'}>
      <CaseFait l={l} basculer={basculer} />
      <div class="pile-serree">
        <b class="nom-de-ligne">{ligne.zone.nom}</b>
        <span class="sous meta-de-ligne">
          <IconeDeLaLigne facon={ligne.facon} deNuit={deNuit(l)} />
          {nomDeLaLigne(l)}
        </span>
        <PrevuEtArrose l={l} instant={instant} fin={demarrer} />
      </div>
      {demarrer ? (
        <button type="button" class="bouton principal" aria-label={`Démarrer ${ligne.zone.nom}`} onClick={essayer}>
          Démarrer
        </button>
      ) : etat.quoi === 'en-cours' ? (
        <span class="etiquette eau">En cours</span>
      ) : null}
      {reste && (
        <div class="actions-de-ligne">
          <button type="button" class="bouton principal" aria-label={`Démarrer le reste : ${ligne.zone.nom}`} onClick={essayer}>
            Démarrer le reste
          </button>
        </div>
      )}
      {remettre && (
        <div class="actions-de-ligne">
          <button
            type="button"
            class="bouton contour"
            aria-label={`Remettre de nuit : ${ligne.zone.nom}`}
            onClick={() => void remettreDeNuit(magasin, ligne, jourEnChiffres(new Date(instant.maintenant)))}
          >
            Remettre de nuit
          </button>
        </div>
      )}
      {(message ?? refus) && (
        <p class={refus ? 'refus actions-de-ligne' : 'sous actions-de-ligne'} role={refus ? 'alert' : 'status'}>
          {refus ?? message}
        </p>
      )}
      {feuille}
      {autre && <FeuilleCoteDeLaLigne l={l} autre={autre} lancer={lancer} fermer={() => setAutre(null)} />}
    </li>
  );
}

/** Une ligne sur l'ordinateur, dans les sept colonnes de la semaine : une tuile qui se coche d'une touche (maquette). */
export function TuileACocher({ l }: { l: LigneEtEtat }) {
  const { basculer, feuille, message } = useCaseFait(l);
  const { ligne, etat } = l;
  const etatDeLaCase = coche(etat);
  const enPartie = etat.quoi === 'en-partie' ? `${ecrireMmDArrosage(etat.arroseMm)} sur ` : '';
  return (
    <li class="tuile-de-ligne">
      <button type="button" class="tuile-a-cocher" role="checkbox" aria-checked={etatDeLaCase} aria-label={`Fait : ${ligne.zone.nom}`} onClick={basculer}>
        <span class="boite" aria-hidden="true">
          {etatDeLaCase === 'true' ? <Icone nom="coche" petite /> : etatDeLaCase === 'mixed' ? '½' : null}
        </span>
        <span class="pile-serree">
          <b>{ligne.zone.nom}</b>
          <span class="sous meta-de-ligne">
            <IconeDeLaLigne facon={ligne.facon} deNuit={deNuit(l)} />
            {`${enPartie}${mm(ligne.prevu)} mm${etat.quoi === 'en-cours' ? ' · en cours' : ''}`}
          </span>
        </span>
      </button>
      {message && (
        <p class="sous" role="status">
          {message}
        </p>
      )}
      {feuille}
    </li>
  );
}

/** « arrosé 6 mm (minuteur) · fini à 15 h 42 », « arrêté plus tôt : 3,4 mm sur 10 · à 15 h 10 », « 6 mm · en cours, fin vers 15 h 42 » */
function ceQuiEstNote(r: ArrosageRange, maintenant: number): string {
  const { arrosage } = r;
  const etat = etatDe(arrosage, maintenant);
  if (etat === 'en-cours') return `${ecrireMmDArrosage(arrosage.mm)} mm · en cours, fin vers ${heure(finDe(arrosage))}`;
  const notes = ecrireMmDArrosage(mmArroses(arrosage, maintenant) ?? 0);
  if (etat === 'fini') return `arrosé ${notes} mm (minuteur) · fini à ${heure(finDe(arrosage))}`;
  return `arrêté plus tôt : ${notes} mm sur ${ecrireMmDArrosage(arrosage.mm)} · à ${heure(arrosage.arreteLe ?? maintenant)}`;
}

/** Un arrosage au minuteur qui n'a pas de ligne ce jour-là : visible sous son jour, « hors planning » (§ 4.4). */
export function LigneHorsPlanning({ r, maintenant, enTuile = false }: { r: ArrosageRange; maintenant: number; enTuile?: boolean }) {
  const zone = zoneParId(r.arrosage.zone);
  const nom = zone?.nom ?? r.arrosage.zone;
  const fini = etatDe(r.arrosage, maintenant) === 'fini';
  return (
    <li class={enTuile ? 'tuile-de-ligne hors-planning' : 'ligne-a-cocher hors-planning'}>
      <span class={enTuile ? 'boite' : 'case-fait'} aria-hidden="true">
        {fini && <Icone nom="coche" petite={enTuile} />}
      </span>
      <div class="pile-serree">
        <b class="nom-de-ligne">{nom}</b>
        <span class="sous meta-de-ligne">
          {zone && <IconeDeLaLigne facon={r.arrosage.facon} deNuit={false} />}
          {`${nomDeLaFacon(r.arrosage.facon)} · hors planning`}
        </span>
        <span class="sous">{ceQuiEstNote(r, maintenant)}</span>
      </div>
    </li>
  );
}
