/**
 * Les réglages (cahier des charges, § 6 ; maquette version 17) : la commune
 * de la météo ; mm/h et doses habituelles par matériel, « Deux lignes dans
 * un bloc », l'alarme de fin d'arrosage, surfaces des 31 zones ; « Proposer
 * les mm d'après la météo » ; « Nouvelle semaine » (§ 4.5 bis) ; le
 * programmateur du soir (§ 4.2 bis) ; l'état des données de l'appareil ; le
 * fichier de sauvegarde ; le compte (« Fermer la session »). Les autres
 * rubriques de la maquette (alertes et rappel du soir, sauvegarde
 * automatique, exports tableur) arrivent avec leurs étapes.
 */
import { useId, useState } from 'preact/hooks';
import { lireReglage, useMagasin } from '../donnees/contexte.ts';
import { COLLECTIONS_AUTOMATIQUES } from '../donnees/lignes.ts';
import { Icone } from '../icones.tsx';
import { dureeEnMinutes, ecrireDuree } from '../metier/duree.ts';
import { ecrireNombre, INCONNU, lireNombre, pluriel } from '../metier/nombres.ts';
import {
  cleDeuxLignes,
  cleDose,
  cleMmParHeure,
  cleSurface,
  CLE_REPERE_DE_NUIT,
  estReglageValide,
  MATERIELS,
  messageDeRefus,
  REGLAGES,
  type DefinitionNombre,
  type Materiel,
} from '../metier/reglages.ts';
import { BLOCS_B, ZONES, type Zone } from '../metier/zones.ts';
import { CarteAlarme } from './alarme.tsx';
import { CarteMeteo } from './commune.tsx';
import { InterrupteurProposerMm, InterrupteurReprise } from './interrupteurs.tsx';
import { CarteCompte } from './compte.tsx';
import { CarteFichiers } from './sauvegarde.tsx';
import { EtatDeLaSynchro } from './synchro.tsx';

const COLLECTION = 'reglages';
/** La dose de l'exemple de durée, comme dans la maquette : « 10 mm à 6 mm/h = 1 h 40 ». */
const MM_DE_L_EXEMPLE = 10;

/** Un champ de chiffre lié à un réglage : la saisie est vérifiée, puis gardée dans l'appareil. */
function useChampNombre(cle: string) {
  const magasin = useMagasin();
  const definition = REGLAGES.get(cle) as DefinitionNombre;
  const valeur = lireReglage(magasin, cle) as number | null;
  const [texte, setTexte] = useState<string | null>(null);
  const [refuse, setRefuse] = useState(false);
  const idMessage = useId();

  const proprietes = {
    value: texte ?? (valeur === null ? '' : ecrireNombre(valeur)),
    inputMode: 'decimal' as const,
    autoComplete: 'off',
    placeholder: INCONNU,
    'aria-invalid': refuse,
    'aria-describedby': refuse ? idMessage : undefined,
    onInput: (evenement: Event) => setTexte((evenement.currentTarget as HTMLInputElement).value),
    onChange: (evenement: Event) => {
      const lecture = lireNombre((evenement.currentTarget as HTMLInputElement).value);
      if (!lecture.ok || !estReglageValide(cle, lecture.valeur)) {
        setRefuse(true);
        return;
      }
      setRefuse(false);
      setTexte(null);
      if (lecture.valeur !== valeur) void magasin.modifier(COLLECTION, cle, lecture.valeur);
    },
  };
  const message = refuse ? (
    <p id={idMessage} class="refus" role="alert">
      {messageDeRefus(definition)}
    </p>
  ) : null;
  return { proprietes, refuse, message };
}

function precisionDu(materiel: Materiel): string {
  if (materiel.cle === 'aspersion.blocs') return ' (B1 à B12 nord et sud, BF1 à BF3) : même réglage partout';
  if (materiel.facon === 'goutte-a-goutte') return ' (un seul réglage, partout)';
  return '';
}

