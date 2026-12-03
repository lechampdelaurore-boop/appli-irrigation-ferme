/**
 * Ce qui relie les écrans des arrosages au minuteur et à la passerelle
 * (cahier des charges, § 4.2 ; maquette version 17 ; D-022, D-023) :
 * démarrer, depuis « Irriguer maintenant », depuis une ligne du planning
 * (D-025) ou depuis la zone suivante proposée à la fin, et les feuilles qui
 * suivent un départ, un arrêt plus tôt, ou le retour de Chrome quand la
 * passerelle n'est pas installée. Elles sont montrées par l'appli,
 * par-dessus l'écran où l'on revient.
 */
import { createContext } from 'preact';
import { useContext, useEffect } from 'preact/hooks';
import { demarrerArrosages, lecteurDesReglages, passerSansPasserelle } from '../donnees/arrosages.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { avantUnGeste, lignesDeLaSemaine } from '../donnees/semaines.ts';
import { Icone } from '../icones.tsx';
import { dureeDe, ecrireMmDArrosage, finDe, jourDeLArrosage, mmArroses, type ArrosageRange, type Depart } from '../metier/arrosages.ts';
import { lundiDe } from '../metier/calendrier.ts';
import { idDeLaLigne } from '../metier/cases.ts';
import { ecrireHeure, jourEnChiffres } from '../metier/dates.ts';
import { ecrireDuree } from '../metier/duree.ts';
import { lienMinuteur, lireLeSecours } from '../metier/passerelle.ts';
import { sonnerieChoisie } from '../metier/reglages.ts';
import { zoneParId } from '../metier/zones.ts';
import { Feuille } from './feuille.tsx';
import { appelerLaPasserelle, surAndroid } from './passerelle.ts';
import { sonnerie } from './sonnerie.ts';

/** Pourquoi l'Horloge se règle à la main : choisi dans les réglages, depuis l'ordinateur, passerelle absente ou injoignable. */
type PourquoiALaMain = 'choisi' | 'ordinateur' | 'absente' | 'injoignable';

/** Ce qui suit un départ réglé à la main (« Réglez votre Horloge »), un arrêt plus tôt, ou une passerelle absente. */
export type FeuilleDArrosage =
  | { quoi: 'horloge'; departs: ArrosageRange[]; pourquoi: PourquoiALaMain }
  | { quoi: 'arrete'; arrete: ArrosageRange; passerelleAppelee: boolean }
  | { quoi: 'passerelle-absente' };

export const MontrerFeuilleContexte = createContext<(feuille: FeuilleDArrosage) => void>(() => undefined);

/** Un départ prêt ; `jour` : la ligne d'un jour passé de la semaine pour laquelle il compte (D-025). */
export type DepartPret = Extract<Depart, { ok: true }> & { jour?: string };

/** La page où l'on télécharge la passerelle (pré-versions GitHub du dépôt, passerelle-android/README.md). */
const ADRESSE_DE_LA_PASSERELLE = 'https://github.com/lechampdelaurore-boop/appli-irrigation-ferme/releases';

const nomDe = (r: ArrosageRange) => zoneParId(r.arrosage.zone)?.nom ?? r.arrosage.zone;

/**
 * Démarre des zones ensemble. Avec la passerelle (réglages, sur un téléphone
 * Android), l'appli lui confie les minuteurs, après `puis` (le retour à
 * l'écran précédent) ; sinon, une feuille dit la durée à régler dans
 * l'Horloge.
 */
export function useDemarrer(): (departs: readonly DepartPret[], puis?: () => Promise<void>) => Promise<void> {
  const magasin = useMagasin();
  const montrer = useContext(MontrerFeuilleContexte);
  return async (departs, puis) => {
    // Un geste : le son de la fin pourra jouer plus tard (étage B).
    sonnerie.deverrouiller();
    const choix = sonnerieChoisie(lecteurDesReglages(magasin));
    const android = surAndroid();
    const alarme = choix !== 'sans-passerelle' && android ? choix : 'sans-passerelle';
    const demandes = departs.map((d) => ({ zone: d.zone.id, facon: d.facon, mm: d.mm, mmParHeure: d.mmParHeure, jour: d.jour }));
    // Un départ est un geste sur la semaine : un aperçu de reprise est d'abord enregistré (§ 4.5 bis, D-027).
    const semaines = new Set(demandes.map((d) => lundiDe(d.jour ?? jourEnChiffres(new Date()))));
    await Promise.all([...semaines].map((lundi) => avantUnGeste(magasin, lundi)));
    const ranges = await demarrerArrosages(magasin, demandes, alarme, Date.now());
    await puis?.();
    if (alarme === 'sans-passerelle') {
      montrer({ quoi: 'horloge', departs: ranges, pourquoi: choix === 'sans-passerelle' ? 'choisi' : 'ordinateur' });
      return;
    }
    const ids = ranges.map((r) => r.id);
    const lien = lienMinuteur(
      ranges.map((r) => ({ id: r.id, fin: finDe(r.arrosage), nom: nomDe(r) })),
      alarme,
      Date.now(),
    );
    if (lien) {
      appelerLaPasserelle(lien, ids);
      return;
    }
    // Un lien que la passerelle refuserait : rien ne lui est confié, l'Horloge se règle à la main.
    montrer({ quoi: 'horloge', departs: await passerSansPasserelle(magasin, ids, Date.now()), pourquoi: 'injoignable' });
  };
}

