/**
 * L'onglet Semaine (cahier des charges, § 4.3 ; maquette version 17 ;
 * D-024) : la semaine du lundi au dimanche, ouverte sur aujourd'hui, avec
 * des flèches pour aller d'une semaine à l'autre, et trois onglets :
 * « Aspersion » et « Goutte-à-goutte », les deux listes du planning
 * (src/ecrans/planning.tsx), et « Toute la semaine », la liste de tout ce
 * qui est arrosé, jour par jour. Les arrosages lancés par « Irriguer
 * maintenant » restent notés en bas, hors planning (§ 4.2 point 5).
 */
import { useState } from 'preact/hooks';
import { arrosagesGardes, lecteurDesReglages } from '../donnees/arrosages.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { planningGarde } from '../donnees/planning.ts';
import { Icone } from '../icones.tsx';
import { arrosagesDuJour, ecrireMmDArrosage, etatDe, finDe, mmArroses, nomDeLaFacon, type ArrosageRange } from '../metier/arrosages.ts';
import { ajouterJours, ecrireJourEtDate, JOURS_PAR_SEMAINE, lundiDe } from '../metier/calendrier.ts';
import { capitale, ecrireHeure, jourEnChiffres } from '../metier/dates.ts';
import { dureeEnMinutes, ecrireDuree } from '../metier/duree.ts';
import { INCONNU, pluriel } from '../metier/nombres.ts';
import { aDesJours, estDeNuit, joursDeLaSemaine, lignesDuJour, zonesSansJour, type LigneDuPlan, type PlanningDeLaSemaine } from '../metier/planning.ts';
import { ecrireDuAu } from '../metier/pluie.ts';
import { mmParHeureDe, type Facon } from '../metier/reglages.ts';
import { zoneParId } from '../metier/zones.ts';
import { ListeDuPlanning, type Moment } from './planning.tsx';
import { useTicTac } from './temps-qui-passe.ts';

type Vue = Facon | 'toute-la-semaine';

const VUES: readonly { vue: Vue; titre: string }[] = [
  { vue: 'aspersion', titre: 'Aspersion' },
  { vue: 'goutte-a-goutte', titre: 'Goutte-à-goutte' },
  { vue: 'toute-la-semaine', titre: 'Toute la semaine' },
];

/** « Cette semaine », « Semaine suivante », « Semaine passée », « Dans 3 semaines », « Il y a 3 semaines ». */
function nomDuDecalage(decalage: number): string {
  if (decalage === 0) return 'Cette semaine';
  if (decalage === 1) return 'Semaine suivante';
  if (decalage === -1) return 'Semaine passée';
  return decalage > 0 ? `Dans ${decalage} semaines` : `Il y a ${-decalage} semaines`;
}

/** « 10 mm · en cours, fin vers 15 h 42 », « 10 mm notés · fini à 15 h 42 », « 3,4 mm notés sur 10 · arrêté à 15 h 10 » */
function ceQuiEstNote(r: ArrosageRange, maintenant: number): string {
  const { arrosage } = r;
  const heure = (ms: number) => ecrireHeure(new Date(ms));
  const etat = etatDe(arrosage, maintenant);
  if (etat === 'en-cours') return `${ecrireMmDArrosage(arrosage.mm)} mm · en cours, fin vers ${heure(finDe(arrosage))}`;
  const notes = ecrireMmDArrosage(mmArroses(arrosage, maintenant) ?? 0);
  if (etat === 'fini') return `${notes} mm notés · fini à ${heure(finDe(arrosage))}`;
  return `${notes} mm notés sur ${ecrireMmDArrosage(arrosage.mm)} · arrêté à ${heure(arrosage.arreteLe ?? maintenant)}`;
}