function LigneMateriel({ materiel }: { materiel: Materiel }) {
  const mmParHeure = useChampNombre(cleMmParHeure(materiel));
  const dose = useChampNombre(cleDose(materiel));
  return (
    <>
      <tr>
        <th scope="row">
          {materiel.libelle}
          {precisionDu(materiel)}
        </th>
        <td class="droite">
          <input class="champ-chiffre" aria-label={`mm/h : ${materiel.libelle}`} {...mmParHeure.proprietes} />
        </td>
        <td class="droite">
          <input class="champ-chiffre" aria-label={`Dose habituelle, en mm par semaine : ${materiel.libelle}`} {...dose.proprietes} />
        </td>
      </tr>
      {(mmParHeure.refuse || dose.refuse) && (
        <tr>
          <td colSpan={3}>
            {mmParHeure.message}
            {dose.message}
          </td>
        </tr>
      )}
    </>
  );
}

function CarteMateriel() {
  const magasin = useMagasin();
  const valeurs = MATERIELS.map((m) => lireReglage(magasin, cleMmParHeure(m)));
  const aucunConnu = valeurs.every((v) => v === null);
  const [blocs] = MATERIELS;
  const mmParHeureDesBlocs = blocs ? (lireReglage(magasin, cleMmParHeure(blocs)) as number | null) : null;
  return (
    <section class="bloc" aria-labelledby="titre-materiel">
      <h2 id="titre-materiel">Matériel et doses habituelles</h2>
      <p class="sous">Repris à l’identique du module, puis modifiables ici. Dans un bloc, le même matériel arrose le nord puis le sud, avec le réglage minimal.</p>
      {aucunConnu && (
        <p class="bandeau attention">
          <Icone nom="info" />
          <span>Aucun mm/h n’est encore noté : ils seront repris du module à l’identique, une seule fois, avec votre accord. En attendant, ils s’écrivent « — » et aucune durée n’est calculée.</span>
        </p>
      )}
      <div class="defile">
        <table class="tableau">
          <thead>
            <tr>
              <th scope="col">Matériel</th>
              <th scope="col" class="droite">
                mm/h
              </th>
              <th scope="col" class="droite">
                Dose (mm par semaine)
              </th>
            </tr>
          </thead>
          <tbody>
            {MATERIELS.map((materiel) => (
              <LigneMateriel key={materiel.cle} materiel={materiel} />
            ))}
          </tbody>
        </table>
      </div>
      <p class="sous">
        <b>La dose habituelle</b> (total de la semaine) est proposée quand vous cochez une nouvelle zone. Elle est facultative.
      </p>
      <p class="bandeau info">
        <Icone nom="info" />
        <span>
          {mmParHeureDesBlocs === null
            ? 'Toutes les durées de l’appli suivent les mm/h : sans mm/h, la durée s’écrit « — ».'
            : `Toutes les durées de l’appli suivent les mm/h. ${MM_DE_L_EXEMPLE} mm à ${ecrireNombre(mmParHeureDesBlocs)} mm/h = ${ecrireDuree(dureeEnMinutes(MM_DE_L_EXEMPLE, mmParHeureDesBlocs))}.`}
        </span>
      </p>
    </section>
  );
}

function CarteDeuxLignes() {
  const magasin = useMagasin();
  return (
    <section class="bloc" aria-labelledby="titre-deux-lignes">
      <h2 id="titre-deux-lignes">Deux lignes dans un bloc</h2>
      <p class="sous">Éteint : à l’aspersion, nord et sud d’un bloc ne tournent jamais ensemble. Cochez un bloc si vous y avez mis deux lignes.</p>
      <div class="grille-blocs">
        {BLOCS_B.map((bloc) => {
          const cle = cleDeuxLignes(bloc);
          return (
            <label key={bloc} class="case">
              <input
                type="checkbox"
                checked={lireReglage(magasin, cle) === true}
                onChange={(evenement) => void magasin.modifier(COLLECTION, cle, (evenement.currentTarget as HTMLInputElement).checked)}
              />
              {bloc}
            </label>
          );
        })}
      </div>
    </section>
  );
}

function ChampSurface({ zone }: { zone: Zone }) {
  const champ = useChampNombre(cleSurface(zone));
  return (
    <div class="ligne-surface">
      <label class="case">
        <span class="etire">{zone.nom}</span>
        <input class="champ-chiffre large" aria-label={`Surface de ${zone.nom} en m²`} {...champ.proprietes} />
        m²
      </label>
      {champ.message}
    </div>
  );
}

