/**
 * Ce qui relie les écrans des arrosages au minuteur (cahier des charges,
 * § 4.2 ; maquette version 17 ; D-022) : démarrer, depuis « Irriguer
 * maintenant » ou depuis la zone suivante proposée à la fin, et les feuilles
 * qui suivent un départ ou un arrêt plus tôt. Elles sont montrées par
 * l'appli, par-dessus l'écran où l'on revient.
 */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { demarrerArrosages } from '../donnees/arrosages.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import { dureeDe, ecrireMmDArrosage, finDe, mmArroses, type ArrosageRange, type Depart } from '../metier/arrosages.ts';
import { ecrireHeure } from '../metier/dates.ts';
import { ecrireDuree } from '../metier/duree.ts';
import { zoneParId } from '../metier/zones.ts';
import { Feuille } from './feuille.tsx';
import { sonnerie } from './sonnerie.ts';

/** Ce qui suit un départ (« Réglez votre Horloge ») ou un arrêt plus tôt. */
export type FeuilleDArrosage = { quoi: 'horloge'; departs: ArrosageRange[] } | { quoi: 'arrete'; arrete: ArrosageRange };

export const MontrerFeuilleContexte = createContext<(feuille: FeuilleDArrosage) => void>(() => undefined);

export type DepartPret = Extract<Depart, { ok: true }>;

/** Démarre des zones ensemble ; la feuille qui suit dit comment l'alarme sonnera. */
export function useDemarrer(): (departs: readonly DepartPret[]) => Promise<void> {
  const magasin = useMagasin();
  const montrer = useContext(MontrerFeuilleContexte);
  return async (departs) => {
    // Un geste : le son de la fin pourra jouer plus tard (étage B).
    sonnerie.deverrouiller();
    const demandes = departs.map((d) => ({ zone: d.zone.id, facon: d.facon, mm: d.mm, mmParHeure: d.mmParHeure }));
    const ranges = await demarrerArrosages(magasin, demandes, 'sans-passerelle', Date.now());
    montrer({ quoi: 'horloge', departs: ranges });
  };
}

const nomDe = (r: ArrosageRange) => zoneParId(r.arrosage.zone)?.nom ?? r.arrosage.zone;

/**
 * Sans passerelle reliée, l'appli ne peut pas régler l'alarme : elle écrit en
 * très gros la durée à régler dans l'Horloge (§ 4.2, étage D : « Réglez
 * votre Horloge sur 43 min »).
 */
function FeuilleHorloge({ departs, fermer }: { departs: readonly ArrosageRange[]; fermer: () => void }) {
  const [seul] = departs;
  const titre = departs.length === 1 && seul ? `Réglez votre Horloge sur ${ecrireDuree(dureeDe(seul.arrosage))}` : 'Réglez votre Horloge : un minuteur par zone';
  return (
    <Feuille titre={titre} fermer={fermer}>
      <p class="sous">
        {`La passerelle n’est pas encore reliée à l’appli : réglez vous-même ${departs.length === 1 ? 'un minuteur' : 'un minuteur par zone'} dans l’Horloge du téléphone.`}
      </p>
      <ul class="horloges">
        {departs.map((r) => (
          <li key={r.id} class="horloge-a-regler">
            <b>{nomDe(r)}</b>
            <span class="duree-geante">{ecrireDuree(dureeDe(r.arrosage))}</span>
          </li>
        ))}
      </ul>
      <p class="sous">L’appli compte quand même le temps et notera l’arrosage à la fin. Si elle est ouverte à ce moment-là, elle sonne aussi.</p>
      <button type="button" class="bouton principal grand" onClick={fermer}>
        C’est réglé
      </button>
    </Feuille>
  );
}

/** « Arrêter plus tôt » : les mm notés, et le rappel d'arrêter aussi l'Horloge (§ 4.4 : une feuille à confirmer). */
function FeuilleArrete({ arrete, fermer }: { arrete: ArrosageRange; fermer: () => void }) {
  const { arrosage } = arrete;
  const notes = mmArroses(arrosage, arrosage.arreteLe ?? Date.now()) ?? 0;
  return (
    <Feuille titre={`${nomDe(arrete)} arrêté plus tôt`} fermer={fermer}>
      <p>
        <b>{`${ecrireMmDArrosage(notes)} mm notés`}</b>
        {` sur ${ecrireMmDArrosage(arrosage.mm)} mm demandés.`}
      </p>
      {arrosage.alarme !== 'passerelle' && (
        <p class="bandeau attention">
          <Icone nom="horloge" />
          <span>
            <b>Arrêtez aussi le minuteur de l’Horloge du téléphone.</b>
            {` Sinon elle sonnera à ${ecrireHeure(new Date(finDe(arrosage)))}, l’heure prévue au départ.`}
          </span>
        </p>
      )}
      <button type="button" class="bouton principal grand" onClick={fermer}>
        C’est fait
      </button>
    </Feuille>
  );
}

export function FeuilleApresArrosage({ feuille, fermer }: { feuille: FeuilleDArrosage; fermer: () => void }) {
  return feuille.quoi === 'horloge' ? <FeuilleHorloge departs={feuille.departs} fermer={fermer} /> : <FeuilleArrete arrete={feuille.arrete} fermer={fermer} />;
}
