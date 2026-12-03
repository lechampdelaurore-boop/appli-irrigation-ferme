/**
 * Ce que la synchronisation dit à l'écran (cahier des charges, § 7 ;
 * maquette version 17) : « Hors réseau » dans la barre du haut, la connexion
 * expirée avec « Se reconnecter », et la modification faite ailleurs qui a
 * remplacé une saisie de cet appareil (« modifié sur l'ordinateur à
 * 18 h 12 »). Jamais rien de technique.
 */
import { ADRESSE_DE_CONNEXION } from '../donnees/connexion.ts';
import { useMagasin, useSynchro } from '../donnees/contexte.ts';
import type { Magasin } from '../donnees/magasin.ts';
import type { EtatSynchro, RemplacementVu } from '../donnees/synchro.ts';
import { Icone } from '../icones.tsx';
import { COLLECTION_PURGE, estPurgeValide } from '../metier/alertes.ts';
import { COLLECTION_ARROSAGES, estArrosageValide, nomDeLaFacon } from '../metier/arrosages.ts';
import { ecrireJourDuMois, ecrireJourEtDate } from '../metier/calendrier.ts';
import { COLLECTION_COCHES, estCocheValide, lireIdDeLaLigne } from '../metier/cases.ts';
import { COLLECTION_RELEVES, estReleveValide, nomDuCompteur } from '../metier/compteurs.ts';
import { capitale, ecrireQuand } from '../metier/dates.ts';
import { COLLECTION_PLANNING, ecrireLaSemaine, lireIdDuPlan } from '../metier/planning.ts';
import { COLLECTION_PLUIES } from '../metier/pluie.ts';
import { REGLAGES } from '../metier/reglages.ts';
import { COLLECTION_SEMAINES, estMarqueValide } from '../metier/semaines.ts';
import { zoneParId } from '../metier/zones.ts';

/**
 * « Réglage « … » modifié », « Relevé « Forage » du 6 juillet modifié »,
 * « Arrosage de B1 nord arrêté plus tôt », « Planning : B1 nord
 * (aspersion), semaine du 30 novembre, modifié », « Case « fait » : B1 nord
 * (aspersion), mercredi 2 décembre, cochée » (ou « pas faite : remise au
 * soir du jeudi 3 décembre »), « Purge du circuit d'eau notée » : ce qui a
 * changé, en mots.
 */
function ceQuiAChange(r: RemplacementVu, magasin: Magasin): string {
  if (r.collection === 'reglages') return `Réglage « ${REGLAGES.get(r.id)?.libelle ?? r.id} » modifié`;
  if (r.collection === COLLECTION_RELEVES) {
    const releve = magasin.valeur(r.collection, r.id);
    return estReleveValide(releve) ? `Relevé « ${nomDuCompteur(releve.compteur)} » du ${ecrireJourDuMois(releve.dateHeure)} modifié` : 'Un relevé de compteur supprimé';
  }
  if (r.collection === COLLECTION_PLUIES) {
    const jour = ecrireJourDuMois(`${r.id}T00:00`);
    return magasin.valeur(r.collection, r.id) === undefined ? `Pluie notée du ${jour} supprimée` : `Pluie notée du ${jour} modifiée`;
  }
  if (r.collection === COLLECTION_ARROSAGES) {
    const arrosage = magasin.valeur(r.collection, r.id);
    if (!estArrosageValide(arrosage)) return 'Un arrosage supprimé';
    const nom = zoneParId(arrosage.zone)?.nom ?? arrosage.zone;
    return arrosage.arreteLe === null ? `Arrosage de ${nom} modifié` : `Arrosage de ${nom} arrêté plus tôt`;
  }
  if (r.collection === COLLECTION_PLANNING) {
    const cle = lireIdDuPlan(r.id);
    if (!cle) return `${r.id} modifié`;
    const quoi = `Planning : ${cle.zone.nom} (${nomDeLaFacon(cle.facon).toLowerCase()}), ${ecrireLaSemaine(cle.lundi)}`;
    return magasin.valeur(r.collection, r.id) === undefined ? `${quoi}, zone décochée` : `${quoi}, modifié`;
  }
  if (r.collection === COLLECTION_COCHES) {
    const cle = lireIdDeLaLigne(r.id);
    if (!cle) return `${r.id} modifié`;
    const quoi = `Case « fait » : ${cle.zone.nom} (${nomDeLaFacon(cle.facon).toLowerCase()}), ${ecrireJourEtDate(cle.jour)}`;
    const coche = magasin.valeur(r.collection, r.id);
    if (coche === undefined) return `${quoi}, décochée`;
    if (!estCocheValide(r.id, coche)) return `${quoi}, modifiée`;
    if (coche.etat === 'pas-fait') return `${quoi}, pas faite : remise au soir du ${ecrireJourEtDate(coche.au)}`;
    if (coche.etat === 'de-jour') return `${quoi}, à faire de jour le ${ecrireJourEtDate(coche.le)}`;
    return `${quoi}, cochée`;
  }
  if (r.collection === COLLECTION_SEMAINES) {
    const marque = magasin.valeur(r.collection, r.id);
    const semaine = capitale(ecrireLaSemaine(r.id));
    if (!estMarqueValide(r.id, marque)) return `${semaine} : reprise automatique rétablie`;
    return marque.reprise === null ? `${semaine} : changée à la main` : `${semaine} : reprise automatique enregistrée`;
  }
  if (r.collection === COLLECTION_PURGE) {
    return estPurgeValide(r.id, magasin.valeur(r.collection, r.id)) ? 'Purge du circuit d’eau notée' : 'Circuit d’eau noté remis en eau';
  }
  return `${r.id} modifié`;
}