/** Les arrosages au minuteur d'aujourd'hui, notés hors planning (§ 4.2 point 5). */
function ArrosagesDuJour() {
  const magasin = useMagasin();
  const maintenant = Date.now();
  const duJour = arrosagesDuJour(arrosagesGardes(magasin), jourEnChiffres(new Date(maintenant)));
  useTicTac(duJour.some((r) => etatDe(r.arrosage, maintenant) === 'en-cours'));
  return (
    <section class="bloc">
      <h2>Arrosages d’aujourd’hui</h2>
      {duJour.length === 0 ? (
        <p class="sous">Aucun pour l’instant. Les arrosages lancés par « Irriguer maintenant » sont notés ici, hors planning.</p>
      ) : (
        <ul class="arrosages-du-jour">
          {duJour.map((r) => (
            <li key={r.id}>
              <b>{zoneParId(r.arrosage.zone)?.nom ?? r.arrosage.zone}</b>
              {` · ${nomDeLaFacon(r.arrosage.facon)} · ${ceQuiEstNote(r, maintenant)}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** « Aspersion de nuit », « Aspersion » (tunnel, de jour), « Goutte-à-goutte » */
function nomDeLaLigne(ligne: LigneDuPlan): string {
  return `${nomDeLaFacon(ligne.facon)}${estDeNuit(ligne.zone, ligne.facon) ? ' de nuit' : ''}`;
}

/** Une ligne d'un jour : la zone, sa façon, sa part et sa durée. */
function LigneDuJour({ ligne }: { ligne: LigneDuPlan }) {
  const magasin = useMagasin();
  const mmParHeure = mmParHeureDe(ligne.zone, ligne.facon, lecteurDesReglages(magasin));
  return (
    <li class="ligne-du-jour">
      <b>{ligne.zone.nom}</b>
      <span class="sous">
        <Icone nom={ligne.facon === 'aspersion' ? (estDeNuit(ligne.zone, ligne.facon) ? 'lune' : 'aspersion') : 'goutteAGoutte'} petite />
        {` ${nomDeLaLigne(ligne)} · `}
        <b class="chiffre-de-ligne">{`${ligne.mm === null ? INCONNU : ecrireMmDArrosage(ligne.mm)} mm · ${ecrireDuree(dureeEnMinutes(ligne.mm, mmParHeure))}`}</b>
      </span>
    </li>
  );
}

/** Un jour de « Toute la semaine » : ce qui est prévu, zone par zone. */
function JourDeLaSemaine({ jour, lignes, aujourdHui }: { jour: string; lignes: readonly LigneDuPlan[]; aujourdHui: string }) {
  const estAujourdHui = jour === aujourdHui;
  return (
    <section class={estAujourdHui ? 'bloc jour-de-la-semaine aujourdhui' : 'bloc jour-de-la-semaine'} aria-label={capitale(ecrireJourEtDate(jour))}>
      <h3>
        {capitale(ecrireJourEtDate(jour))}
        {estAujourdHui && <span class="etiquette aujourdhui">Aujourd’hui</span>}
      </h3>
      {lignes.length === 0 ? (
        <p class="sous">Rien de prévu.</p>
      ) : (
        <>
          <p class="sous">{pluriel(lignes.length, 'zone', 'zones')}</p>
          <ul class="lignes-du-jour">
            {lignes.map((ligne) => (
              <LigneDuJour key={`${ligne.facon}.${ligne.zone.id}`} ligne={ligne} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** « Toute la semaine » (§ 4.3) : la liste de tout ce qui est arrosé, par jour. */
function TouteLaSemaine({ lundi, planning, aujourdHui, choisirListe }: { lundi: string; planning: PlanningDeLaSemaine; aujourdHui: string; choisirListe: (facon: Facon) => void }) {
  const sansJour = zonesSansJour(planning);
  const jours = joursDeLaSemaine(lundi).map((jour, i) => ({ jour, lignes: lignesDuJour(planning, i) }));
  const duJour = jours.find((j) => j.jour === aujourdHui);
  const suivants = duJour ? jours.filter((j) => j.jour > aujourdHui) : jours;
  const passes = duJour ? jours.filter((j) => j.jour < aujourdHui) : [];
  return (
    <>
      <section class="bloc">
        <h2>Que voulez-vous arroser cette semaine ?</h2>
        <p class="sous">1. Cochez les zones, 2. touchez leurs jours. Une liste pour l’aspersion, une pour le goutte-à-goutte.</p>
        <div class="rangee-boutons">
          <button type="button" class="bouton principal" onClick={() => choisirListe('aspersion')}>
            <Icone nom="aspersion" petite />
            Aspersion
          </button>
          <button type="button" class="bouton principal" onClick={() => choisirListe('goutte-a-goutte')}>
            <Icone nom="goutteAGoutte" petite />
            Goutte-à-goutte
          </button>
        </div>
      </section>
      {sansJour.length > 0 && (
        <div class="bandeau attention">
          <Icone nom="info" />
          <div class="pile">
            <p>
              <b>{`${pluriel(sansJour.length, 'zone cochée sans jour', 'zones cochées sans jour')} :`}</b>
              {` ${sansJour.map(({ zone, facon }) => `${zone.nom} (${nomDeLaFacon(facon).toLowerCase()})`).join(', ')}. Sans jour, une zone n’est pas arrosée.`}
            </p>
            <button type="button" class="bouton contour" onClick={() => choisirListe(sansJour[0]?.facon ?? 'aspersion')}>
              Choisir les jours
            </button>
          </div>
        </div>
      )}
      {!aDesJours(planning) ? (
        <section class="bloc">
          <h2>Semaine vide</h2>
          <p class="sous">Aucune zone n’est prévue. Cochez des zones dans Aspersion ou Goutte-à-goutte, puis touchez leurs jours.</p>
        </section>
      ) : (
        <>
          {duJour && (
            <>
              <h2 class="titre-section">{`Aujourd’hui, ${ecrireJourEtDate(duJour.jour)}`}</h2>
              <JourDeLaSemaine jour={duJour.jour} lignes={duJour.lignes} aujourdHui={aujourdHui} />
            </>
          )}
          {duJour && suivants.length > 0 && <h2 class="titre-section">Les jours suivants</h2>}
          {suivants.map((j) => (
            <JourDeLaSemaine key={j.jour} jour={j.jour} lignes={j.lignes} aujourdHui={aujourdHui} />
          ))}
          {passes.length > 0 && <h2 class="titre-section">Jours passés</h2>}
          {passes.map((j) => (
            <JourDeLaSemaine key={j.jour} jour={j.jour} lignes={j.lignes} aujourdHui={aujourdHui} />
          ))}
        </>
      )}
    </>
  );
}

export function EcranSemaine() {
  const magasin = useMagasin();
  const [decalage, setDecalage] = useState(0);
  const [vue, setVue] = useState<Vue>('toute-la-semaine');
  const aujourdHui = jourEnChiffres(new Date());
  const lundi = ajouterJours(lundiDe(aujourdHui), decalage * JOURS_PAR_SEMAINE);
  const dimanche = ajouterJours(lundi, JOURS_PAR_SEMAINE - 1);
  const moment: Moment = decalage < 0 ? 'passee' : decalage === 0 ? 'courante' : 'a-venir';
  const planning = planningGarde(magasin, lundi);

  return (
    <>
      <h1 class="titre-page">Semaine</h1>
      <div class="navigation-semaine">
        <button type="button" class="bouton contour fleche" aria-label="Semaine précédente" onClick={() => setDecalage(decalage - 1)}>
          <Icone nom="retour" />
        </button>
        <div class="nom-de-semaine">
          <h2>{`Semaine ${ecrireDuAu(lundi, dimanche)}`}</h2>
          <span class={decalage === 0 ? 'etiquette cette-semaine' : 'etiquette'}>{nomDuDecalage(decalage)}</span>
        </div>
        <button type="button" class="bouton contour fleche" aria-label="Semaine suivante" onClick={() => setDecalage(decalage + 1)}>
          <Icone nom="ouvrir" />
        </button>
      </div>
      <div class="pilules" role="group" aria-label="Listes de la semaine">
        {VUES.map(({ vue: v, titre }) => (
          <button key={v} type="button" aria-pressed={vue === v} onClick={() => setVue(v)}>
            {titre}
          </button>
        ))}
      </div>
      {vue === 'toute-la-semaine' ? (
        <>
          <TouteLaSemaine lundi={lundi} planning={planning} aujourdHui={aujourdHui} choisirListe={setVue} />
          {moment === 'courante' && <ArrosagesDuJour />}
        </>
      ) : (
        <ListeDuPlanning key={`${lundi}.${vue}`} facon={vue} lundi={lundi} planning={planning} moment={moment} aujourdHui={aujourdHui} />
      )}
    </>
  );
}
