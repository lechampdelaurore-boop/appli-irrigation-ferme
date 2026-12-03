/**
 * Les deux listes de la Semaine, « Aspersion » et « Goutte-à-goutte »
 * (cahier des charges, § 4.3 ; maquette version 17 ; D-024), en deux
 * étapes : 1) cocher les zones arrosées de cette façon cette semaine ;
 * 2) toucher leurs jours et régler le total de mm de la semaine, que l'appli
 * partage entre les jours cochés. Le déficit de la semaine aide à décider ;
 * l'option « Proposer les mm d'après la météo » écrit son chiffre à côté de
 * celui de François, jamais à sa place. Rien ne change sans son geste, et
 * l'écran dit ce que devient chaque chiffre.
 */
import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { lecteurDesReglages } from '../donnees/arrosages.ts';
import { lireReglage, useMagasin, useMeteo } from '../donnees/contexte.ts';
import { ecrirePlan } from '../donnees/planning.ts';
import { pluiesNotees } from '../donnees/pluies.ts';
import { avantDeChangerLePlanning, ouSontLesLignes } from '../donnees/semaines.ts';
import { Icone } from '../icones.tsx';
import { ecrireMmDArrosage } from '../metier/arrosages.ts';
import { ajouterJours, ecrireJourEtDate, JOURS_PAR_SEMAINE } from '../metier/calendrier.ts';
import { capitale } from '../metier/dates.ts';
import { dureeEnMinutes, ecrireDuree } from '../metier/duree.ts';
import { COEFFICIENT_SOUS_TUNNEL, ecrireMm, type Cumul } from '../metier/meteo.ts';
import { ecrireNombre, INCONNU, pluriel } from '../metier/nombres.ts';
import {
  basculerJour,
  changerParts,
  changerTotal,
  deficitDeLaSemaine,
  estDeNuit,
  GROUPES,
  joursDeLaSemaine,
  lireLaPart,
  lireLeTotal,
  mmProposesParLaMeteo,
  nouveauPlan,
  partsDe,
  remettreAEgalite,
  resumeDesParts,
  totalApres,
  type Changement,
  type PlanDeZone,
  type PlanningDeLaSemaine,
} from '../metier/planning.ts';
import { CLE_PROPOSER_MM, doseHabituelleDe, mmParHeureDe, type Facon } from '../metier/reglages.ts';
import { ZONES, type Cote, type Zone } from '../metier/zones.ts';
import { Feuille } from './feuille.tsx';
import { InterrupteurProposerMm } from './interrupteurs.tsx';
import { ChoixDesZones } from './irriguer.tsx';

type Lire = (cle: string) => unknown;

/** Les initiales des jours, sur les pastilles. */
const INITIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;
/** Ce que « − » et « + » retirent ou ajoutent au total de la semaine. */
const PAS_DU_TOTAL_MM = 1;

/** La semaine affichée, d'après aujourd'hui. */
export type Moment = 'passee' | 'courante' | 'a-venir';

/** Où en est le chiffre de la météo pour une zone : l'option éteinte, inconnu (et pourquoi), ou connu. */
type Proposition = { mm: number | null; raison: string } | null;

/** Le chiffre proposé par la météo, ou pourquoi il s'écrit « — ». */
function propositionPour(zone: Zone, moment: Moment, cumul: Cumul | null): Proposition {
  if (moment === 'passee') return { mm: null, raison: 'semaine passée' };
  if (cumul === null) return { mm: null, raison: 'la météo n’a pas encore été lue sur cet appareil' };
  const mm = mmProposesParLaMeteo(zone, cumul);
  return { mm, raison: mm === null ? 'la météo lue ne couvre pas toute la semaine' : '' };
}

function Etape({ numero, titre, children }: { numero: number; titre: string; children: ComponentChildren }) {
  return (
    <div class="etape">
      <span class="numero-d-etape" aria-hidden="true">
        {numero}
      </span>
      <div class="pile-serree">
        <h2>{`${numero}. ${titre}`}</h2>
        <p class="sous">{children}</p>
      </div>
    </div>
  );
}

/** « 1 h 00 », d'après des mm et le mm/h : « — » si l'un manque. */
const duree = (mm: number | null, mmParHeure: number | null) => ecrireDuree(dureeEnMinutes(mm, mmParHeure));

