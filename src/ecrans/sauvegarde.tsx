/**
 * La carte « Fichiers et tableurs » des réglages (maquette version 17 ;
 * cahier des charges, § 4.9 et § 7 bis) : exporter les arrosages faits et
 * les relevés des compteurs en tableur (D-028) ; exporter toutes les données
 * dans un fichier, et les remplacer par celles d'un fichier, après
 * confirmation. Et le rappel d'export de la page Météo, une fois par mois
 * (D-030).
 */
import { useRef, useState } from 'preact/hooks';
import { useMagasin, useSynchro } from '../donnees/contexte.ts';
import type { Magasin } from '../donnees/magasin.ts';
import { dernierExport, noterLeReport, noterLExport, rappelDExportDu } from '../donnees/rappel-export.ts';
import { ecrireSauvegarde, issueDeLImport, lireSauvegarde, MESSAGES_DE_REFUS, nomDuFichier, TAILLE_MAX_OCTETS, type Sauvegarde } from '../donnees/sauvegarde.ts';
import { Icone } from '../icones.tsx';
import { ecrireQuand } from '../metier/dates.ts';
import { pluriel } from '../metier/nombres.ts';
import { ecrireLeDernierFichier, ecrireLeReport } from '../metier/rappel-export.ts';
import { BoutonExport } from './export.tsx';
import { telecharger } from './telechargement.ts';

type Etat = { quoi: 'repos'; message?: string } | { quoi: 'confirmation'; sauvegarde: Sauvegarde } | { quoi: 'remplacement' };

function surLAppareil(nom: Sauvegarde['appareilNom']): string {
  return nom === 'téléphone' ? 'sur le téléphone' : 'sur l’ordinateur';
}

/**
 * Exporte toutes les données dans un fichier et note l'export, que le
 * fichier contient : le rappel s'éteint pour un mois. Rend ce qui est dit
 * sous le bouton.
 */
function exporterLesDonnees(magasin: Magasin): string {
  const maintenant = new Date();
  noterLExport(magasin, maintenant);
  const contenu = ecrireSauvegarde(magasin.toutesLesLignes(), maintenant.getTime(), magasin.appareil.nom);
  return telecharger(contenu, 'application/json', nomDuFichier(maintenant));
}

/**
 * Le rappel d'export, sur la page Météo (§ 4.9, D-030) : un mois après le
 * dernier fichier, « Exporter le fichier » le fait tout de suite, « Plus
 * tard » le repousse d'une semaine ; ce qui s'est passé reste dit à sa
 * place.
 */
export function RappelDExport({ maintenant }: { maintenant: Date }) {
  const magasin = useMagasin();
  const [message, setMessage] = useState<string | null>(null);
  if (message) {
    return (
      <p class="statut nom-de-fichier" role="status">
        {message}
      </p>
    );
  }
  if (!rappelDExportDu(magasin, maintenant)) return null;
  return (
    <section class="bandeau info" aria-labelledby="titre-rappel-export">
      <Icone nom="info" />
      <div class="pile">
        <p id="titre-rappel-export">
          <b>Pensez à exporter vos données</b>
        </p>
        <p>{`${ecrireLeDernierFichier(dernierExport(magasin), maintenant)} Le fichier protège d’une erreur : gardez-le en lieu sûr.`}</p>
        <div class="rangee-boutons">
          <button type="button" class="bouton" onClick={() => setMessage(exporterLesDonnees(magasin))}>
            Exporter le fichier
          </button>
          <button type="button" class="bouton contour" onClick={() => setMessage(ecrireLeReport(noterLeReport(magasin, new Date())))}>
            Plus tard
          </button>
        </div>
      </div>
    </section>
  );
}

