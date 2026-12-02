/**
 * L'onglet Compteurs (cahier des charges, § 4.6 ; maquette version 17 ;
 * D-018) : deux onglets, « Eau potable » et « Forage », un compteur chacun.
 * Dans chaque onglet, de haut en bas : le dernier relevé et « Nouveau
 * relevé », puis l'historique des relevés et le graphique de consommation,
 * repliés au départ.
 */
import { useId, useState } from 'preact/hooks';
import { useMagasin } from '../donnees/contexte.ts';
import type { Magasin } from '../donnees/magasin.ts';
import { Icone } from '../icones.tsx';
import { ecrireDateComplete, ecrireHeureDe, ecrireJourDuMois } from '../metier/calendrier.ts';
import {
  calculerReleves,
  COLLECTION_RELEVES,
  COMPTEURS,
  ecrireJours,
  ecrireLeVolume,
  ecrireM3,
  estReleveValide,
  nomDuCompteur,
  titreDuReleve,
  type Compteur,
  type ReleveCalcule,
  type ReleveRange,
} from '../metier/compteurs.ts';
import { INCONNU } from '../metier/nombres.ts';
import { GraphiqueDeConsommation } from './graphique.tsx';
import { FeuilleReleve, FeuilleSuppression } from './releve.tsx';

/** Les relevés d'un compteur gardés dans l'appareil. */
function relevesDu(magasin: Magasin, compteur: Compteur): ReleveRange[] {
  return magasin
    .lignes(COLLECTION_RELEVES)
    .flatMap(({ id, valeur }) => (estReleveValide(valeur) && valeur.compteur === compteur ? [{ id, releve: valeur }] : []));
}

/** « du lundi 6 juillet 2026 à 7 h 50 » : un relevé nommé sans ambiguïté, pour les boutons. */
function nommer(r: ReleveRange): string {
  return `du ${ecrireDateComplete(r.releve.dateHeure)} à ${ecrireHeureDe(r.releve.dateHeure)}`;
}

/** Ce que dit la seconde tuile sous son chiffre. */
function legendeDuVolume(dernier: ReleveCalcule): string {
  if (dernier.etat === 'premier') return 'Premier relevé : la consommation se calculera au prochain';
  if (dernier.etat === 'connu' && dernier.jours !== null) return `m³ depuis le relevé d’avant, en ${ecrireJours(dernier.jours)}`;
  return 'm³ depuis le relevé d’avant : voir l’historique';
}

type FeuilleOuverte = { quoi: 'nouveau' } | { quoi: 'modifier'; cible: ReleveRange } | { quoi: 'supprimer'; cible: ReleveRange };

function Historique({ calcules, ouvrir }: { calcules: readonly ReleveCalcule[]; ouvrir: (feuille: FeuilleOuverte) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  return (
    <section class="bloc">
      <button type="button" class="replie" aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert(!ouvert)}>
        <span>{`Historique des relevés (${calcules.length})`}</span>
        <Icone nom="ouvrir" />
      </button>
      {ouvert && (
        <div id={id}>
          {calcules.length === 0 ? (
            <p class="sous">Aucun relevé.</p>
          ) : (
            <ul class="releves">
              {[...calcules].reverse().map((c) => (
                <li key={c.id} class="releve">
                  <div class="pile-serree">
                    <p>
                      <b class="releve-titre">{titreDuReleve(c.releve)}</b>
                      {c.releve.remplace && <span class="etiquette attention">compteur remplacé</span>}
                    </p>
                    <p class="releve-detail">
                      Index : <b>{`${ecrireM3(c.releve.indexM3)} m³`}</b>
                    </p>
                    <p class={c.etat === 'incoherent' ? 'releve-detail alerte' : 'releve-detail'}>{ecrireLeVolume(c)}</p>
                    {c.releve.note && <p class="releve-detail">{`Note : ${c.releve.note}`}</p>}
                  </div>
                  <div class="releve-actions">
                    <button type="button" class="bouton-icone" aria-label={`Modifier le relevé ${nommer(c)}`} onClick={() => ouvrir({ quoi: 'modifier', cible: c })}>
                      <Icone nom="crayon" />
                    </button>
                    <button type="button" class="bouton-icone" aria-label={`Supprimer le relevé ${nommer(c)}`} onClick={() => ouvrir({ quoi: 'supprimer', cible: c })}>
                      <Icone nom="croix" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function OngletCompteur({ compteur }: { compteur: Compteur }) {
  const magasin = useMagasin();
  const [feuille, setFeuille] = useState<FeuilleOuverte | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const releves = relevesDu(magasin, compteur);
  const calcules = calculerReleves(releves);
  const dernier = calcules.at(-1);

  const fermer = () => setFeuille(null);
  const garde = (texte: string) => {
    setFeuille(null);
    setMessage(texte);
  };
  const ouvrir = (f: FeuilleOuverte) => {
    setMessage(null);
    setFeuille(f);
  };

  return (
    <>
      <section class="bloc" aria-label={`Dernier relevé : ${nomDuCompteur(compteur)}`}>
        <p class="sous">Notez l’index lu sur le compteur. L’appli calcule la consommation depuis le relevé précédent.</p>
        {dernier && (
          <div class="tuiles">
            <div class="tuile eau">
              <p class="tuile-chiffre">{ecrireM3(dernier.releve.indexM3)}</p>
              <p class="tuile-texte">{`Dernier index en m³ (${ecrireJourDuMois(dernier.releve.dateHeure)})`}</p>
            </div>
            <div class="tuile">
              <p class="tuile-chiffre">{dernier.volumeM3 === null ? INCONNU : ecrireM3(dernier.volumeM3)}</p>
              <p class="tuile-texte">{legendeDuVolume(dernier)}</p>
            </div>
          </div>
        )}
        <button type="button" class="bouton principal grand" onClick={() => ouvrir({ quoi: 'nouveau' })}>
          <Icone nom="plus" petite />
          Nouveau relevé
        </button>
        {message && (
          <p class="statut" role="status">
            {message}
          </p>
        )}
      </section>

      <Historique calcules={calcules} ouvrir={ouvrir} />
      <GraphiqueDeConsommation calcules={calcules} />

      {feuille?.quoi === 'nouveau' && <FeuilleReleve compteur={compteur} autres={releves} fermer={fermer} garde={garde} />}
      {feuille?.quoi === 'modifier' && (
        <FeuilleReleve compteur={compteur} modifie={feuille.cible} autres={releves.filter((r) => r.id !== feuille.cible.id)} fermer={fermer} garde={garde} />
      )}
      {feuille?.quoi === 'supprimer' && <FeuilleSuppression cible={feuille.cible} releves={releves} fermer={fermer} garde={garde} />}
    </>
  );
}

export function EcranCompteurs() {
  const [compteur, setCompteur] = useState<Compteur>('eau-potable');
  return (
    <>
      <h1 class="titre-page">Compteurs</h1>
      <div class="pilules" role="group" aria-label="Compteur">
        {COMPTEURS.map((c) => (
          <button key={c.cle} type="button" aria-pressed={c.cle === compteur} onClick={() => setCompteur(c.cle)}>
            <Icone nom={c.cle === 'eau-potable' ? 'goutte' : 'compteurs'} petite />
            {c.nom}
          </button>
        ))}
      </div>
      {/* Un onglet par compteur : changer d'onglet repart d'un écran replié, sans feuille ouverte. */}
      <OngletCompteur key={compteur} compteur={compteur} />
      <p class="sous">Les mm arrosés ne sont pas rapprochés des relevés : ce sont deux suivis séparés.</p>
    </>
  );
}
