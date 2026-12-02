/**
 * « Irriguer maintenant » (cahier des charges, § 4.2 point 1 et § 4.2 ter ;
 * maquette version 17) : pour un arrosage hors planning, ou plus tôt que
 * prévu. Aucune zone n'est choisie à l'ouverture. À l'aspersion, une seule
 * zone ; au goutte-à-goutte, on coche plusieurs zones, la même dose pour
 * toutes ou zone par zone, et « Démarrer » lance un minuteur par zone. La
 * dose proposée dit d'où elle vient : la part du jour, la part d'un jour de
 * la zone, ou la dose habituelle (D-025) ; une zone prévue aujourd'hui
 * remplit sa ligne, une zone prévue un autre jour se le voit rappeler. Rien
 * ne démarre tant qu'une zone, ses mm ou son mm/h posent problème : l'écran
 * dit quoi corriger.
 */
import { useId, useState } from 'preact/hooks';
import { arrosagesGardes, lecteurDesReglages } from '../donnees/arrosages.ts';
import { lignesDeLaSemaine } from '../donnees/cases.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import { arrosagesEnCours, ecrireMmDArrosage, preparerDepart, type Depart } from '../metier/arrosages.ts';
import { ecrireJourEtDate, lundiDe } from '../metier/calendrier.ts';
import { doseAProposer, estFaite, estLigneDeNuit, type DoseAProposer, type LigneEtEtat } from '../metier/cases.ts';
import { capitale, ecrireHeure, jourEnChiffres } from '../metier/dates.ts';
import { ecrireDuree } from '../metier/duree.ts';
import { ecrireNombre, INCONNU } from '../metier/nombres.ts';
import type { Facon } from '../metier/reglages.ts';
import { MILLISECONDES_PAR_MINUTE } from '../metier/temps.ts';
import { BLOCS_B, ZONES, zoneParId, type Zone } from '../metier/zones.ts';
import { useDemarrer, type DepartPret } from './arrosage.tsx';
import { useTicTac } from './temps-qui-passe.ts';


/** Les rangées de la maquette : « B1 » nord et sud, …, puis les blocs fleurs, puis les tunnels. */
const RANGEES: readonly { titre: string; zones: readonly Zone[] }[] = [
  ...BLOCS_B.map((bloc) => ({ titre: bloc, zones: ZONES.filter((z) => z.bloc === bloc) })),
  { titre: 'BF', zones: ZONES.filter((z) => z.famille === 'BF') },
  { titre: 'T', zones: ZONES.filter((z) => z.famille === 'T') },
];

/** La dose proposée, écrite comme dans un champ (« 6,5 ») ; vide sans dose. */
function textePropose(dose: DoseAProposer): string {
  return dose.mm === null ? '' : ecrireMmDArrosage(dose.mm);
}

/** « Proposé : la part du jour. », « Proposé : dose habituelle de la semaine, à corriger si besoin. » ou « Aucune dose habituelle notée dans les réglages. » */
function ditDOuVientLaDose(dose: DoseAProposer): string {
  return dose.mm === null ? `${capitale(dose.origine)}.` : `Proposé : ${dose.origine}.`;
}

/**
 * Ce que l'arrosage fera au planning (§ 4.2 point 1, maquette) : prévue
 * aujourd'hui, sa ligne sera remplie (de nuit, elle sort de la liste du
 * soir) ; prévue un autre jour, l'appli proposera de cocher ce jour-là.
 */
function ceQueDitLePlanning(zone: Zone, dose: DoseAProposer): string | null {
  const ligne: LigneEtEtat | null = dose.ligneDuJour;
  if (ligne && estFaite(ligne.etat)) return `${zone.nom} est déjà faite aujourd’hui : cet arrosage s’ajoutera aux mm de sa ligne.`;
  if (ligne && estLigneDeNuit(ligne.ligne)) return `${zone.nom} est prévue ce soir au programmateur : arrosée maintenant, elle sort de la liste du soir.`;
  if (ligne) return `${zone.nom} est prévue aujourd’hui : la ligne du planning sera remplie.`;
  if (dose.autreJour) {
    const jour = ecrireJourEtDate(dose.autreJour.jour);
    return `${zone.nom} est prévue ${jour}. À la fin, l’appli vous proposera de cocher la ligne de ${jour}, pour ne pas arroser deux fois.`;
  }
  return null;
}