/** Le déficit de la semaine, pour décider des mm (maquette : « Pour décider vos mm »). */
function CarteDuDeficit({ lundi, moment, aujourdHui, deficit }: { lundi: string; moment: Moment; aujourdHui: string; deficit: ReturnType<typeof deficitDeLaSemaine> | null }) {
  if (moment === 'passee') {
    return (
      <p class="bandeau info">
        <Icone nom="semaine" />
        <span>Semaine passée : le déficit des 7 derniers jours est sur la page Météo.</span>
      </p>
    );
  }
  const cumul = deficit?.cumul ?? null;
  if (cumul === null || (cumul.pleinChampMm === null && cumul.sousTunnelMm === null)) {
    const pourquoi = cumul === null ? 'La météo n’a pas encore été lue sur cet appareil.' : 'La prévision (7 jours) ne couvre pas encore toute la semaine.';
    return (
      <p class="bandeau info">
        <Icone nom="semaine" />
        <span>
          <b>{`Déficit de cette semaine : ${INCONNU}.`}</b>
          {` ${pourquoi}`}
        </span>
      </p>
    );
  }
  const passes = moment === 'courante' ? joursDeLaSemaine(lundi).filter((jour) => jour < aujourdHui).length : 0;
  const mesuree = deficit?.avecPluieMesuree ? ' (avec votre pluie mesurée)' : '';
  const quoi = passes === 0 ? 'la prévision' : `${passes === 1 ? 'le lundi déjà passé' : `les ${passes} jours déjà passés`}${mesuree}, puis la prévision`;
  return (
    <section class="bloc" aria-labelledby="titre-deficit-semaine">
      <h3 id="titre-deficit-semaine">Pour décider vos mm : le déficit de la semaine</h3>
      <div class="tuiles">
        <div class="tuile deficit">
          <p class="tuile-chiffre">{`${ecrireMm(cumul.pleinChampMm)} mm`}</p>
          <p class="tuile-texte">{`Plein champ : ET0 ${ecrireMm(cumul.et0Mm)} − pluie ${ecrireMm(cumul.pluieMm)}`}</p>
        </div>
        <div class="tuile deficit">
          <p class="tuile-chiffre">{`${ecrireMm(cumul.sousTunnelMm)} mm`}</p>
          <p class="tuile-texte">{`Sous tunnel : ET0 × ${ecrireNombre(COEFFICIENT_SOUS_TUNNEL, 2, 2)}, sans pluie`}</p>
        </div>
      </div>
      <p class="sous">
        {`${capitale(`du ${ecrireJourEtDate(lundi)} au ${ecrireJourEtDate(ajouterJours(lundi, JOURS_PAR_SEMAINE - 1))}`)} : ${quoi}. C’est un total pour la semaine : vous pouvez l’écrire tel quel dans le champ des mm, l’appli le partage entre les jours cochés. C’est une information, pas une consigne.`}
      </p>
    </section>
  );
}

/** « Régler les mm de la semaine d'un coup » pour un groupe de zones (§ 4.3). */
function ReglerDUnCoup({ plans, ecrire }: { plans: ReadonlyMap<string, PlanDeZone>; ecrire: (zone: Zone, plan: PlanDeZone) => Promise<void> }) {
  const [groupe, setGroupe] = useState(0);
  const [texte, setTexte] = useState('');
  const [message, setMessage] = useState<{ texte: string; refus: boolean } | null>(null);
  const idGroupe = useId();
  const idMm = useId();
  const appliquer = () => {
    const lecture = lireLeTotal(texte);
    if (!lecture.ok || lecture.mm === null) {
      setMessage({ texte: lecture.ok ? 'Écrivez le total de la semaine, par exemple 20.' : lecture.message, refus: true });
      return;
    }
    const { mm } = lecture;
    const choisi = GROUPES[groupe] ?? GROUPES[0];
    const zones = ZONES.filter((zone) => plans.has(zone.id) && choisi?.contient(zone));
    for (const zone of zones) {
      const plan = plans.get(zone.id);
      if (plan) void ecrire(zone, changerTotal(plan, mm).plan);
    }
    setMessage({ texte: zones.length > 0 ? `${pluriel(zones.length, 'zone réglée', 'zones réglées')} à ${ecrireMmDArrosage(mm)} mm pour la semaine, parts à égalité.` : 'Aucune zone cochée dans ce groupe.', refus: false });
  };
  return (
    <div class="regler-d-un-coup">
      <div class="champ">
        <label for={idGroupe}>Régler les mm de la semaine d’un coup pour</label>
        <select id={idGroupe} value={groupe} onChange={(evenement) => setGroupe(Number(evenement.currentTarget.value))}>
          {GROUPES.map((g, i) => (
            <option key={g.nom} value={i}>
              {g.nom}
            </option>
          ))}
        </select>
      </div>
      <div class="champ">
        <label for={idMm}>mm de la semaine</label>
        <input
          id={idMm}
          class="champ-chiffre"
          inputMode="decimal"
          autoComplete="off"
          placeholder="20"
          value={texte}
          aria-invalid={message?.refus === true}
          onInput={(evenement) => setTexte(evenement.currentTarget.value)}
        />
      </div>
      <button type="button" class="bouton principal" onClick={appliquer}>
        Appliquer
      </button>
      {message && (
        <p class={message.refus ? 'refus etire-tout' : 'statut etire-tout'} role="status">
          {message.texte}
        </p>
      )}
    </div>
  );
}

