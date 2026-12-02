/**
 * « Noter la pluie » et « Modifier la pluie » (cahier des charges, § 4.8 ;
 * maquette version 17 ; D-021) : le jour (aujourd'hui par défaut, hier d'un
 * toucher, ou un autre jour passé), les mm lus sur le pluviomètre (clavier
 * numérique, virgule acceptée, une décimale au plus) et une note facultative.
 * La pluie notée remplace l'estimation du modèle pour ce jour dans le
 * déficit. Une pluie déjà notée se modifie (même son jour, si elle a été
 * notée au mauvais) ou se supprime ; une pluie notée sur un jour qui en a
 * déjà une la remplace, et la feuille le dit avant.
 */
import { useId, useState } from 'preact/hooks';
import { useMagasin } from '../donnees/contexte.ts';
import { ajouterJours, ecrireJourEtDate } from '../metier/calendrier.ts';
import { NOTE_LONGUEUR_MAX } from '../metier/compteurs.ts';
import { ecrireMm } from '../metier/meteo.ts';
import { COLLECTION_PLUIES, estPluieNoteeValide, lireLaPluie, PREMIER_JOUR_DE_PLUIE, saisieDeLaPluie, type PluieNotee, type SaisieDePluie } from '../metier/pluie.ts';
import { Feuille } from './feuille.tsx';

type Proprietes = {
  /** La pluie à modifier ; absente pour en noter une nouvelle. */
  modifiee?: { jour: string; pluie: PluieNotee };
  /** Le jour à la ferme. */
  aujourdHui: string;
  fermer: () => void;
  /** La pluie est gardée (ou supprimée) : ce qu'il faut en dire à l'écran. */
  garde: (message: string) => void;
};

export function FeuillePluie({ modifiee, aujourdHui, fermer, garde }: Proprietes) {
  const magasin = useMagasin();
  const [saisie, setSaisie] = useState<SaisieDePluie>(() => (modifiee ? saisieDeLaPluie(modifiee.jour, modifiee.pluie) : { jour: aujourdHui, mm: '', note: '' }));
  const [refus, setRefus] = useState<string | null>(null);
  const id = useId();
  const hier = ajouterJours(aujourdHui, -1);
  // La pluie déjà notée au jour choisi, qui sera remplacée ; pas celle qu'on modifie.
  const dejaNotee = saisie.jour === modifiee?.jour ? undefined : magasin.valeur(COLLECTION_PLUIES, saisie.jour);

  const changer = (champ: keyof SaisieDePluie) => (evenement: Event) => {
    const valeur = (evenement.currentTarget as HTMLInputElement).value;
    setSaisie((avant) => ({ ...avant, [champ]: valeur }));
  };
  const choisirLeJour = (jour: string) => setSaisie((avant) => ({ ...avant, jour }));

  function enregistrer(evenement: Event) {
    evenement.preventDefault();
    const lecture = lireLaPluie(saisie, aujourdHui);
    if (!lecture.ok) {
      setRefus(lecture.message);
      return;
    }
    const mm = ecrireMm(lecture.pluie.mm);
    if (modifiee && modifiee.jour !== lecture.jour) {
      // Notée au mauvais jour : elle quitte l'ancien pour le nouveau.
      void magasin.effacer(COLLECTION_PLUIES, modifiee.jour);
      void magasin.modifier(COLLECTION_PLUIES, lecture.jour, lecture.pluie);
      garde(`Pluie du ${ecrireJourEtDate(modifiee.jour)} déplacée au ${ecrireJourEtDate(lecture.jour)} : ${mm} mm.`);
      return;
    }
    void magasin.modifier(COLLECTION_PLUIES, lecture.jour, lecture.pluie);
    garde(`Pluie du ${ecrireJourEtDate(lecture.jour)} enregistrée : ${mm} mm.`);
  }

  function supprimer() {
    if (!modifiee) return;
    void magasin.effacer(COLLECTION_PLUIES, modifiee.jour);
    garde(`Pluie du ${ecrireJourEtDate(modifiee.jour)} supprimée : le déficit reprend l’estimation du modèle.`);
  }

  return (
    <Feuille titre={modifiee ? `Modifier la pluie du ${ecrireJourEtDate(modifiee.jour)}` : 'Noter la pluie'} fermer={fermer}>
      <form class="pile" noValidate onSubmit={enregistrer}>
        <div class="pilules" role="group" aria-label="Aujourd’hui ou hier">
          <button type="button" aria-pressed={saisie.jour === aujourdHui} onClick={() => choisirLeJour(aujourdHui)}>
            Aujourd’hui
          </button>
          <button type="button" aria-pressed={saisie.jour === hier} onClick={() => choisirLeJour(hier)}>
            Hier
          </button>
        </div>
        <div class="champ">
          <label for={`${id}-jour`}>Jour de la pluie</label>
          <input id={`${id}-jour`} type="date" min={PREMIER_JOUR_DE_PLUIE} max={aujourdHui} value={saisie.jour} onInput={changer('jour')} />
        </div>
        <div class="champ">
          <label for={`${id}-mm`}>mm lus sur votre pluviomètre (virgule acceptée)</label>
          <input id={`${id}-mm`} class="champ-index" inputMode="decimal" autoComplete="off" placeholder="4,5" autoFocus value={saisie.mm} onInput={changer('mm')} />
        </div>
        <div class="champ">
          <label for={`${id}-note`}>Note (facultatif)</label>
          <input id={`${id}-note`} maxLength={NOTE_LONGUEUR_MAX} value={saisie.note} onInput={changer('note')} />
        </div>
        {estPluieNoteeValide(saisie.jour, dejaNotee) && (
          <p class="bandeau attention">{`Une pluie est déjà notée ce jour-là (${ecrireMm(dejaNotee.mm)} mm) : elle sera remplacée.`}</p>
        )}
        <p class="sous">Remplace l’estimation du modèle pour ce jour dans le déficit.</p>
        {refus && (
          <p class="bandeau erreur" role="alert">
            {refus}
          </p>
        )}
        <button type="submit" class="bouton principal grand">
          Enregistrer
        </button>
        {modifiee && (
          <button type="button" class="bouton danger grand" onClick={supprimer}>
            Supprimer cette pluie
          </button>
        )}
        <button type="button" class="bouton contour plein" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Feuille>
  );
}