export function CarteFichiers() {
  const magasin = useMagasin();
  const synchro = useSynchro();
  const champ = useRef<HTMLInputElement>(null);
  const [etat, setEtat] = useState<Etat>({ quoi: 'repos' });

  function exporter() {
    setEtat({ quoi: 'repos', message: exporterLesDonnees(magasin) });
  }

  async function lire(evenement: Event) {
    const entree = evenement.currentTarget as HTMLInputElement;
    const fichier = entree.files?.[0];
    // Le même fichier pourra être choisi de nouveau.
    entree.value = '';
    if (!fichier) return;
    if (fichier.size > TAILLE_MAX_OCTETS) {
      setEtat({ quoi: 'repos', message: MESSAGES_DE_REFUS['trop-gros'] });
      return;
    }
    let texte: string;
    try {
      texte = await fichier.text();
    } catch {
      setEtat({ quoi: 'repos', message: MESSAGES_DE_REFUS.illisible });
      return;
    }
    const lecture = lireSauvegarde(texte);
    setEtat(lecture.ok ? { quoi: 'confirmation', sauvegarde: lecture.sauvegarde } : { quoi: 'repos', message: MESSAGES_DE_REFUS[lecture.refus] });
  }

  async function remplacer(sauvegarde: Sauvegarde) {
    setEtat({ quoi: 'remplacement' });
    // D'abord recevoir ce que l'autre appareil a noté : tout sera remplacé.
    await synchro.synchroniser();
    const issue = issueDeLImport(synchro.etat);
    if (!issue.remplacer) {
      setEtat({ quoi: 'repos', message: issue.message });
      return;
    }
    try {
      await magasin.remplacerTout(sauvegarde.lignes);
      setEtat({ quoi: 'repos', message: issue.message });
    } catch {
      setEtat({ quoi: 'repos', message: 'L’import n’a pas abouti : rechargez la page, puis réessayez.' });
    }
  }

  return (
    <section class="bloc" aria-labelledby="titre-fichiers">
      <h2 id="titre-fichiers">Fichiers et tableurs</h2>
      <BoutonExport sorte="arrosages" classe="bouton plein">
        Exporter les arrosages faits
      </BoutonExport>
      <BoutonExport sorte="releves" classe="bouton plein">
        Exporter les relevés de compteurs
      </BoutonExport>
      <button type="button" class="bouton contour plein" onClick={exporter}>
        Exporter toutes mes données (fichier)
      </button>
      <button type="button" class="bouton contour plein" disabled={etat.quoi === 'remplacement'} onClick={() => champ.current?.click()}>
        Importer un fichier de données
      </button>
      <input ref={champ} type="file" accept=".json,application/json" hidden onChange={(evenement) => void lire(evenement)} />
      <p class="sous">{`${ecrireLeDernierFichier(dernierExport(magasin), new Date())} Rappel une fois par mois, sur la page Météo.`}</p>
      <p class="sous">
        La copie automatique protège déjà d’un téléphone perdu ; le fichier protège d’une erreur : gardez-le en lieu sûr. L’importer remplace toutes les données de l’appli, après
        confirmation.
      </p>
      {etat.quoi === 'confirmation' && (
        <div class="bandeau attention" role="alert">
          <div class="pile">
            <p>
              <b>Remplacer toutes les données de l’appli par celles de ce fichier ?</b>
            </p>
            <p>{`Sauvegarde faite ${ecrireQuand(new Date(etat.sauvegarde.exporteeLe), new Date())} ${surLAppareil(etat.sauvegarde.appareilNom)} : ${pluriel(etat.sauvegarde.lignes.length, 'donnée', 'données')}. Ce qui a été noté depuis sera remplacé.`}</p>
            <button type="button" class="bouton" onClick={() => void remplacer(etat.sauvegarde)}>
              Remplacer
            </button>
            <button type="button" class="bouton contour" onClick={() => setEtat({ quoi: 'repos', message: 'Import annulé : rien n’a été changé.' })}>
              Annuler
            </button>
          </div>
        </div>
      )}
      {etat.quoi === 'remplacement' && <p role="status">Remplacement en cours…</p>}
      {etat.quoi === 'repos' && etat.message && <p role="status">{etat.message}</p>}
    </section>
  );
}
