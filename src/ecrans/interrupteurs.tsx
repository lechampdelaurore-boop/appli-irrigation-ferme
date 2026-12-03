/**
 * Les réglages oui ou non de toute l'appli, en interrupteurs (maquette
 * version 17) : « Proposer les mm d'après la météo » (§ 4.3), éteint par
 * défaut, « Reprendre la semaine passée automatiquement » (§ 4.5 bis,
 * D-027), allumé par défaut, ceux des alertes météo (§ 4.7,
 * src/ecrans/reglages-alertes.tsx) et le rappel du soir (§ 4.2 bis, D-039,
 * src/ecrans/programmateur.tsx). Chacun dit ce qu'il fait, allumé ou
 * éteint.
 */
import { useId } from 'preact/hooks';
import { lireReglage, useMagasin } from '../donnees/contexte.ts';
import { CLE_PROPOSER_MM, CLE_REPRISE_AUTO } from '../metier/reglages.ts';

export function Interrupteur({ cle, nom, allume, eteint }: { cle: string; nom: string; allume: string; eteint: string }) {
  const magasin = useMagasin();
  const oui = lireReglage(magasin, cle) === true;
  const idNote = useId();
  return (
    <label class="case interrupteur">
      <input type="checkbox" role="switch" checked={oui} aria-describedby={idNote} onChange={(evenement) => void magasin.modifier('reglages', cle, evenement.currentTarget.checked)} />
      <span class="pile-serree">
        <b>{nom}</b>
        <span id={idNote} class="sous">
          {oui ? allume : eteint}
        </span>
      </span>
    </label>
  );
}

/** L'option « Proposer les mm d'après la météo », allumée une fois pour toute l'appli (§ 4.3). */
export function InterrupteurProposerMm() {
  return (
    <Interrupteur
      cle={CLE_PROPOSER_MM}
      nom="Proposer les mm d’après la météo"
      allume="Allumé pour toute l’appli. Le chiffre de la météo s’affiche à côté du vôtre, jamais à sa place."
      eteint="Éteint. Vos mm restent les seuls."
    />
  );
}

/** Le réglage « Reprendre la semaine passée automatiquement » (§ 4.5 bis), allumé par défaut. */
export function InterrupteurReprise() {
  return (
    <Interrupteur
      cle={CLE_REPRISE_AUTO}
      nom="Reprendre la semaine passée automatiquement"
      allume="Allumé. Chaque nouvelle semaine reprend la précédente (mêmes zones, jours et mm, cases décochées, échange nord/sud des blocs). Vous corrigez en cochant et décochant."
      eteint="Éteint. Chaque nouvelle semaine commence vide ; « Tout remettre pour la semaine suivante » la remplit à la demande."
    />
  );
}
