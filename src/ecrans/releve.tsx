/**
 * « Nouveau relevé » et « Modifier le relevé » (cahier des charges, § 4.6 ;
 * maquette version 17) : date et heure préremplies, index lu (clavier
 * numérique, virgule acceptée, trois décimales), « Compteur remplacé » et le
 * dernier index de l'ancien compteur, note facultative. Le relevé est
 * vérifié face au précédent et au suivant avant d'être gardé ; un refus dit
 * quoi corriger, et rien n'est gardé.
 *
 * « Supprimer ce relevé ? » : confirmation, puis les volumes autour sont
 * recalculés.
 */
import { useId, useState } from 'preact/hooks';
import { useMagasin } from '../donnees/contexte.ts';
import {
  avertissementAvantSuppression,
  COLLECTION_RELEVES,
  ecrireM3,
  lireLeReleve,
  nomDuCompteur,
  NOTE_LONGUEUR_MAX,
  saisieDuReleve,
  titreDuReleve,
  type Compteur,
  type ReleveRange,
  type Saisie,
} from '../metier/compteurs.ts';
import { dateHeureDeLaFerme } from '../metier/dates.ts';
import { Feuille } from './feuille.tsx';

const SAISIE_VIDE: Omit<Saisie, 'dateHeure'> = { index: '', remplace: false, ancienIndex: '', note: '' };

type ProprietesReleve = {
  compteur: Compteur;
  /** Le relevé à modifier ; absent pour un nouveau relevé. */
  modifie?: ReleveRange;
  /** Les autres relevés de ce compteur, pour le contrôle par date. */
  autres: readonly ReleveRange[];
  fermer: () => void;
  /** Le relevé est gardé : ce qu'il faut en dire à l'écran. */
  garde: (message: string) => void;
};

export function FeuilleReleve({ compteur, modifie, autres, fermer, garde }: ProprietesReleve) {
  const magasin = useMagasin();
  const [saisie, setSaisie] = useState<Saisie>(() => (modifie ? saisieDuReleve(modifie.releve) : { ...SAISIE_VIDE, dateHeure: dateHeureDeLaFerme(new Date()) }));
  const [refus, setRefus] = useState<string | null>(null);
  const id = useId();
  const maintenant = dateHeureDeLaFerme(new Date());

  const changer = (champ: keyof Saisie) => (evenement: Event) => {
    const element = evenement.currentTarget as HTMLInputElement;
    setSaisie((avant) => ({ ...avant, [champ]: element.type === 'checkbox' ? element.checked : element.value }));
  };

  function enregistrer(evenement: Event) {
    evenement.preventDefault();
    const lecture = lireLeReleve(
      compteur,
      saisie,
      autres.map((r) => r.releve),
      dateHeureDeLaFerme(new Date()),
    );
    if (!lecture.ok) {
      setRefus(lecture.message);
      return;
    }
    void magasin.modifier(COLLECTION_RELEVES, modifie?.id ?? crypto.randomUUID(), lecture.releve);
    garde(modifie ? 'Relevé modifié, volumes recalculés.' : 'Relevé enregistré.');
  }

  return (
    <Feuille titre={`${modifie ? 'Modifier le relevé' : 'Nouveau relevé'} : ${nomDuCompteur(compteur)}`} fermer={fermer}>
      <form class="pile" noValidate onSubmit={enregistrer}>
        <div class="champ">
          <label for={`${id}-date`}>Date et heure</label>
          <input id={`${id}-date`} type="datetime-local" max={maintenant} value={saisie.dateHeure} onInput={changer('dateHeure')} />
        </div>
        <div class="champ">
          <label for={`${id}-index`}>Index lu, en m³ (virgule acceptée)</label>
          <input
            id={`${id}-index`}
            class="champ-index"
            inputMode="decimal"
            autoComplete="off"
            placeholder="1234,567"
            autoFocus
            value={saisie.index}
            onInput={changer('index')}
          />
        </div>
        <label class="case">
          <input type="checkbox" checked={saisie.remplace} onChange={changer('remplace')} />
          Compteur remplacé
        </label>
        {saisie.remplace && (
          <div class="champ">
            <label for={`${id}-ancien`}>Dernier index de l’ancien compteur (facultatif, pour garder le bon volume)</label>
            <input id={`${id}-ancien`} class="champ-index" inputMode="decimal" autoComplete="off" value={saisie.ancienIndex} onInput={changer('ancienIndex')} />
            <p class="sous">Le volume compte l’ancien compteur jusqu’à ce dernier index, puis le nouveau depuis zéro.</p>
          </div>
        )}
        <div class="champ">
          <label for={`${id}-note`}>Note (facultatif)</label>
          <input id={`${id}-note`} maxLength={NOTE_LONGUEUR_MAX} value={saisie.note} onInput={changer('note')} />
        </div>
        {refus && (
          <p class="bandeau erreur" role="alert">
            {refus}
          </p>
        )}
        <button type="submit" class="bouton principal grand">
          Enregistrer
        </button>
        <button type="button" class="bouton contour plein" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Feuille>
  );
}

type ProprietesSuppression = {
  /** Le relevé à supprimer. */
  cible: ReleveRange;
  /** Tous les relevés de ce compteur, lui compris : pour dire ce que la suppression change. */
  releves: readonly ReleveRange[];
  fermer: () => void;
  garde: (message: string) => void;
};

export function FeuilleSuppression({ cible, releves, fermer, garde }: ProprietesSuppression) {
  const magasin = useMagasin();
  const avertissement = avertissementAvantSuppression(releves, cible.id);

  function supprimer() {
    void magasin.effacer(COLLECTION_RELEVES, cible.id);
    garde('Relevé supprimé, volumes recalculés.');
  }

  return (
    <Feuille titre="Supprimer ce relevé ?" fermer={fermer}>
      <p>{`${titreDuReleve(cible.releve)} : index ${ecrireM3(cible.releve.indexM3)} m³.`}</p>
      <p class="sous">Les volumes autour sont recalculés.</p>
      {avertissement && <p class="bandeau attention">{avertissement}</p>}
      <button type="button" class="bouton danger grand" onClick={supprimer}>
        Supprimer
      </button>
      <button type="button" class="bouton contour plein" onClick={fermer}>
        Annuler
      </button>
    </Feuille>
  );
}