/** La ligne d'une zone à l'étape 2 (maquette : nom, total de la semaine, parts et durée, sept jours). */
function LigneDeZone({
  zone,
  facon,
  plan,
  mmParHeure,
  aujourdHui,
  lundi,
  proposition,
  ligneAu,
  note,
  appliquer,
  ouvrirParts,
}: {
  zone: Zone;
  facon: Facon;
  plan: PlanDeZone;
  mmParHeure: number | null;
  aujourdHui: string;
  lundi: string;
  proposition: Proposition;
  /** Où est la ligne du bloc aujourd'hui (« Ligne au nord », § 4.5) ; `null` : on ne le dit pas. */
  ligneAu: Cote | null;
  note: string | null;
  appliquer: (changement: Changement) => void;
  ouvrirParts: () => void;
}) {
  const [texte, setTexte] = useState<string | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  const idRefus = useId();
  const parts = partsDe(plan);
  const coches = plan.jours.filter((jour) => jour !== false).length;
  const resume = resumeDesParts(plan, mmParHeure);
  const jours = joursDeLaSemaine(lundi);
  const nuit = estDeNuit(zone, facon);
  const total = plan.mm;
  const moins = totalApres(total, -PAS_DU_TOTAL_MM);
  const plus = totalApres(total, PAS_DU_TOTAL_MM);
  const changerLeTotal = (mm: number | null) => {
    setTexte(null);
    setRefus(null);
    if (mm !== total) appliquer(changerTotal(plan, mm));
  };

  return (
    <section class={coches === 0 ? 'zone-du-planning sans-jour' : 'zone-du-planning'} aria-label={zone.nom}>
      <p class="nom-de-zone">
        <b>{zone.nom}</b>
        {nuit ? (
          <span class="etiquette nuit">
            <Icone nom="lune" petite />
            de nuit
          </span>
        ) : (
          <span class="etiquette jour">de jour</span>
        )}
        {ligneAu && <span class="etiquette eau">{`Ligne au ${ligneAu}`}</span>}
      </p>
      <div class="total-de-semaine">
        <button type="button" class="pas" aria-label={`Moins ${PAS_DU_TOTAL_MM} mm pour ${zone.nom}`} disabled={moins === null} onClick={() => moins !== null && changerLeTotal(moins)}>
          −
        </button>
        <input
          class="champ-chiffre"
          inputMode="decimal"
          autoComplete="off"
          placeholder={INCONNU}
          aria-label={`mm de la semaine pour ${zone.nom}`}
          aria-invalid={refus !== null}
          aria-describedby={refus ? idRefus : undefined}
          value={texte ?? (total === null ? '' : ecrireMmDArrosage(total))}
          onInput={(evenement) => setTexte(evenement.currentTarget.value)}
          onChange={(evenement) => {
            const lecture = lireLeTotal(evenement.currentTarget.value);
            if (lecture.ok) changerLeTotal(lecture.mm);
            else setRefus(lecture.message);
          }}
        />
        <button type="button" class="pas" aria-label={`Plus ${PAS_DU_TOTAL_MM} mm pour ${zone.nom}`} disabled={plus === null} onClick={() => plus !== null && changerLeTotal(plus)}>
          +
        </button>
        <span class="sous">
          mm
          <br />
          la semaine
        </span>
      </div>
      <p class="parts-et-duree">
        <b>{resume.chiffre}</b> <span class="sous">{resume.detail}</span>
      </p>
      <div class="jours-de-zone" role="group" aria-label={`Jours de ${zone.nom}`}>
        {jours.map((jour, i) => {
          const coche = plan.jours[i] !== false;
          const part = parts[i] ?? null;
          return (
            <button
              key={jour}
              type="button"
              class={jour === aujourdHui ? 'jour-de-zone aujourdhui' : 'jour-de-zone'}
              aria-pressed={coche}
              aria-label={`${ecrireJourEtDate(jour)}${coche ? `, ${part === null ? INCONNU : ecrireMmDArrosage(part)} mm` : ''}`}
              onClick={() => appliquer(basculerJour(plan, i))}
            >
              <span aria-hidden="true">{INITIALES[i]}</span>
              {coche && <small aria-hidden="true">{part === null ? INCONNU : ecrireMmDArrosage(part)}</small>}
            </button>
          );
        })}
      </div>
      {refus && (
        <p id={idRefus} class="refus" role="alert">
          {refus}
        </p>
      )}
      {coches > 1 && total !== null && (
        <button type="button" class="bouton contour" onClick={ouvrirParts}>
          Changer la part d’un jour
        </button>
      )}
      {coches === 0 && <p class="indice">Touchez au moins un jour, sinon la zone n’est pas arrosée.</p>}
      {proposition && coches > 0 && (
        <p class="indice">
          {proposition.mm === null ? (
            `Vous : ${total === null ? INCONNU : ecrireMmDArrosage(total)} mm · Météo : ${INCONNU} (${proposition.raison})`
          ) : (
            <>
              <span>
                {'Semaine : vous '}
                <b>{`${total === null ? INCONNU : ecrireMmDArrosage(total)} mm`}</b>
                {' · météo '}
                <b>{`${ecrireMmDArrosage(proposition.mm)} mm`}</b>
              </span>
              {proposition.mm > 0 && proposition.mm !== total && (
                <button
                  type="button"
                  class="bouton contour"
                  onClick={() => {
                    const mm = proposition.mm ?? 0;
                    const changement = changerTotal(plan, mm);
                    appliquer({ plan: changement.plan, note: `Chiffre de la météo pris : ${ecrireMmDArrosage(mm)} mm pour la semaine${changement.note ? ', parts remises à égalité' : ''}.` });
                  }}
                >
                  Prendre ce chiffre
                </button>
              )}
            </>
          )}
        </p>
      )}
      {note && (
        <p class="statut" role="status">
          {note}
        </p>
      )}
    </section>
  );
}