/**
 * Chrome a rouvert l'appli à son adresse de secours : la passerelle n'est pas
 * installée. Les minuteurs qu'elle devait recevoir passent « sans
 * passerelle », et une feuille dit de régler l'Horloge ; l'adresse redevient
 * celle de l'écran.
 */
export function useRetourDeLaPasserelle(montrer: (feuille: FeuilleDArrosage) => void): void {
  const magasin = useMagasin();
  useEffect(() => {
    const secours = lireLeSecours(new URL(location.href));
    if (!secours) return;
    history.replaceState(history.state, '', location.pathname);
    void passerSansPasserelle(magasin, secours.ids, Date.now()).then((departs) =>
      montrer(departs.length > 0 ? { quoi: 'horloge', departs, pourquoi: 'absente' } : { quoi: 'passerelle-absente' }),
    );
  }, [magasin, montrer]);
}

const RAISONS: Readonly<Record<PourquoiALaMain, string>> = {
  choisi: 'Vous avez choisi de régler l’alarme à la main (réglages, « Alarme de fin d’arrosage ») :',
  ordinateur: 'Depuis l’ordinateur, l’appli ne peut pas appeler la passerelle du téléphone :',
  absente: 'La passerelle n’est pas installée sur ce téléphone :',
  injoignable: 'L’appli n’a pas pu confier ce minuteur à la passerelle :',
};

/** Où télécharger la passerelle, qui s'installe une fois, à la main (passerelle-android/README.md). */
export function LienVersLaPasserelle() {
  return (
    <>
      <p class="sous">La passerelle s’installe une fois, à la main, sur le téléphone, depuis la page GitHub du projet.</p>
      <a class="bouton contour plein" href={ADRESSE_DE_LA_PASSERELLE} target="_blank" rel="noopener noreferrer">
        Télécharger la passerelle
      </a>
    </>
  );
}

/**
 * Sans la passerelle, l'appli ne peut pas régler l'alarme : elle écrit en
 * très gros la durée à régler dans l'Horloge (§ 4.2, étage D : « Réglez
 * votre Horloge sur 43 min »).
 */
function FeuilleHorloge({ departs, pourquoi, fermer }: { departs: readonly ArrosageRange[]; pourquoi: PourquoiALaMain; fermer: () => void }) {
  const [seul] = departs;
  const titre = departs.length === 1 && seul ? `Réglez votre Horloge sur ${ecrireDuree(dureeDe(seul.arrosage))}` : 'Réglez votre Horloge : un minuteur par zone';
  return (
    <Feuille titre={titre} fermer={fermer}>
      <p class="sous">{`${RAISONS[pourquoi]} réglez vous-même ${departs.length === 1 ? 'un minuteur' : 'un minuteur par zone'} dans l’Horloge du téléphone.`}</p>
      <ul class="horloges">
        {departs.map((r) => (
          <li key={r.id} class="horloge-a-regler">
            <b>{nomDe(r)}</b>
            <span class="duree-geante">{ecrireDuree(dureeDe(r.arrosage))}</span>
          </li>
        ))}
      </ul>
      <p class="sous">L’appli compte quand même le temps et notera l’arrosage à la fin. Si elle est ouverte à ce moment-là, elle sonne aussi.</p>
      {pourquoi === 'absente' && <LienVersLaPasserelle />}
      {/* Le focus sur l'action principale, pas sur le lien de téléchargement qui la précède. */}
      <button type="button" class="bouton principal grand" autoFocus onClick={fermer}>
        C’est réglé
      </button>
    </Feuille>
  );
}

