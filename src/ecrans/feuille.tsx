/**
 * Une feuille qui monte du bas de l'écran, comme dans la maquette version 17
 * (« Nouveau relevé », « Supprimer ce relevé ? ») : collée en bas sur le
 * téléphone, au milieu sur l'ordinateur. C'est un `<dialog>` du navigateur
 * ouvert en « modal » : le reste de la page est hors d'atteinte, Échap et le
 * geste « retour » d'Android la ferment, le focus y entre (sur le champ
 * marqué `autoFocus`), puis revient au bouton qui l'a ouverte.
 */
import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';

export function Feuille({ titre, fermer, children }: { titre: string; fermer: () => void; children: ComponentChildren }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const idTitre = useId();

  // Ouverte avant d'être peinte : ni éclair d'une feuille fermée, ni focus en retard.
  useLayoutEffect(() => {
    const element = dialogue.current;
    if (element && !element.open) element.showModal();
    // Fermée avant de quitter la page : le navigateur rend le focus au bouton qui l'a ouverte.
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialogue}
      class="feuille"
      aria-labelledby={idTitre}
      onCancel={(evenement) => {
        // Échap ou « retour » : la feuille se ferme par l'écran, comme avec « Annuler ».
        evenement.preventDefault();
        fermer();
      }}
      onClick={(evenement) => {
        // Le voile autour de la feuille : le contenu, lui, est dans la boîte intérieure.
        if (evenement.target === evenement.currentTarget) fermer();
      }}
    >
      <div class="feuille-contenu">
        <h2 id={idTitre}>{titre}</h2>
        {children}
      </div>
    </dialog>
  );
}
