/**
 * La carte « Fichiers et tableurs » des réglages (maquette version 17 ;
 * cahier des charges, § 4.9 et § 7 bis) : exporter toutes les données dans un
 * fichier, et les remplacer par celles d'un fichier, après confirmation. Les
 * exports tableur (arrosages, compteurs) arrivent avec l'étape 9.
 */
import { useRef, useState } from 'preact/hooks';
import { useMagasin, useSynchro } from '../donnees/contexte.ts';
import { ecrireSauvegarde, issueDeLImport, lireSauvegarde, MESSAGES_DE_REFUS, nomDuFichier, TAILLE_MAX_OCTETS, type Sauvegarde } from '../donnees/sauvegarde.ts';
import { ecrireQuand } from '../metier/dates.ts';
import { pluriel } from '../metier/nombres.ts';
import { MILLISECONDES_PAR_MINUTE } from '../metier/temps.ts';

type Etat = { quoi: 'repos'; message?: string } | { quoi: 'confirmation'; sauvegarde: Sauvegarde } | { quoi: 'remplacement' };

function surLAppareil(nom: Sauvegarde['appareilNom']): string {
  return nom === 'téléphone' ? 'sur le téléphone' : 'sur l’ordinateur';
}

export function CarteFichiers() {
  const magasin = useMagasin();
  const synchro = useSynchro();
  const champ = useRef<HTMLInputElement>(null);
  const [etat, setEtat] = useState<Etat>({ quoi: 'repos' });

  function exporter() {
    const maintenant = new Date();
    const fichier = new Blob([ecrireSauvegarde(magasin.toutesLesLignes(), maintenant.getTime(), magasin.appareil.nom)], { type: 'application/json' });
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(fichier);
    lien.download = nomDuFichier(maintenant);
    lien.click();
    // Le navigateur a lu le fichier bien avant : la mémoire qu'il occupe est rendue.
    setTimeout(() => URL.revokeObjectURL(lien.href), MILLISECONDES_PAR_MINUTE);
    setEtat({ quoi: 'repos', message: `Fichier « ${lien.download} » prêt : votre navigateur l’enregistre avec vos téléchargements.` });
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
      <button type="button" class="bouton contour plein" onClick={exporter}>
        Exporter toutes mes données (fichier)
      </button>
      <button type="button" class="bouton contour plein" disabled={etat.quoi === 'remplacement'} onClick={() => champ.current?.click()}>
        Importer un fichier de données
      </button>
      <input ref={champ} type="file" accept=".json,application/json" hidden onChange={(evenement) => void lire(evenement)} />
      <p class="sous">Le fichier protège d’une erreur : gardez-le en lieu sûr. L’importer remplace toutes les données de l’appli, après confirmation.</p>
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
