/**
 * La semaine suivante et la reprise automatique, à l'écran (cahier des
 * charges, § 4.5 et § 4.5 bis ; maquette version 17 ; D-027) : l'aperçu
 * d'une reprise pas encore enregistrée, avec « Vider cette semaine » ;
 * « Reprise de la semaine passée, enregistrée » ; la carte « Semaine
 * suivante » et sa feuille « Recopier sur la semaine suivante » (le détail
 * des blocs, « Garder exactement les mêmes jours », « Remplacer » ou
 * « Ajouter ») ; « Reprendre la dernière semaine remplie » sur une semaine
 * vide ; et l'enregistrement de la semaine en cours quand elle commence.
 */
import { useEffect, useId, useState } from 'preact/hooks';
import { lireReglage, useMagasin, useSynchro } from '../donnees/contexte.ts';
import { annuler, enregistrerLaSemaineEnCours, preparerLaRecopie, recopierSurLaSuivante, reprendreLaDerniereRemplie, viderLaSemaine, type Annulation } from '../donnees/semaines.ts';
import { Icone } from '../icones.tsx';
import { ajouterJours, JOURS_PAR_SEMAINE } from '../metier/calendrier.ts';
import { jourEnChiffres } from '../metier/dates.ts';
import { pluriel } from '../metier/nombres.ts';
import { ecrireLaSemaine } from '../metier/planning.ts';
import { ecrireDuAu } from '../metier/pluie.ts';
import { CLE_REPRISE_AUTO } from '../metier/reglages.ts';
import { Feuille } from './feuille.tsx';

/**
 * Ce qu'un geste sur les semaines laisse à l'écran : ce qu'il a fait, de
 * quoi l'annuler (`null` : rien à annuler), et de combien de semaines
 * revenir en arrière après « Annuler ».
 */
export type Annonce = { texte: string; annulation: Annulation | null; retour: number };

const lesDates = (lundi: string) => ecrireDuAu(lundi, ajouterJours(lundi, JOURS_PAR_SEMAINE - 1));

/** « la semaine passée » pour la semaine d'avant, « la semaine du 23 novembre » sinon. */
function laSemaineReprise(lundi: string, depuis: string): string {
  return depuis === ajouterJours(lundi, -JOURS_PAR_SEMAINE) ? 'la semaine passée' : `la ${ecrireLaSemaine(depuis)}`;
}

/** « Reprise de la semaine passée, enregistrée » (maquette) : une semaine dont la reprise automatique est devenue réelle. */
export function EtiquetteDeReprise({ lundi, depuis }: { lundi: string; depuis: string }) {
  return <span class="etiquette grise">{`Reprise de ${laSemaineReprise(lundi, depuis)}, enregistrée`}</span>;
}

/** « Vider cette semaine ? » : l'aperçu est abandonné ; la semaine reste vide, sans reprise. */
function FeuilleVider({ lundi, fermer, apres }: { lundi: string; fermer: () => void; apres: () => void }) {
  const magasin = useMagasin();
  return (
    <Feuille titre="Vider cette semaine ?" fermer={fermer}>
      <p class="sous">{`Toutes les zones et tous les jours prévus pour la semaine ${lesDates(lundi)} seront effacés.`}</p>
      <button
        type="button"
        class="bouton danger grand"
        onClick={() => {
          fermer();
          void viderLaSemaine(magasin, lundi);
          apres();
        }}
      >
        Vider la semaine
      </button>
      <button type="button" class="bouton contour plein" autoFocus onClick={fermer}>
        Annuler
      </button>
    </Feuille>
  );
}

/**
 * L'aperçu d'une reprise (§ 4.5 bis) : recalculé tant qu'on n'y touche
 * pas, enregistré au premier geste ou quand la semaine commence ; « Vider
 * cette semaine » l'abandonne.
 */