/** La pastille de la barre du haut, comme dans la maquette. */
export function PastilleHorsReseau() {
  const synchro = useSynchro();
  if (synchro.etat !== 'hors-reseau') return null;
  return (
    <span class="pastille" role="status">
      <Icone nom="horsReseau" petite />
      Hors réseau
    </span>
  );
}

/** Connexion expirée : rien n'est perdu, un bouton ramène à la page de connexion. */
export function BandeauConnexion() {
  const synchro = useSynchro();
  if (synchro.etat !== 'connexion') return null;
  return (
    <div class="bandeau attention" role="alert">
      <div class="pile">
        <p>
          <b>Connexion expirée.</b> Vos saisies restent dans cet appareil ; elles partiront après la reconnexion.
        </p>
        <a class="bouton" href={ADRESSE_DE_CONNEXION}>
          Se reconnecter
        </a>
      </div>
    </div>
  );
}

/** Au plus autant de remplacements écrits en toutes lettres ; les autres sont comptés. */
const REMPLACEMENTS_MONTRES = 3;

/** Une saisie de cet appareil remplacée par une plus récente faite ailleurs (§ 7, règle b). */
export function BandeauRemplacements() {
  const magasin = useMagasin();
  const synchro = useSynchro();
  const remplacements = synchro.remplacements;
  if (remplacements.length === 0) return null;
  const montres = remplacements.slice(-REMPLACEMENTS_MONTRES).reverse();
  const autres = remplacements.length - montres.length;
  const maintenant = new Date();
  return (
    <div class="bandeau info" role="status">
      <Icone nom="actualiser" />
      <div class="pile">
        {montres.map((r) => (
          <p key={`${r.collection}/${r.id}`}>
            <b>{`${ceQuiAChange(r, magasin)} sur ${r.appareilNom === 'téléphone' ? 'le téléphone' : 'l’ordinateur'} ${ecrireQuand(new Date(r.modifieLe), maintenant)}.`}</b>
          </p>
        ))}
        {autres > 0 && <p>{autres === 1 ? 'Et une autre ligne.' : `Et ${autres} autres lignes.`}</p>}
        <p>Quand une même ligne est changée sur le téléphone et sur l’ordinateur, la modification la plus récente est gardée.</p>
        <button type="button" class="bouton contour" onClick={() => void synchro.oublierRemplacements()}>
          Compris
        </button>
      </div>
    </div>
  );
}

const ETATS: Readonly<Record<EtatSynchro, string>> = {
  jamais: 'Pas encore d’échange avec le serveur.',
  'en-cours': 'Échange avec le serveur en cours.',
  'a-jour': 'À jour avec le serveur.',
  'hors-reseau': 'Hors réseau : vos saisies partiront au retour du réseau.',
  connexion: 'Connexion expirée : vos saisies partiront après la reconnexion.',
  'serveur-absent': 'Le serveur n’est pas encore en service : vos saisies restent dans cet appareil et partiront dès qu’il le sera.',
  erreur: 'Le dernier échange avec le serveur n’a pas abouti ; nouvel essai dans quelques minutes. Vos saisies restent dans cet appareil.',
};

/** L'état de la synchronisation, pour la carte « Vos données » des réglages. */
export function EtatDeLaSynchro() {
  const synchro = useSynchro();
  const dernier = synchro.dernierEchange;
  return (
    <>
      <p role="status">{ETATS[synchro.etat]}</p>
      {dernier !== null && <p class="sous">{`Dernier échange avec le serveur ${ecrireQuand(new Date(dernier), new Date())}.`}</p>}
      <button type="button" class="bouton contour" onClick={() => void synchro.synchroniser()}>
        Envoyer maintenant
      </button>
    </>
  );
}