/** « B1 nord : la part de chaque jour » : changer une part, ou remettre des parts égales (§ 4.3). */
function FeuilleDesParts({
  zone,
  plan,
  lundi,
  mmParHeure,
  fermer,
  appliquer,
}: {
  zone: Zone;
  plan: PlanDeZone;
  lundi: string;
  mmParHeure: number | null;
  fermer: () => void;
  appliquer: (changement: Changement) => void;
}) {
  const parts = partsDe(plan);
  const [textes, setTextes] = useState<Readonly<Record<number, string>>>({});
  const [refus, setRefus] = useState<{ jour: number | null; message: string } | null>(null);
  const jours = joursDeLaSemaine(lundi);
  const aLaMain = plan.jours.some((jour) => typeof jour === 'number');

  const enregistrer = () => {
    const nouvelles = new Map<number, number>();
    for (const [cle, texte] of Object.entries(textes)) {
      const jour = Number(cle);
      const lecture = lireLaPart(texte);
      if (!lecture.ok) {
        setRefus({ jour, message: lecture.message });
        return;
      }
      nouvelles.set(jour, lecture.mm);
    }
    const resultat = changerParts(plan, nouvelles);
    if (!resultat.ok) {
      setRefus({ jour: null, message: resultat.message });
      return;
    }
    appliquer(resultat);
    fermer();
  };

  return (
    <Feuille titre={`${zone.nom} : la part de chaque jour`} fermer={fermer}>
      <p>
        {'Total de la semaine : '}
        <b>{`${plan.mm === null ? INCONNU : ecrireMmDArrosage(plan.mm)} mm`}</b>
        {'. Changez la part d’un jour : le total se recalcule, et ce jour ne bouge plus quand vous cochez ou décochez un autre jour.'}
      </p>
      {jours.map((jour, i) => {
        const part = parts[i];
        if (plan.jours[i] === false || part === undefined) return null;
        const texte = textes[i] ?? (part === null ? '' : ecrireMmDArrosage(part));
        const lue = lireLaPart(texte);
        const enErreur = refus?.jour === i;
        const id = `part-${zone.id}-${i}`;
        return (
          <div key={jour} class="part-du-jour">
            <label for={id}>{`${capitale(ecrireJourEtDate(jour))}${typeof plan.jours[i] === 'number' ? ' · modifiée à la main' : ''}`}</label>
            <span class="rangee">
              <input
                id={id}
                class="champ-chiffre"
                inputMode="decimal"
                autoComplete="off"
                value={texte}
                aria-invalid={enErreur}
                aria-describedby={enErreur ? `${id}-refus` : undefined}
                onInput={(evenement) => {
                  setTextes({ ...textes, [i]: evenement.currentTarget.value });
                  setRefus(null);
                }}
              />
              <span class="sous">{`mm · ${duree(lue.ok ? lue.mm : part, mmParHeure)}`}</span>
            </span>
            {enErreur && (
              <p id={`${id}-refus`} class="refus" role="alert">
                {refus.message}
              </p>
            )}
          </div>
        );
      })}
      {refus?.jour === null && (
        <p class="refus" role="alert">
          {refus.message}
        </p>
      )}
      <button type="button" class="bouton principal grand" onClick={enregistrer}>
        Enregistrer
      </button>
      {aLaMain && (
        <button
          type="button"
          class="bouton plein"
          onClick={() => {
            appliquer(remettreAEgalite(plan));
            fermer();
          }}
        >
          Remettre des parts égales
        </button>
      )}
      <button type="button" class="bouton contour plein" onClick={fermer}>
        Annuler
      </button>
    </Feuille>
  );
}