export function BandeauApercu({ lundi, depuis, courante, apres }: { lundi: string; depuis: string; courante: boolean; apres: (annonce: Annonce) => void }) {
  const [vider, setVider] = useState(false);
  const quand = courante ? 'dès que l’appareil aura joint le serveur' : 'lundi à 0 h';
  return (
    <div class="bandeau info apercu-de-reprise">
      <Icone nom="deplacer" />
      <div class="pile">
        <p>
          <b>{`Aperçu : reprise de la ${ecrireLaSemaine(depuis)}, pas encore enregistrée.`}</b>
          {` Mêmes zones, mêmes jours, mêmes mm, cases décochées ; pour les blocs, la semaine commence du côté où est restée la ligne. Elle sera enregistrée à votre première modification, ou ${quand}. Corrigez en cochant et décochant.`}
        </p>
        <button type="button" class="bouton contour" onClick={() => setVider(true)}>
          Vider cette semaine
        </button>
      </div>
      {vider && <FeuilleVider lundi={lundi} fermer={() => setVider(false)} apres={() => apres({ texte: 'La semaine est vide.', annulation: null, retour: 0 })} />}
    </div>
  );
}

/** Ce qu'un geste vient de faire, avec « Annuler » quand il s'annule (maquette). */
export function BandeauAnnonce({ annonce, apresAnnuler }: { annonce: Annonce; apresAnnuler: (retour: number) => void }) {
  const magasin = useMagasin();
  const { annulation } = annonce;
  return (
    <div class="bandeau info annonce-de-semaine" role="status">
      <p class="etire">{annonce.texte}</p>
      {annulation && (
        <button
          type="button"
          class="bouton contour"
          onClick={() => {
            void annuler(magasin, annulation);
            apresAnnuler(annonce.retour);
          }}
        >
          Annuler
        </button>
      )}
    </div>
  );
}

