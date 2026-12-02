/**
 * La carte « Alarme de fin d'arrosage » des réglages (cahier des charges,
 * § 4.2, étage D ; maquette version 17 ; D-004, D-012, D-023) : ce qui
 * sonne à la fin d'un arrosage, et, sur le téléphone, un essai de bout en
 * bout (l'appli appelle la passerelle, qui fait sonner dans une minute).
 * L'Horloge, réglée par la passerelle, au départ (D-004) ; le choix final
 * revient au porteur, après son essai.
 */
import { useId, useState } from 'preact/hooks';
import { lecteurDesReglages } from '../donnees/arrosages.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { ecrireHeure } from '../metier/dates.ts';
import { lienMinuteur } from '../metier/passerelle.ts';
import { CLE_SONNERIE, SONNERIES, sonnerieChoisie, type Sonnerie } from '../metier/reglages.ts';
import { MILLISECONDES_PAR_MINUTE } from '../metier/temps.ts';
import { LienVersLaPasserelle } from './arrosage.tsx';
import { appelerLaPasserelle, surAndroid } from './passerelle.ts';

/** L'essai sonne une minute après l'appui : le temps de verrouiller le téléphone. */
const DELAI_DE_L_ESSAI_MS = MILLISECONDES_PAR_MINUTE;

const CHOIX: Readonly<Record<Sonnerie, { libelle: string; texte: string }>> = {
  horloge: {
    libelle: 'L’Horloge du téléphone, réglée par la passerelle (par défaut)',
    texte:
      'La petite application « passerelle », installée sur votre téléphone, règle le minuteur de l’Horloge. C’est l’Horloge qui sonne, écran verrouillé, appli fermée, sans réseau, jusqu’à votre appui sur Arrêt.',
  },
  passerelle: {
    libelle: 'La passerelle elle-même (secours, à l’essai)',
    texte:
      'La petite application « passerelle », installée sur votre téléphone, sonne elle-même, écran verrouillé, appli fermée, sans réseau, jusqu’à votre appui sur Arrêt.',
  },
  'sans-passerelle': {
    libelle: 'Sans passerelle : je règle l’Horloge moi-même',
    texte: 'Au démarrage d’un arrosage, l’appli vous écrit en très gros la durée à régler vous-même dans l’Horloge.',
  },
};

export function CarteAlarme() {
  const magasin = useMagasin();
  const choix = sonnerieChoisie(lecteurDesReglages(magasin));
  const [essai, setEssai] = useState<string | null>(null);
  const idTitre = useId();
  const android = surAndroid();

  const essayer = (sonnerie: Exclude<Sonnerie, 'sans-passerelle'>) => {
    const maintenant = Date.now();
    const fin = maintenant + DELAI_DE_L_ESSAI_MS;
    const lien = lienMinuteur([{ id: `essai-${crypto.randomUUID()}`, fin, nom: 'Essai de l’appli' }], sonnerie, maintenant);
    if (!lien) return;
    setEssai(`Essai envoyé à la passerelle : ça doit sonner vers ${ecrireHeure(new Date(fin))}, jusqu’à votre appui sur Arrêt.`);
    appelerLaPasserelle(lien);
  };

  return (
    <section class="bloc" aria-labelledby={idTitre}>
      <h2 id={idTitre}>Alarme de fin d’arrosage</h2>
      <p class="sous">{CHOIX[choix].texte}</p>
      <fieldset class="choix-sonnerie">
        <legend>Ce qui sonne à la fin d’un arrosage</legend>
        {SONNERIES.map((sonnerie) => (
          <label key={sonnerie} class="case">
            <input
              type="radio"
              name="sonnerie"
              checked={choix === sonnerie}
              onChange={() => {
                setEssai(null);
                void magasin.modifier('reglages', CLE_SONNERIE, sonnerie);
              }}
            />
            {CHOIX[sonnerie].libelle}
          </label>
        ))}
      </fieldset>
      {choix !== 'sans-passerelle' && android && (
        <>
          <button type="button" class="bouton contour plein" onClick={() => essayer(choix)}>
            Essayer l’alarme dans 1 minute
          </button>
          {essai && <p role="status">{essai}</p>}
        </>
      )}
      {choix !== 'sans-passerelle' && !android && (
        <p class="sous">Sur cet appareil, l’appli ne peut pas appeler la passerelle : un arrosage démarré ici vous demande de régler vous-même l’Horloge du téléphone.</p>
      )}
      <LienVersLaPasserelle />
    </section>
  );
}