function CarteSurfaces() {
  const magasin = useMagasin();
  const [ouverte, setOuverte] = useState(false);
  const connues = ZONES.filter((zone) => lireReglage(magasin, cleSurface(zone)) !== null).length;
  return (
    <section class="bloc">
      <button type="button" class="replie" aria-expanded={ouverte} aria-controls="liste-surfaces" onClick={() => setOuverte(!ouverte)}>
        <span>{`Surfaces des zones, pour le bilan (${connues} sur ${ZONES.length})`}</span>
        <Icone nom="ouvrir" />
      </button>
      {ouverte && (
        <div id="liste-surfaces" class="pile">
          <p class="sous">
            En m², d’après le plan de la ferme 2026 : surface cultivée, passe-pieds exclus (sauf BF1, donné passe-pieds compris). Un bloc B est partagé à moitié entre nord et sud. Ces surfaces sont
            déjà dans l’appli : ne les corrigez que si le plan change. Une zone sans surface compte « — » dans les m³ du bilan.
          </p>
          <div class="liste-surfaces">
            {ZONES.map((zone) => (
              <ChampSurface key={zone.id} zone={zone} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** « Proposer les mm d'après la météo » : une seule fois pour toute l'appli (§ 4.3, maquette). */
function CarteProposerMm() {
  return (
    <section class="bloc" aria-labelledby="titre-proposer-mm">
      <h2 id="titre-proposer-mm">Proposer les mm d’après la météo</h2>
      <InterrupteurProposerMm />
      <p class="sous">
        Le chiffre de la météo s’affiche à côté du vôtre dans la Semaine, jamais à sa place : total de la semaine = ET0 de la semaine moins la pluie de la semaine (prévue, ou
        lue pour les jours déjà passés), partagé ensuite entre les jours cochés comme votre chiffre ; sous tunnel, ET0 × 0,80 sans retirer la pluie.
      </p>
    </section>
  );
}

/** « Nouvelle semaine » (§ 4.5 bis, maquette) : la reprise automatique de la semaine passée. */
function CarteNouvelleSemaine() {
  return (
    <section class="bloc" aria-labelledby="titre-nouvelle-semaine">
      <h2 id="titre-nouvelle-semaine">Nouvelle semaine</h2>
      <InterrupteurReprise />
    </section>
  );
}

/** « Programmateur du soir » (§ 4.2 bis, maquette) : le repère de durée de la nuit. Le rappel du soir arrive avec les notifications (étape 8, D-022). */
function CarteProgrammateur() {
  const champ = useChampNombre(CLE_REPERE_DE_NUIT);
  const id = useId();
  return (
    <section class="bloc" aria-labelledby="titre-programmateur">
      <h2 id="titre-programmateur">Programmateur du soir</h2>
      <div class="champ">
        <label for={id}>Me prévenir si la nuit dépasse (heures)</label>
        <input id={id} class="champ-chiffre" {...champ.proprietes} />
        {champ.message}
      </div>
      <p class="sous">Un simple repère, 6 h par défaut : l’avertissement est jaune et ne bloque rien.</p>
    </section>
  );
}

function CarteDonnees() {
  const magasin = useMagasin();
  // Ce que l'appli écrit seule (la pluie prévue gardée la veille) part aussi, sans être une saisie (D-021).
  const enAttente = magasin.envoisEnAttente().filter((ligne) => !COLLECTIONS_AUTOMATIQUES.has(ligne.collection)).length;
  return (
    <section class="bloc" aria-labelledby="titre-donnees">
      <h2 id="titre-donnees">Vos données</h2>
      <p class="sous">
        Tout ce que vous notez est gardé dans cet appareil, même sans réseau, puis envoyé au serveur : le téléphone et l’ordinateur ont les mêmes données.
      </p>
      <p>{enAttente === 0 ? 'Aucune saisie en attente d’envoi.' : `${pluriel(enAttente, 'saisie', 'saisies')} en attente d’envoi au serveur.`}</p>
      <EtatDeLaSynchro />
    </section>
  );
}

export function EcranReglages() {
  return (
    <>
      <CarteMeteo />
      <CarteProposerMm />
      <CarteMateriel />
      <CarteDeuxLignes />
      <CarteNouvelleSemaine />
      <CarteAlarme />
      <CarteProgrammateur />
      <CarteSurfaces />
      <CarteDonnees />
      <CarteFichiers />
      <CarteCompte />
    </>
  );
}