/** « Recopier sur la semaine suivante » (§ 4.5, maquette) : le détail, puis « Recopier », ou « Remplacer » et « Ajouter ». */
function FeuilleRecopie({ lundi, fermer, apres }: { lundi: string; fermer: () => void; apres: (annonce: Annonce) => void }) {
  const magasin = useMagasin();
  const [garder, setGarder] = useState(false);
  const preparee = preparerLaRecopie(magasin, lundi, garder, Date.now());
  const { recopie, vers, suivanteRemplie } = preparee;
  const recopierAvec = async (ajouter: boolean) => {
    fermer();
    const annulation = await recopierSurLaSuivante(magasin, preparee, ajouter);
    apres({ texte: `Semaine recopiée : ${pluriel(recopie.lignes, 'ligne', 'lignes')}.`, annulation, retour: -1 });
  };
  return (
    <Feuille titre="Recopier sur la semaine suivante" fermer={fermer}>
      <p class="bandeau info">
        <Icone nom="semaine" />
        <span>
          <b>{pluriel(recopie.lignes, 'ligne', 'lignes')}</b>
          {` pour la semaine ${lesDates(vers)}. Seuls les mm prévus sont repris ; toutes les cases sont décochées.`}
        </span>
      </p>
      <h3>Blocs arrosés des deux côtés (aspersion)</h3>
      {recopie.blocs.length === 0 ? (
        <p class="sous">Aucun.</p>
      ) : (
        <ul class="blocs-recopies">
          {recopie.blocs.map(({ bloc, texte }) => (
            <li key={bloc}>
              <Icone nom="deplacer" petite />
              <span>
                <b>{bloc}</b>
                {` : ${texte}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <label class="case">
        <input type="checkbox" checked={garder} onChange={(evenement) => setGarder(evenement.currentTarget.checked)} />
        Garder exactement les mêmes jours
      </label>
      {suivanteRemplie ? (
        <>
          <p class="bandeau attention">
            <Icone nom="info" />
            <span>La semaine suivante a déjà des lignes. « Ajouter » ne double pas une zone déjà prévue le même jour.</span>
          </p>
          <button type="button" class="bouton principal grand" onClick={() => void recopierAvec(false)}>
            Remplacer
          </button>
          <button type="button" class="bouton plein" onClick={() => void recopierAvec(true)}>
            Ajouter
          </button>
        </>
      ) : (
        <button type="button" class="bouton principal grand" onClick={() => void recopierAvec(false)}>
          Recopier
        </button>
      )}
      <button type="button" class="bouton contour plein" onClick={fermer}>
        Fermer
      </button>
    </Feuille>
  );
}

/** La carte « Semaine suivante » (§ 4.5, maquette) : « Tout remettre pour la semaine suivante ». */
export function CarteSemaineSuivante({ lundi, apres }: { lundi: string; apres: (annonce: Annonce) => void }) {
  const magasin = useMagasin();
  const [ouverte, setOuverte] = useState(false);
  const id = useId();
  const allumee = lireReglage(magasin, CLE_REPRISE_AUTO) === true;
  return (
    <section class="bloc" aria-labelledby={id}>
      <h2 id={id}>Semaine suivante</h2>
      <p class="sous">
        {allumee
          ? 'Réglage allumé : la semaine suivante reprend celle-ci toute seule (en aperçu, puis enregistrée à votre première modification ou lundi à 0 h). Ce bouton sert à la recopier tout de suite, par exemple après des changements. '
          : ''}
        Recopie cette semaine sur la suivante : mêmes zones, mêmes jours, mêmes mm prévus, cases décochées. Pour chaque bloc arrosé des deux côtés, la semaine suivante commence là où est restée la ligne d’aspersion.
      </p>
      <button type="button" class="bouton plein" onClick={() => setOuverte(true)}>
        <Icone nom="deplacer" petite />
        Tout remettre pour la semaine suivante
      </button>
      {ouverte && <FeuilleRecopie lundi={lundi} fermer={() => setOuverte(false)} apres={apres} />}
    </section>
  );
}

/** « Semaine vide » (maquette) : cocher des zones, ou « Reprendre la dernière semaine remplie », utile après une semaine sautée. */
export function CarteSemaineVide({ lundi, apres }: { lundi: string; apres: (annonce: Annonce) => void }) {
  const magasin = useMagasin();
  const [aucune, setAucune] = useState(false);
  const reprendre = async () => {
    const reprise = await reprendreLaDerniereRemplie(magasin, lundi, Date.now());
    setAucune(reprise === null);
    if (reprise) apres({ texte: `${ecrireLaSemaine(reprise.depuis).replace(/^s/, 'S')} reprise : ${pluriel(reprise.lignes, 'ligne', 'lignes')}.`, annulation: reprise.annulation, retour: 0 });
  };
  return (
    <section class="bloc">
      <h2>Semaine vide</h2>
      <p class="sous">Aucune zone n’est prévue. Cochez des zones dans Aspersion ou Goutte-à-goutte, puis touchez leurs jours. Ou reprenez la dernière semaine remplie (utile après une semaine sautée).</p>
      <button type="button" class="bouton principal plein" onClick={() => void reprendre()}>
        Reprendre la dernière semaine remplie
      </button>
      {aucune && (
        <p class="refus" role="alert">
          Aucune semaine remplie avant celle-ci.
        </p>
      )}
    </section>
  );
}

/**
 * Le lundi à 0 h (§ 4.5 bis) : la semaine qui commence, si elle n'est
 * qu'un aperçu, est enregistrée, une fois les données de l'autre appareil
 * reçues (ou sans serveur en service) : jamais d'écrasement.
 */
export function useRepriseDeLaSemaine(maintenant: Date): void {
  const magasin = useMagasin();
  const synchro = useSynchro();
  const pret = synchro.etat === 'a-jour' || synchro.etat === 'serveur-absent';
  const jour = jourEnChiffres(maintenant);
  const allumee = lireReglage(magasin, CLE_REPRISE_AUTO) === true;
  useEffect(() => {
    if (pret && allumee) void enregistrerLaSemaineEnCours(magasin, Date.now());
  }, [magasin, pret, jour, allumee]);
}
