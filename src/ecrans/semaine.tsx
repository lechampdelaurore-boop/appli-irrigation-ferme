/**
 * L'onglet Semaine (cahier des charges, § 4.3 à § 4.5 bis ; maquette version
 * 17 ; D-024, D-025, D-027) : la semaine du lundi au dimanche, ouverte sur
 * aujourd'hui, avec des flèches pour aller d'une semaine à l'autre, le
 * compteur « 14 faites sur 22 cette semaine », et trois onglets :
 * « Aspersion » et « Goutte-à-goutte », les deux listes du planning
 * (src/ecrans/planning.tsx), et « Toute la semaine », la liste de tout ce
 * qui est arrosé, jour par jour, avec les cases du « fait »
 * (src/ecrans/cases.tsx) : aujourd'hui d'abord (src/ecrans/aujourdhui.tsx),
 * puis les jours suivants et les jours passés ; sur l'ordinateur, les sept
 * jours en colonnes. Les arrosages au minuteur sans ligne ce jour-là sont
 * notés sous leur jour, « hors planning ». En bas, le bouton du bilan de
 * saison (src/ecrans/bilan.tsx, D-029), puis « Semaine suivante » ; une
 * semaine à venir encore vierge montre l'aperçu de sa reprise
 * (src/ecrans/semaine-suivante.tsx).
 */
import { useEffect, useState } from 'preact/hooks';
import { arrosagesGardes } from '../donnees/arrosages.ts';
import { journeeGardee } from '../donnees/cases.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { semaineAffichee, type SemaineAffichee } from '../donnees/semaines.ts';
import { Icone } from '../icones.tsx';
import { nomDeLaFacon, type ArrosageRange } from '../metier/arrosages.ts';
import { ajouterJours, ecrireJourEtDate, JOURS_PAR_SEMAINE, lundiDe } from '../metier/calendrier.ts';
import { compteDeLaSemaine, estFaite, horsPlanning, lignesEnRetard, type Journee, type LigneEtEtat } from '../metier/cases.ts';
import { capitale, jourEnChiffres } from '../metier/dates.ts';
import { pluriel } from '../metier/nombres.ts';
import { aDesJours, joursDeLaSemaine, zonesSansJour, type PlanningDeLaSemaine } from '../metier/planning.ts';
import { ecrireDuAu } from '../metier/pluie.ts';
import type { Facon } from '../metier/reglages.ts';
import { aQuelqueChoseAujourdHui, CartesDuJour } from './aujourdhui.tsx';
import { instantDe, LigneACocher, LigneHorsPlanning, TuileACocher, type Instant } from './cases.tsx';
import { ListeDuPlanning, type Moment } from './planning.tsx';
import { BandeauAnnonce, BandeauApercu, CarteSemaineSuivante, CarteSemaineVide, EtiquetteDeReprise, type Annonce } from './semaine-suivante.tsx';
import { useTicTac } from './temps-qui-passe.ts';

type Vue = Facon | 'toute-la-semaine';

const VUES: readonly { vue: Vue; titre: string }[] = [
  { vue: 'aspersion', titre: 'Aspersion' },
  { vue: 'goutte-a-goutte', titre: 'Goutte-à-goutte' },
  { vue: 'toute-la-semaine', titre: 'Toute la semaine' },
];

/** La largeur de l'ordinateur, celle du menu à gauche (src/appli.css) : la semaine s'y lit en sept colonnes. */
const LARGEUR_ORDINATEUR = '(min-width: 64rem)';

/** Vrai sur un écran large : les sept jours en colonnes, comme dans la maquette. */
function useSeptColonnes(): boolean {
  const [large, setLarge] = useState(() => matchMedia(LARGEUR_ORDINATEUR).matches);
  useEffect(() => {
    const requete = matchMedia(LARGEUR_ORDINATEUR);
    const suivre = () => setLarge(requete.matches);
    requete.addEventListener('change', suivre);
    return () => requete.removeEventListener('change', suivre);
  }, []);
  return large;
}

/** « Cette semaine », « Semaine suivante », « Semaine passée », « Dans 3 semaines », « Il y a 3 semaines ». */
function nomDuDecalage(decalage: number): string {
  if (decalage === 0) return 'Cette semaine';
  if (decalage === 1) return 'Semaine suivante';
  if (decalage === -1) return 'Semaine passée';
  return decalage > 0 ? `Dans ${decalage} semaines` : `Il y a ${-decalage} semaines`;
}

/** Un jour de la semaine et ce qu'il porte : ses lignes, et ses arrosages hors planning. */
type Jour = { jour: string; lignes: LigneEtEtat[]; hors: ArrosageRange[] };

/** « 3 zones, 1 faite » ; « Rien de prévu. » (maquette) */
function resumeDuJour(lignes: readonly LigneEtEtat[]): string {
  if (lignes.length === 0) return 'Rien de prévu.';
  const faites = lignes.filter((l) => estFaite(l.etat)).length;
  return `${pluriel(lignes.length, 'zone', 'zones')}${faites > 0 ? `, ${pluriel(faites, 'faite', 'faites')}` : ''}`;
}