/** Ce qu'il reste à faire de l'alarme prévue au départ, après un arrêt plus tôt. */
function RappelDeLAlarme({ arrete, passerelleAppelee }: { arrete: ArrosageRange; passerelleAppelee: boolean }) {
  const { arrosage } = arrete;
  const heure = ecrireHeure(new Date(finDe(arrosage)));
  if (arrosage.alarme === 'passerelle' && passerelleAppelee) {
    return <p class="sous">{`L’appli a demandé à la passerelle d’annuler l’alarme de ${heure}.`}</p>;
  }
  const [important, suite] =
    arrosage.alarme === 'passerelle'
      ? ['La passerelle sonnera quand même sur le téléphone.', ` Ce sera à ${heure} : touchez alors « Arrêt ».`]
      : arrosage.alarme === 'horloge' && passerelleAppelee
        ? ['La passerelle ouvre l’Horloge : arrêtez-y aussi le minuteur.', ` Sinon elle sonnera à ${heure}, l’heure prévue au départ.`]
        : ['Arrêtez aussi le minuteur de l’Horloge du téléphone.', ` Sinon elle sonnera à ${heure}, l’heure prévue au départ.`];
  return (
    <p class="bandeau attention">
      <Icone nom="horloge" />
      <span>
        <b>{important}</b>
        {suite}
      </span>
    </p>
  );
}

/**
 * « Arrêter plus tôt » : les mm notés, ce que devient la ligne du planning
 * (§ 4.4), et ce qu'il reste à faire de l'alarme (§ 4.2, étage D).
 */
function FeuilleArrete({ arrete, passerelleAppelee, fermer }: { arrete: ArrosageRange; passerelleAppelee: boolean; fermer: () => void }) {
  const magasin = useMagasin();
  const { arrosage } = arrete;
  const notes = mmArroses(arrosage, arrosage.arreteLe ?? Date.now()) ?? 0;
  const jour = jourDeLArrosage(arrosage);
  const id = idDeLaLigne(jour, arrosage.facon, arrosage.zone);
  const aSaLigne = lignesDeLaSemaine(magasin, lundiDe(jour), Date.now()).some((l) => l.ligne.id === id);
  return (
    <Feuille titre={`${nomDe(arrete)} arrêté plus tôt`} fermer={fermer}>
      <p>
        <b>{`${ecrireMmDArrosage(notes)} mm notés`}</b>
        {` sur ${ecrireMmDArrosage(arrosage.mm)} mm demandés.`}
      </p>
      {aSaLigne && <p class="sous">La ligne du planning n’est pas cochée : vous pourrez démarrer le reste, ou la cocher si cela suffit.</p>}
      <RappelDeLAlarme arrete={arrete} passerelleAppelee={passerelleAppelee} />
      <button type="button" class="bouton principal grand" onClick={fermer}>
        C’est fait
      </button>
    </Feuille>
  );
}

/** Chrome n'a pas trouvé la passerelle, après un arrêt plus tôt ou un essai. */
function FeuillePasserelleAbsente({ fermer }: { fermer: () => void }) {
  return (
    <Feuille titre="La passerelle n’est pas installée" fermer={fermer}>
      <p>L’appli n’a pas pu joindre la passerelle : elle n’est pas installée sur ce téléphone.</p>
      <p class="bandeau attention">
        <Icone nom="horloge" />
        <span>
          <b>Si un minuteur de l’Horloge tourne encore pour un arrosage arrêté, arrêtez-le vous-même.</b>
          {' Tant que la passerelle manque, réglez l’Horloge à la main, ou choisissez « Sans passerelle » dans les réglages (« Alarme de fin d’arrosage »).'}
        </span>
      </p>
      <LienVersLaPasserelle />
      <button type="button" class="bouton principal grand" autoFocus onClick={fermer}>
        Compris
      </button>
    </Feuille>
  );
}

export function FeuilleApresArrosage({ feuille, fermer }: { feuille: FeuilleDArrosage; fermer: () => void }) {
  if (feuille.quoi === 'horloge') return <FeuilleHorloge departs={feuille.departs} pourquoi={feuille.pourquoi} fermer={fermer} />;
  if (feuille.quoi === 'arrete') return <FeuilleArrete arrete={feuille.arrete} passerelleAppelee={feuille.passerelleAppelee} fermer={fermer} />;
  return <FeuillePasserelleAbsente fermer={fermer} />;
}
