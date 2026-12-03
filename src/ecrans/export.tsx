/**
 * Les exports en tableur (cahier des charges, § 4.9 ; maquette version 17,
 * « Exporter : … » ; D-028) : un bouton ouvre la feuille d'export, avec la
 * période (au départ, la saison en cours : du 1er avril à aujourd'hui ; pour
 * le bilan, celle de la page, D-029), le début du fichier et « Télécharger
 * le fichier ». Le fichier part avec les téléchargements du navigateur ; la
 * feuille se ferme et le dit sous le bouton.
 */
import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { useMagasin, useMeteo } from '../donnees/contexte.ts';
import { tableurAExporter } from '../donnees/exports.ts';
import { etendueDeLaPeriode, PREMIER_JOUR_POSSIBLE, type Etendue } from '../metier/consommation.ts';
import { jourEnChiffres } from '../metier/dates.ts';
import { ecrireLeContenu, EXPORTS, type SorteDExport } from '../metier/exports.ts';
import { JOURS_D_HISTORIQUE } from '../metier/meteo.ts';
import { INCONNU } from '../metier/nombres.ts';
import { saisonEnCours } from '../metier/saison.ts';
import { debutDuTableur, ecrireTableur, TYPE_DU_TABLEUR } from '../metier/tableur.ts';
import { Feuille } from './feuille.tsx';
import { telecharger } from './telechargement.ts';

/** Le début du fichier montré dans la feuille : la ligne des titres et les trois suivantes, comme la maquette. */
const LIGNES_DE_L_APERCU = 4;

/** Ce que la feuille ajoute pour bien lire le fichier, selon ses données. */
const PRECISIONS: Readonly<Record<SorteDExport, string>> = {
  arrosages: `Une ligne cochée à la main n’a pas d’heure (« ${INCONNU} ») ; sa durée se calcule avec le mm/h des réglages.`,
  releves: 'Le volume de chaque relevé est compté depuis le relevé précédent du même compteur, même s’il est avant la période.',
  pluies: `Prévue, estimée et mesurée restent trois colonnes séparées. La pluie estimée n’est connue que pour les ${JOURS_D_HISTORIQUE} derniers jours (« ${INCONNU} » avant).`,
  bilan: 'Les m³ estimés (mm × surface) et les m³ lus aux compteurs sont deux tableaux séparés, jamais rapprochés.',
};

type ProprietesFeuille = { sorte: SorteDExport; periode?: Etendue; fermer: () => void; telecharge: (message: string) => void };

function FeuilleExport({ sorte, periode, fermer, telecharge }: ProprietesFeuille) {
  const magasin = useMagasin();
  const meteo = useMeteo();
  const id = useId();
  // L'heure de l'ouverture : la période et le fichier ne bougent pas pendant qu'on les lit.
  const [maintenant] = useState(() => Date.now());
  const aujourdHui = jourEnChiffres(new Date(maintenant));
  const [choisie, setChoisie] = useState<Etendue>(() => periode ?? saisonEnCours(aujourdHui));
  const etendue = etendueDeLaPeriode('choisie', aujourdHui, null, choisie);
  const tableur = etendue === null ? null : tableurAExporter(magasin, sorte, etendue, maintenant, meteo.lecture);

  function telechargerLeFichier() {
    if (tableur) telecharge(telecharger(ecrireTableur(tableur.lignes), TYPE_DU_TABLEUR, tableur.nom));
  }

  return (
    <Feuille titre={`Exporter : ${EXPORTS[sorte].titre}`} fermer={fermer}>
      <div class="periode-choisie">
        <div class="champ">
          <label for={`${id}-du`}>Du</label>
          <input id={`${id}-du`} type="date" min={PREMIER_JOUR_POSSIBLE} max={aujourdHui} value={choisie.du} onInput={(e) => setChoisie({ ...choisie, du: e.currentTarget.value })} />
        </div>
        <div class="champ">
          <label for={`${id}-au`}>Au</label>
          <input id={`${id}-au`} type="date" min={PREMIER_JOUR_POSSIBLE} max={aujourdHui} value={choisie.au} onInput={(e) => setChoisie({ ...choisie, au: e.currentTarget.value })} />
        </div>
      </div>
      {tableur === null ? (
        <p class="sous">Indiquez les deux dates de la période.</p>
      ) : (
        <>
          <p class="sous">Fichier tableur (.csv), séparateur point-virgule, virgule pour les décimales : il s’ouvre tel quel dans un tableur français. Début du fichier :</p>
          <pre class="apercu-tableur">{debutDuTableur(tableur.lignes, LIGNES_DE_L_APERCU)}</pre>
          <p class="nom-de-fichier">{ecrireLeContenu(sorte, tableur)}</p>
          <p class="sous">{PRECISIONS[sorte]}</p>
        </>
      )}
      <button type="button" class="bouton principal grand" disabled={tableur === null} onClick={telechargerLeFichier}>
        Télécharger le fichier
      </button>
      <button type="button" class="bouton contour plein" onClick={fermer}>
        Annuler
      </button>
    </Feuille>
  );
}

type ProprietesBouton = { sorte: SorteDExport; classe: string; children: ComponentChildren; /** La période de départ, sinon la saison en cours. */ periode?: Etendue };

/** Le bouton qui ouvre la feuille d'export, et, une fois le fichier téléchargé, ce qu'il est devenu. */
export function BoutonExport({ sorte, classe, children, periode }: ProprietesBouton) {
  const [ouverte, setOuverte] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const ouvrir = () => {
    setMessage(null);
    setOuverte(true);
  };
  const telecharge = (texte: string) => {
    setOuverte(false);
    setMessage(texte);
  };
  return (
    <>
      <button type="button" class={classe} onClick={ouvrir}>
        {children}
      </button>
      {message && (
        <p class="statut nom-de-fichier" role="status">
          {message}
        </p>
      )}
      {ouverte && <FeuilleExport sorte={sorte} periode={periode} fermer={() => setOuverte(false)} telecharge={telecharge} />}
    </>
  );
}