const finVers = (maintenant: number, minutes: number) => ecrireHeure(new Date(maintenant + minutes * MILLISECONDES_PAR_MINUTE));

/** La grille des 31 zones (maquette) : une case par zone, « en cours » grisée. */
export function ChoixDesZones({
  choisies,
  tournent,
  unique,
  choisir,
}: {
  choisies: ReadonlySet<string>;
  tournent: ReadonlySet<string>;
  unique: boolean;
  choisir: (zone: Zone) => void;
}) {
  return (
    <div class="choix-zones">
      {RANGEES.map((rangee) => (
        <div key={rangee.titre} class={`rangee-zones zones-${rangee.zones.length}`}>
          <b aria-hidden="true">{rangee.titre}</b>
          {rangee.zones.map((zone) => {
            const tourne = tournent.has(zone.id);
            const choisie = choisies.has(zone.id);
            return (
              <button
                key={zone.id}
                type="button"
                class={unique ? 'zone-a-choisir unique' : 'zone-a-choisir'}
                aria-pressed={choisie}
                aria-label={tourne ? `${zone.nom}, en cours` : zone.nom}
                disabled={tourne}
                onClick={() => choisir(zone)}
              >
                <span class="case-zone">{choisie && <Icone nom="coche" petite />}</span>
                <span class="pile-serree">
                  <span>{zone.cote ?? zone.nom}</span>
                  {tourne && <small>en cours</small>}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Un champ de mm, avec ce qu'il faut corriger s'il est refusé. */
function ChampMm({ id, valeur, refus, changer, ...aria }: { id?: string; valeur: string; refus: string | null; changer: (texte: string) => void; 'aria-label'?: string; 'aria-describedby'?: string }) {
  const idRefus = useId();
  return (
    <>
      <input
        id={id}
        class="champ-chiffre large"
        inputMode="decimal"
        autoComplete="off"
        value={valeur}
        aria-invalid={refus !== null}
        aria-label={aria['aria-label']}
        aria-describedby={[aria['aria-describedby'], refus ? idRefus : undefined].filter(Boolean).join(' ') || undefined}
        onInput={(evenement) => changer(evenement.currentTarget.value)}
      />
      {refus && (
        <p id={idRefus} class="refus">
          {refus}
        </p>
      )}
    </>
  );
}

/** Le refus à montrer près des mm : celui des mm eux-mêmes, ou du mm/h, ou d'une durée trop longue. */
function refusDesMm(depart: Depart | undefined): string | null {
  return depart && !depart.ok && depart.manque !== 'zone' ? depart.message : null;
}

/** La tuile du bas : la durée et l'heure de fin, ou ce qui manque. */
function Resume({ departs, facon, maintenant }: { departs: readonly Depart[]; facon: Facon; maintenant: number }) {
  const prets = departs.filter((d): d is DepartPret => d.ok);
  let chiffre = INCONNU;
  let texte = facon === 'aspersion' ? 'Choisissez une zone' : 'Aucune zone cochée';
  if (departs.length > 0 && prets.length < departs.length) texte = 'Durée inconnue : voyez ce qui est à corriger plus haut';
  else if (prets.length > 0) {
    const durees = prets.map((d) => d.dureeMinutes);
    const [court, long] = [Math.min(...durees), Math.max(...durees)];
    const [premier] = prets;
    const mmParHeure = premier ? ecrireNombre(premier.mmParHeure) : INCONNU;
    if (prets.length === 1 && premier) {
      chiffre = ecrireDuree(premier.dureeMinutes);
      texte = `${premier.zone.nom} · ${ecrireMmDArrosage(premier.mm)} mm ÷ ${mmParHeure} mm/h · fin vers ${finVers(maintenant, premier.dureeMinutes)}`;
    } else {
      chiffre = court === long ? `${ecrireDuree(court)} chacune` : `de ${ecrireDuree(court)} à ${ecrireDuree(long)}`;
      texte = `${prets.map((d) => d.zone.nom).join(', ')} · ${mmParHeure} mm/h · dernière fin vers ${finVers(maintenant, long)}`;
    }
  }
  return (
    <div class="tuile resume-depart">
      <b class="resume-chiffre">{chiffre}</b>
      <span class="tuile-texte">{texte}</span>
    </div>
  );
}

/** `revenir` : retour à l'écran précédent, attendu avant d'appeler la passerelle. */
export function EcranIrriguer({ revenir }: { revenir: () => Promise<void> }) {
  const magasin = useMagasin();
  const demarrer = useDemarrer();
  const [facon, setFacon] = useState<Facon>('aspersion');
  const [zoneAsp, setZoneAsp] = useState<string | null>(null);
  const [texteAsp, setTexteAsp] = useState<string | null>(null);
  const [cochees, setCochees] = useState<readonly string[]>([]);
  const [texteCommun, setTexteCommun] = useState('');
  const [parZone, setParZone] = useState<Readonly<Record<string, string>>>({});
  const idMm = useId();
  const idOrigine = useId();
  const idCommun = useId();

  const lire = lecteurDesReglages(magasin);
  const maintenant = Date.now();
  const aujourdHui = jourEnChiffres(new Date(maintenant));
  const semaine = lignesDeLaSemaine(magasin, lundiDe(aujourdHui), maintenant);
  const doseDe = (zone: Zone) => doseAProposer(zone, facon, semaine, aujourdHui, lire);
  const enCours = arrosagesEnCours(arrosagesGardes(magasin), maintenant);
  useTicTac(enCours.length > 0);
  const tournent = new Set(enCours.map((r) => r.arrosage.zone));
  const aspersion = facon === 'aspersion';

  const zoneChoisie = zoneAsp ? (zoneParId(zoneAsp) ?? null) : null;
  const planningDeLaZone = zoneChoisie ? ceQueDitLePlanning(zoneChoisie, doseDe(zoneChoisie)) : null;
  const choisies: Zone[] = aspersion ? (zoneChoisie ? [zoneChoisie] : []) : ZONES.filter((z) => cochees.includes(z.id));
  const texteDe = (zone: Zone): string => {
    if (aspersion) return texteAsp ?? textePropose(doseDe(zone));
    return parZone[zone.id] ?? (texteCommun.trim() !== '' ? texteCommun : textePropose(doseDe(zone)));
  };
  const departs = choisies.map((zone) => preparerDepart(zone, facon, texteDe(zone), lire, enCours.map((r) => r.arrosage)));
  const prets = departs.filter((d): d is DepartPret => d.ok);
  const pret = departs.length > 0 && prets.length === departs.length;
  const refusDeZone = departs.find((d) => !d.ok && d.manque === 'zone');
  const libres = ZONES.filter((z) => !tournent.has(z.id));
  const toutCoche = libres.length > 0 && libres.every((z) => cochees.includes(z.id));

  const choisir = (zone: Zone) => {
    if (aspersion) {
      setZoneAsp(zone.id);
      setTexteAsp(null);
      return;
    }
    if (cochees.includes(zone.id)) {
      setCochees(cochees.filter((id) => id !== zone.id));
      setParZone(Object.fromEntries(Object.entries(parZone).filter(([id]) => id !== zone.id)));
    } else setCochees([...cochees, zone.id]);
  };

  const lancer = async () => {
    if (!pret) return;
    await demarrer(prets, revenir);
  };

  return (
    <>
      <p class="sous">Pour un arrosage qui n’est pas dans le planning, ou plus tôt que prévu.</p>
      <div class="pilules" role="group" aria-label="Façon d’arroser">
        <button type="button" aria-pressed={aspersion} onClick={() => setFacon('aspersion')}>
          <Icone nom="aspersion" petite />
          Aspersion
        </button>
        <button type="button" aria-pressed={!aspersion} onClick={() => setFacon('goutte-a-goutte')}>
          <Icone nom="goutteAGoutte" petite />
          Goutte-à-goutte
        </button>
      </div>

      <section class="bloc">
        <h2>{aspersion ? '1. Choisissez la zone' : '1. Cochez les zones à arroser'}</h2>
        <p class="sous">{aspersion ? 'Une seule zone.' : 'Plusieurs à la fois : un minuteur par zone, tous démarrés ensemble.'}</p>
        {!aspersion && (
          <button
            type="button"
            class="bouton contour"
            onClick={() => {
              setCochees(toutCoche ? [] : libres.map((z) => z.id));
              if (toutCoche) setParZone({});
            }}
          >
            {toutCoche ? 'Tout désélectionner' : 'Tout sélectionner'}
          </button>
        )}
        <ChoixDesZones choisies={new Set(choisies.map((z) => z.id))} tournent={tournent} unique={aspersion} choisir={choisir} />
        {refusDeZone && !refusDeZone.ok && (
          <p class="bandeau attention" role="alert">
            {refusDeZone.message}
          </p>
        )}
      </section>

      {aspersion && zoneChoisie && (
        <section class="bloc">
          <h2>2. Combien de millimètres ?</h2>
          <div class="champ">
            <label for={idMm}>{`mm pour ${zoneChoisie.nom}`}</label>
            <ChampMm id={idMm} valeur={texteDe(zoneChoisie)} refus={refusDesMm(departs[0])} changer={setTexteAsp} aria-describedby={idOrigine} />
            <p id={idOrigine} class="sous">
              {ditDOuVientLaDose(doseDe(zoneChoisie))}
            </p>
          </div>
          {planningDeLaZone && (
            <p class="bandeau info">
              <Icone nom="semaine" />
              <span>{planningDeLaZone}</span>
            </p>
          )}
        </section>
      )}

      {!aspersion && choisies.length > 0 && (
        <section class="bloc">
          <h2>2. Combien de millimètres ?</h2>
          <div class="champ">
            <label for={idCommun}>La même dose pour toutes les zones cochées (facultatif), en mm</label>
            <input
              id={idCommun}
              class="champ-chiffre large"
              inputMode="decimal"
              autoComplete="off"
              placeholder="par exemple 8"
              value={texteCommun}
              onInput={(evenement) => setTexteCommun(evenement.currentTarget.value)}
            />
          </div>
          <p class="sous">Ou réglez zone par zone :</p>
          <ul class="doses-par-zone">
            {choisies.map((zone, i) => {
              const depart = departs[i];
              const tapee = parZone[zone.id] !== undefined || texteCommun.trim() !== '';
              const duree = depart?.ok ? ecrireDuree(depart.dureeMinutes) : INCONNU;
              const dose = doseDe(zone);
              const autreJour = dose.autreJour ? ` · prévue ${ecrireJourEtDate(dose.autreJour.jour)}` : '';
              return (
                <li key={zone.id} class="dose-de-zone">
                  <b>{zone.nom}</b>
                  <ChampMm valeur={texteDe(zone)} refus={refusDesMm(depart)} changer={(texte) => setParZone({ ...parZone, [zone.id]: texte })} aria-label={`mm pour ${zone.nom}`} />
                  <span class="sous">{`mm · ${duree}${autreJour}${tapee ? '' : ` · ${ditDOuVientLaDose(dose)}`}`}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div class="pied-depart">
        <Resume departs={departs} facon={facon} maintenant={maintenant} />
        <button type="button" class="bouton principal grand" disabled={!pret} onClick={() => void lancer()}>
          {!aspersion && choisies.length > 1 ? `Démarrer ${choisies.length} minuteurs ensemble` : 'Démarrer'}
        </button>
      </div>
    </>
  );
}