/** Ce qu'un « Annuler » remettrait : le plan de chaque zone avant le geste. */
type Annulable = { texte: string; plans: readonly [Zone, PlanDeZone][] };

/** La liste d'une façon d'arroser, pour une semaine : étape 1, puis étape 2. */
export function ListeDuPlanning({ facon, lundi, planning, moment, aujourdHui }: { facon: Facon; lundi: string; planning: PlanningDeLaSemaine; moment: Moment; aujourdHui: string }) {
  const magasin = useMagasin();
  const meteo = useMeteo();
  const [annulable, setAnnulable] = useState<Annulable | null>(null);
  const [note, setNote] = useState<{ zone: string; texte: string } | null>(null);
  const [parts, setParts] = useState<string | null>(null);
  const lire: Lire = lecteurDesReglages(magasin);
  const plans = planning[facon];
  const cochees = ZONES.filter((zone) => plans.has(zone.id));
  const aspersion = facon === 'aspersion';
  const proposer = lireReglage(magasin, CLE_PROPOSER_MM) === true;
  const mesurees = new Map([...pluiesNotees(magasin)].map(([jour, pluie]) => [jour, pluie.mm]));
  const deficit = meteo.lecture && moment !== 'passee' ? deficitDeLaSemaine(lundi, meteo.lecture, aujourdHui, mesurees) : null;

  // Un aperçu de reprise s'enregistre d'abord ; une semaine changée à la main n'est plus jamais reprise (§ 4.5 bis).
  const ecrire = async (zone: Zone, plan: PlanDeZone | null) => {
    await Promise.all([avantDeChangerLePlanning(magasin, lundi), ecrirePlan(magasin, lundi, facon, zone.id, plan)]);
  };
  // « Ligne au nord » : cette semaine, où est la ligne d'aspersion de chaque bloc B (§ 4.5).
  const lignesAu = aspersion && moment === 'courante' ? ouSontLesLignes(magasin, Date.now()) : null;
  const appliquerA = (zone: Zone) => (changement: Changement) => {
    setNote(changement.note ? { zone: zone.id, texte: changement.note } : null);
    void ecrire(zone, changement.plan);
  };
  const aDesJours = (plan: PlanDeZone) => plan.jours.some((jour) => jour !== false);

  const choisir = (zone: Zone) => {
    const plan = plans.get(zone.id);
    if (plan) {
      setAnnulable({ texte: aDesJours(plan) ? `${zone.nom} décochée : ses jours sont effacés.` : `${zone.nom} décochée.`, plans: [[zone, plan]] });
      void ecrire(zone, null);
      return;
    }
    setAnnulable(null);
    void ecrire(zone, nouveauPlan(doseHabituelleDe(zone, facon, lire)));
  };
  const toutCocher = () => {
    setAnnulable(null);
    for (const zone of ZONES) if (!plans.has(zone.id)) void ecrire(zone, nouveauPlan(doseHabituelleDe(zone, facon, lire)));
  };
  const toutDecocher = () => {
    const effaces = cochees.flatMap((zone): [Zone, PlanDeZone][] => {
      const plan = plans.get(zone.id);
      return plan ? [[zone, plan]] : [];
    });
    if (effaces.length === 0) return;
    const avecJours = effaces.filter(([, plan]) => aDesJours(plan)).length;
    setAnnulable({ texte: avecJours > 0 ? `Tout est décoché : les jours de ${pluriel(avecJours, 'zone', 'zones')} sont effacés.` : 'Tout est décoché.', plans: effaces });
    for (const [zone] of effaces) void ecrire(zone, null);
  };
  const annuler = () => {
    if (!annulable) return;
    for (const [zone, plan] of annulable.plans) void ecrire(zone, plan);
    setAnnulable(null);
  };

  const zoneDesParts = parts === null ? null : (ZONES.find((zone) => zone.id === parts) ?? null);
  const planDesParts = zoneDesParts ? plans.get(zoneDesParts.id) : undefined;

  return (
    <>
      <section class="bloc">
        <Etape numero={1} titre={`Cochez les zones arrosées ${aspersion ? 'à l’aspersion' : 'au goutte-à-goutte'} cette semaine`}>
          {`${cochees.length} ${cochees.length > 1 ? 'cochées' : 'cochée'} sur ${ZONES.length}. Une zone non cochée n’est pas arrosée de cette façon cette semaine.`}
        </Etape>
        <div class="rangee-boutons">
          <button type="button" class="bouton contour" onClick={toutCocher}>
            Tout cocher
          </button>
          <button type="button" class="bouton contour" onClick={toutDecocher}>
            Tout décocher
          </button>
        </div>
        {annulable && (
          <div class="bandeau info" role="status">
            <p class="etire">{annulable.texte}</p>
            <button type="button" class="bouton contour" onClick={annuler}>
              Annuler
            </button>
          </div>
        )}
        <ChoixDesZones choisies={new Set(cochees.map((zone) => zone.id))} tournent={new Set()} unique={false} choisir={choisir} />
      </section>

      <Etape numero={2} titre="Touchez les jours et réglez les mm de la semaine">
        {`Écrivez le total de la semaine : l’appli le partage entre les jours cochés (18 mm sur 3 jours = 3 arrosages de 6 mm) et écrit la part sous chaque jour. ${
          aspersion ? 'Blocs B et BF : de nuit, au programmateur. Tunnels : de jour, avec minuteur.' : 'Toujours de jour, avec minuteur : le jour venu, vous cochez ceux que vous branchez ensemble.'
        }`}
      </Etape>
      <CarteDuDeficit lundi={lundi} moment={moment} aujourdHui={aujourdHui} deficit={deficit} />
      <section class="bloc">
        <InterrupteurProposerMm />
        {cochees.length > 0 && <ReglerDUnCoup plans={plans} ecrire={(zone, plan) => ecrire(zone, plan)} />}
      </section>
      {cochees.length === 0 ? (
        <p class="bandeau info">
          <Icone nom="info" />
          <span>Cochez d’abord des zones à l’étape 1.</span>
        </p>
      ) : (
        <div class="zones-du-planning">
          {cochees.map((zone) => {
            const plan = plans.get(zone.id);
            if (!plan) return null;
            return (
              <LigneDeZone
                key={zone.id}
                zone={zone}
                facon={facon}
                plan={plan}
                mmParHeure={mmParHeureDe(zone, facon, lire)}
                aujourdHui={aujourdHui}
                lundi={lundi}
                proposition={proposer ? propositionPour(zone, moment, deficit?.cumul ?? null) : null}
                ligneAu={zone.cote ? (lignesAu?.get(zone.bloc) ?? null) : null}
                note={note?.zone === zone.id ? note.texte : null}
                appliquer={appliquerA(zone)}
                ouvrirParts={() => setParts(zone.id)}
              />
            );
          })}
        </div>
      )}
      {zoneDesParts && planDesParts && (
        <FeuilleDesParts zone={zoneDesParts} plan={planDesParts} lundi={lundi} mmParHeure={mmParHeureDe(zoneDesParts, facon, lire)} fermer={() => setParts(null)} appliquer={appliquerA(zoneDesParts)} />
      )}
    </>
  );
}