/** Un jour de « Toute la semaine » : ses lignes à cocher, les pas faites d'abord, puis ses arrosages hors planning. */
function JourDeLaSemaine({ jour, aujourdHui, instant, enTuiles }: { jour: Jour; aujourdHui: string; instant: Instant; enTuiles: boolean }) {
  const estAujourdHui = jour.jour === aujourdHui;
  const lignes = [...jour.lignes.filter((l) => !estFaite(l.etat)), ...jour.lignes.filter((l) => estFaite(l.etat))];
  const nom = capitale(ecrireJourEtDate(jour.jour));
  return (
    <section class={estAujourdHui ? 'bloc jour-de-la-semaine aujourdhui' : 'bloc jour-de-la-semaine'} aria-label={nom}>
      <h3>
        {nom}
        {estAujourdHui && <span class="etiquette aujourdhui">Aujourd’hui</span>}
      </h3>
      <p class="sous">{resumeDuJour(jour.lignes)}</p>
      {(lignes.length > 0 || jour.hors.length > 0) && (
        <ul class={enTuiles ? 'tuiles-du-jour' : 'lignes-a-cocher'}>
          {lignes.map((l) => (enTuiles ? <TuileACocher key={l.ligne.id} l={l} /> : <LigneACocher key={l.ligne.id} l={l} instant={instant} />))}
          {jour.hors.map((r) => (
            <LigneHorsPlanning key={r.id} r={r} maintenant={instant.maintenant} enTuile={enTuiles} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Les jours de la semaine : sur le téléphone, l'un sous l'autre ; sur l'ordinateur, en sept colonnes. */
function LesJours({ jours, aujourdHui, instant, courante }: { jours: readonly Jour[]; aujourdHui: string; instant: Instant; courante: boolean }) {
  const septColonnes = useSeptColonnes();
  const jourDe = (j: Jour) => <JourDeLaSemaine key={j.jour} jour={j} aujourdHui={aujourdHui} instant={instant} enTuiles={septColonnes} />;
  if (septColonnes) {
    return (
      <>
        <h2 class="titre-section">Les sept jours</h2>
        <div class="sept-jours">{jours.map(jourDe)}</div>
      </>
    );
  }
  if (!courante) return <div class="jours-de-la-semaine">{jours.map(jourDe)}</div>;
  // Cette semaine : aujourd'hui est dans les cartes du jour ; puis les jours suivants, puis les jours passés.
  const suivants = jours.filter((j) => j.jour > aujourdHui);
  const passes = jours.filter((j) => j.jour < aujourdHui);
  return (
    <>
      {suivants.length > 0 && <h2 class="titre-section">Les jours suivants</h2>}
      <div class="jours-de-la-semaine">{suivants.map(jourDe)}</div>
      {passes.length > 0 && <h2 class="titre-section">Jours passés</h2>}
      <div class="jours-de-la-semaine">{passes.map(jourDe)}</div>
    </>
  );
}

/**
 * « Toute la semaine » (§ 4.3, § 4.4) : la liste de tout ce qui est arrosé,
 * par jour, avec les cases du « fait ». Cette semaine (`journee`) s'ouvre
 * sur les cartes d'aujourd'hui.
 */
function TouteLaSemaine({
  lundi,
  planning,
  semaine,
  journee,
  tous,
  instant,
  aujourdHui,
  choisirListe,
  apres,
}: {
  lundi: string;
  planning: PlanningDeLaSemaine;
  semaine: readonly LigneEtEtat[];
  journee: Journee | null;
  tous: readonly ArrosageRange[];
  instant: Instant;
  aujourdHui: string;
  choisirListe: (facon: Facon) => void;
  apres: (annonce: Annonce) => void;
}) {
  const sansJour = zonesSansJour(planning);
  const jours: Jour[] = joursDeLaSemaine(lundi).map((jour) => {
    const lignes = semaine.filter((l) => l.ligne.jour === jour);
    return { jour, lignes, hors: horsPlanning(jour, lignes.map((l) => l.ligne), tous) };
  });
  const duJour = jours.find((j) => j.jour === aujourdHui);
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
        <>
          <CarteSemaineVide lundi={lundi} apres={apres} />
          {duJour && journee && aQuelqueChoseAujourdHui(journee, duJour.hors) && (
            <CartesDuJour journee={journee} horsPlanning={duJour.hors} instant={instant} aujourdHui={aujourdHui} semaineVide />
          )}
        </>
      ) : (
        <>
          {duJour && journee && <CartesDuJour journee={journee} horsPlanning={duJour.hors} instant={instant} aujourdHui={aujourdHui} />}
          <LesJours jours={jours} aujourdHui={aujourdHui} instant={instant} courante={duJour !== undefined} />
        </>
      )}
    </>
  );
}

/** « 14 faites sur 22 cette semaine », « 2 zones d'hier restent à faire » (§ 4.4) et « Reprise de la semaine passée, enregistrée » (§ 4.5 bis). */
function CompteDeLaSemaine({ affichee, aujourdHui, courante }: { affichee: SemaineAffichee; aujourdHui: string; courante: boolean }) {
  const { faites, total } = compteDeLaSemaine(affichee.lignes);
  const enRetard = courante ? lignesEnRetard(affichee.lignes, aujourdHui).length : 0;
  const reprise = affichee.marque?.reprise ?? null;
  if (total === 0 && reprise === null) return null;
  return (
    <p class="compte-de-la-semaine">
      {total > 0 && <span class="etiquette cette-semaine">{`${pluriel(faites, 'faite', 'faites')} sur ${total}${courante ? ' cette semaine' : ''}`}</span>}
      {enRetard > 0 && <span class="etiquette attention">{`${enRetard > 1 ? `${enRetard} zones d’hier restent` : '1 zone d’hier reste'} à faire`}</span>}
      {reprise !== null && <EtiquetteDeReprise lundi={affichee.lundi} depuis={reprise} />}
    </p>
  );
}

export function EcranSemaine({ ouvrirBilan }: { ouvrirBilan: () => void }) {
  const magasin = useMagasin();
  const [decalage, setDecalage] = useState(0);
  const [vue, setVue] = useState<Vue>('toute-la-semaine');
  const [annonce, setAnnonce] = useState<Annonce | null>(null);
  const maintenant = Date.now();
  const aujourdHui = jourEnChiffres(new Date(maintenant));
  const lundi = ajouterJours(lundiDe(aujourdHui), decalage * JOURS_PAR_SEMAINE);
  const dimanche = ajouterJours(lundi, JOURS_PAR_SEMAINE - 1);
  const moment: Moment = decalage < 0 ? 'passee' : decalage === 0 ? 'courante' : 'a-venir';
  // La semaine telle qu'elle s'affiche : enregistrée, ou l'aperçu de sa reprise (§ 4.5 bis).
  const affichee = semaineAffichee(magasin, lundi, maintenant);
  const { planning, lignes: semaine } = affichee;
  const tous = arrosagesGardes(magasin);
  const instant = instantDe(tous, maintenant);
  const journee = moment === 'courante' ? journeeGardee(magasin, aujourdHui, maintenant) : null;
  // Une ligne en cours se coche seule à la fin de son minuteur : l'écran suit.
  useTicTac(instant.tournent.size > 0);
  const aller = (vers: number) => {
    setAnnonce(null);
    setDecalage(vers);
  };

  return (
    <>
      <h1 class="titre-page">Semaine</h1>
      <div class="navigation-semaine">
        <button type="button" class="bouton contour fleche" aria-label="Semaine précédente" onClick={() => aller(decalage - 1)}>
          <Icone nom="retour" />
        </button>
        <div class="nom-de-semaine">
          <h2>{`Semaine ${ecrireDuAu(lundi, dimanche)}`}</h2>
          <span class={decalage === 0 ? 'etiquette cette-semaine' : 'etiquette'}>{nomDuDecalage(decalage)}</span>
        </div>
        <button type="button" class="bouton contour fleche" aria-label="Semaine suivante" onClick={() => aller(decalage + 1)}>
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
      <CompteDeLaSemaine affichee={affichee} aujourdHui={aujourdHui} courante={moment === 'courante'} />
      {annonce && (
        <BandeauAnnonce
          annonce={annonce}
          apresAnnuler={(retour) => {
            setAnnonce(null);
            setDecalage(decalage + retour);
          }}
        />
      )}
      {affichee.apercuDe !== null && <BandeauApercu lundi={lundi} depuis={affichee.apercuDe} courante={moment === 'courante'} apres={setAnnonce} />}
      {vue === 'toute-la-semaine' ? (
        <TouteLaSemaine
          lundi={lundi}
          planning={planning}
          semaine={semaine}
          journee={journee}
          tous={tous}
          instant={instant}
          aujourdHui={aujourdHui}
          choisirListe={setVue}
          apres={setAnnonce}
        />
      ) : (
        <ListeDuPlanning key={`${lundi}.${vue}`} facon={vue} lundi={lundi} planning={planning} moment={moment} aujourdHui={aujourdHui} />
      )}
      <button type="button" class="bouton contour plein" onClick={ouvrirBilan}>
        <Icone nom="compteurs" petite />
        Bilan de la saison : mm et m³ par zone
      </button>
      {aDesJours(planning) && (
        <CarteSemaineSuivante
          lundi={lundi}
          apres={(recopie) => {
            setAnnonce(recopie);
            setDecalage(decalage + 1);
          }}
        />
      )}
    </>
  );
}
