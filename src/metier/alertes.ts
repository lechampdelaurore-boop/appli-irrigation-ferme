/**
 * Les alertes météo (cahier des charges, § 4.7 ; maquette version 17 ;
 * D-031) : le gel des cultures en place, le rappel de purge du circuit
 * d'eau, les rafales de vent et l'orage (D-042), calculés sur la
 * prévision que l'appareil lit déjà (src/donnees/meteo.ts). Ce sont des
 * informations, pas des alarmes : rien ici ne change un chiffre de François
 * (§ 7 ter, règle 11).
 *
 * Aujourd'hui et les 3 jours suivants : une alerte, en rouge, et une
 * notification ; du 4e au 7e jour : « à surveiller », en jaune, sans
 * notification (maquette : « dans les 3 jours » ; « de 4 à 7 jours »). Le
 * serveur envoie les notifications, même appli fermée (serveur/veille.ts,
 * D-035) ; ce fichier dit lesquelles partent et ce qu'elles disent.
 *
 * Les seuils de gel sont ceux du module, repris sans rien inventer
 * (`seuils-gel-cultures.md` du projet de travail, relu le 3 décembre 2026
 * contre le jeu commun que le module livre, migration
 * `drizzle/0026_crop_alerts.sql`) ; toute correction revient à François.
 * Ce fichier est la seule source de ces règles : l'appli et le serveur
 * valident les lignes de la purge par les mêmes fonctions.
 */
import { ajouterJours, ecrireJourEtNumero, estJour } from './calendrier.ts';
import { arrondir, cielDu } from './meteo.ts';
import { ecrireNombre } from './nombres.ts';

/** Une culture du jeu commun du module : sa clé, son nom, et la température prévue dès laquelle la source situe les premiers dégâts. */
export type CultureGel = { cle: string; nom: string; degatsC: number };

/**
 * Le jeu commun du module, dans son ordre, sans ses cultures sans seuil.
 * « Courge » et « Courgette », deux lignes au même seuil dans le module,
 * n'en font qu'une, comme sur la fiche. Patate douce, artichaut et arroche
 * sont dans le module mais manquaient à la fiche du 1er décembre : ils sont
 * repris tels quels (D-031).
 */
const JEU_COMMUN_DU_MODULE: readonly CultureGel[] = [
  { cle: 'ail', nom: 'Ail', degatsC: -10 },
  { cle: 'aubergine', nom: 'Aubergine', degatsC: 0 },
  { cle: 'betterave-rouge', nom: 'Betterave rouge', degatsC: -7 },
  { cle: 'blette', nom: 'Blette', degatsC: -6 },
  { cle: 'carotte', nom: 'Carotte', degatsC: -6 },
  { cle: 'celeri-branche', nom: 'Céleri branche', degatsC: -2 },
  { cle: 'celeri-rave', nom: 'Céleri-rave', degatsC: -2 },
  { cle: 'chou-pomme', nom: 'Chou pommé (blanc, rouge, Milan, pointu)', degatsC: -3 },
  { cle: 'chou-fleur', nom: 'Chou-fleur', degatsC: 0 },
  { cle: 'concombre', nom: 'Concombre', degatsC: 0 },
  { cle: 'courge-courgette', nom: 'Courge, courgette', degatsC: 0 },
  { cle: 'epinard', nom: 'Épinard', degatsC: -8 },
  { cle: 'fenouil', nom: 'Fenouil', degatsC: -2 },
  { cle: 'haricot', nom: 'Haricot', degatsC: 0 },
  { cle: 'laitue-mesclun', nom: 'Laitue, mesclun', degatsC: -2 },
  { cle: 'navet', nom: 'Navet', degatsC: -7 },
  { cle: 'oignon-jaune', nom: 'Oignon jaune', degatsC: -6 },
  { cle: 'petit-pois', nom: 'Petit pois', degatsC: -4 },
  { cle: 'poireau', nom: 'Poireau', degatsC: -8 },
  { cle: 'poivron', nom: 'Poivron', degatsC: 0 },
  { cle: 'pomme-de-terre', nom: 'Pomme de terre', degatsC: 0 },
  { cle: 'radis', nom: 'Radis rond, radis botte, radis rave, radis noir', degatsC: -4 },
  { cle: 'tomate', nom: 'Tomate', degatsC: 0 },
  { cle: 'mache', nom: 'Mâche', degatsC: -5 },
  { cle: 'roquette', nom: 'Roquette', degatsC: -4 },
  { cle: 'chicoree-frisee-scarole', nom: 'Chicorée frisée, scarole', degatsC: -4 },
  { cle: 'chicoree-pain-de-sucre', nom: 'Chicorée pain de sucre', degatsC: -3 },
  { cle: 'radicchio', nom: 'Radicchio', degatsC: -4 },
  { cle: 'panais', nom: 'Panais', degatsC: -6 },
  { cle: 'rutabaga', nom: 'Rutabaga', degatsC: -9.5 },
  { cle: 'chou-kale', nom: 'Chou kale', degatsC: -9.5 },
  { cle: 'chou-de-bruxelles', nom: 'Chou de Bruxelles', degatsC: -7 },
  { cle: 'brocoli', nom: 'Brocoli', degatsC: -2 },
  { cle: 'chou-rave', nom: 'Chou-rave', degatsC: -2 },
  { cle: 'chou-chinois', nom: 'Chou chinois, pë-tsaï', degatsC: -4 },
  { cle: 'pak-choi', nom: 'Pak choï', degatsC: 0 },
  { cle: 'moutarde-mizuna', nom: 'Moutarde, mizuna, légumes asiatiques', degatsC: -4 },
  { cle: 'feve', nom: 'Fève', degatsC: -4 },
  { cle: 'oignon-botte-aillet', nom: 'Oignon botte, aillet', degatsC: -4 },
  { cle: 'persil', nom: 'Persil', degatsC: -7 },
  { cle: 'coriandre', nom: 'Coriandre', degatsC: -9.5 },
  { cle: 'aneth-cerfeuil', nom: 'Aneth, cerfeuil', degatsC: -4 },
  { cle: 'oseille', nom: 'Oseille', degatsC: -9.5 },
  { cle: 'rhubarbe', nom: 'Rhubarbe', degatsC: -4 },
  { cle: 'basilic', nom: 'Basilic', degatsC: 2 },
  { cle: 'mais-doux', nom: 'Maïs doux', degatsC: 0 },
  { cle: 'melon', nom: 'Melon', degatsC: 0 },
  { cle: 'pasteque', nom: 'Pastèque', degatsC: 0 },
  { cle: 'patate-douce', nom: 'Patate douce', degatsC: 0 },
  { cle: 'artichaut', nom: 'Artichaut', degatsC: -2 },
  { cle: 'arroche', nom: 'Arroche (comme l’épinard)', degatsC: -8 },
];

/** Les cultures de « Mes cultures en place », dans l'ordre alphabétique, pour les retrouver d'un coup d'œil. */
export const CULTURES_GEL: readonly CultureGel[] = [...JEU_COMMUN_DU_MODULE].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

/** Les cultures du module sans seuil de gel connu : elles ne déclenchent jamais rien (rien n'est inventé). */
export const CULTURES_SANS_SEUIL: readonly string[] = ['fraisier', 'asperge', 'topinambour', 'claytonia', 'cresson de terre', 'oseille à feuilles étroites'];

/** À partir de ces dégâts, une culture est sensible au gel ; en dessous, rustique (le module). */
const SENSIBLE_DES_C = -2;
/** L'écart entre la prévision, donnée à 2 m du sol, et le ras du sol : 3 °C pour une culture sensible, 2 °C pour une rustique. */
const MARGE_SENSIBLE_C = 3;
const MARGE_RUSTIQUE_C = 2;

/** Le curseur de microclimat du module : de −5 à +5 °C par pas de 0,5 °C, 0 par défaut, ajouté à tous les seuils de gel. */
export const MICROCLIMAT_C = { min: -5, max: 5, pas: 0.5, defaut: 0 } as const;

/** La marge d'une culture : +3 °C si ses dégâts commencent à −2 °C ou plus haut, +2 °C sinon. */
export function margeDe(culture: CultureGel): number {
  return culture.degatsC >= SENSIBLE_DES_C ? MARGE_SENSIBLE_C : MARGE_RUSTIQUE_C;
}

/** Le seuil d'alerte appliqué : dégâts + marge + microclimat. L'alerte part quand la minimale prévue lui est inférieure ou égale. */
export function seuilDAlerte(culture: CultureGel, microclimatC: number): number {
  return culture.degatsC + margeDe(culture) + microclimatC;
}

/** Le rappel de purge : dès que la minimale prévue est ≤ 5 °C, par précaution (François, 1/12) ; réglable. */
export const SEUIL_PURGE_C = { min: -10, max: 10, defaut: 5 } as const;
/** Deux épisodes de froid sont séparés par au moins 3 jours sans minimale ≤ au seuil (§ 4.7). */
const JOURS_SANS_FROID_ENTRE_DEUX_EPISODES = 3;

/** Le seuil des rafales : éteint tant que François n'en a pas confirmé un ; 60 km/h n'est qu'un exemple montré à l'écran. */
export const RAFALES_KM_H = { max: 200, exemple: 60 } as const;

/**
 * Avant un orage, le matériel électrique de la ferme en sécurité, aux mots
 * du porteur (D-042) : l'appli ne sert qu'à sa ferme (D-001).
 */
const MISE_EN_SECURITE_AVANT_L_ORAGE = 'Débranchez la pompe d’irrigation et coupez le disjoncteur de la pompe du forage au tableau électrique.';

/** Aujourd'hui et les 3 jours suivants : une alerte (bandeau rouge). */
const JOURS_D_ALERTE = 3;
/** Jusqu'au 7e jour : « à surveiller » (bandeau jaune). */
const JOURS_A_SURVEILLER = 7;

type Niveau = 'alerte' | 'a-surveiller';

/**
 * Ce que la prévision dit d'un jour, pour les alertes ; `null` : inconnu,
 * rien ne se déclenche. `code` : le temps du jour, en code de
 * l'Organisation météorologique mondiale (src/metier/meteo.ts).
 */
export type JourDePrevision = { jour: string; tMinC: number | null; rafalesKmH: number | null; code: number | null };

/** Les réglages de la rubrique « Alertes météo ». */
export type ReglagesDesAlertes = {
  gelCultures: boolean;
  /** Les clés des cultures cochées dans « Mes cultures en place ». */
  cultures: ReadonlySet<string>;
  microclimatC: number;
  purge: boolean;
  seuilPurgeC: number;
  /** `null` : alerte des rafales éteinte. */
  seuilRafalesKmH: number | null;
  /** L'alerte d'orage (D-042). */
  orage: boolean;
};

/** « Purgé » : touché le jour `le`, pour le froid annoncé le jour `jourVise`. */
export type Purge = { le: string; jourVise: string };

export type AlerteMeteo =
  | { sorte: 'orage'; jour: string; niveau: Niveau; code: number }
  | { sorte: 'gel'; jour: string; niveau: Niveau; tMinC: number; cultures: readonly CultureGel[] }
  | { sorte: 'rafales'; jour: string; niveau: Niveau; rafalesKmH: number; seuilKmH: number }
  | { sorte: 'purge'; jour: string; niveau: Niveau; tMinC: number };

/** Les jours de l'horizon, dans l'ordre du temps, avec leur niveau. */
function horizon(aujourdHui: string): { jour: string; niveau: Niveau }[] {
  return Array.from({ length: JOURS_A_SURVEILLER + 1 }, (_, i) => ({ jour: ajouterJours(aujourdHui, i), niveau: i <= JOURS_D_ALERTE ? 'alerte' : 'a-surveiller' }));
}

/**
 * Vrai si le froid du jour `jour` appartient à l'épisode déjà purgé : tout
 * froid jusqu'au jour visé par « Purgé », puis tant qu'il n'y a pas eu 3 jours
 * d'affilée sans minimale ≤ au seuil. Un jour à la minimale inconnue ne
 * compte ni pour ni contre.
 */
function dansLEpisodePurge(purge: Purge, jour: string, minimale: (jour: string) => number | null, seuilC: number): boolean {
  let sansFroid = 0;
  for (let j = ajouterJours(purge.jourVise, 1); j < jour; j = ajouterJours(j, 1)) {
    const tMinC = minimale(j);
    if (tMinC === null) continue;
    sansFroid = tMinC <= seuilC ? 0 : sansFroid + 1;
    if (sansFroid >= JOURS_SANS_FROID_ENTRE_DEUX_EPISODES) return false;
  }
  return true;
}

/** Vrai quand le temps annoncé pour un jour est un orage, avec ou sans grêle : la page Météo l'écrit en mots (D-042). */
function estOrage(code: number | null): code is number {
  return cielDu(code)?.sorte === 'orage';
}

/**
 * Les alertes de la prévision, jour par jour (aujourd'hui, puis les 7
 * suivants), et dans un même jour : l'orage (D-042), qui demande d'agir tout
 * de suite sur le matériel électrique, puis le gel, les rafales et la purge,
 * comme la maquette. `jours` donne les jours connus de la lecture, passés
 * compris (pour l'épisode déjà purgé).
 */
export function alertesMeteo(entree: { aujourdHui: string; jours: readonly JourDePrevision[]; reglages: ReglagesDesAlertes; purge: Purge | null }): AlerteMeteo[] {
  const { aujourdHui, reglages, purge } = entree;
  const parJour = new Map(entree.jours.map((j) => [j.jour, j]));
  const minimale = (jour: string) => parJour.get(jour)?.tMinC ?? null;
  const alertes: AlerteMeteo[] = [];
  let purgeAnnoncee = false;
  for (const { jour, niveau } of horizon(aujourdHui)) {
    const tMinC = minimale(jour);
    const rafalesKmH = parJour.get(jour)?.rafalesKmH ?? null;
    const code = parJour.get(jour)?.code ?? null;
    if (reglages.orage && estOrage(code)) alertes.push({ sorte: 'orage', jour, niveau, code });
    if (reglages.gelCultures && tMinC !== null) {
      const cultures = CULTURES_GEL.filter((c) => reglages.cultures.has(c.cle) && tMinC <= seuilDAlerte(c, reglages.microclimatC));
      if (cultures.length > 0) alertes.push({ sorte: 'gel', jour, niveau, tMinC, cultures });
    }
    if (reglages.seuilRafalesKmH !== null && rafalesKmH !== null && rafalesKmH >= reglages.seuilRafalesKmH) {
      alertes.push({ sorte: 'rafales', jour, niveau, rafalesKmH, seuilKmH: reglages.seuilRafalesKmH });
    }
    // Un seul rappel de purge : le premier jour froid qui n'est pas déjà purgé.
    if (reglages.purge && !purgeAnnoncee && tMinC !== null && tMinC <= reglages.seuilPurgeC && !(purge && dansLEpisodePurge(purge, jour, minimale, reglages.seuilPurgeC))) {
      alertes.push({ sorte: 'purge', jour, niveau, tMinC });
      purgeAnnoncee = true;
    }
  }
  return alertes;
}

/**
 * Vrai quand l'alerte de gel des cultures est allumée sans aucune culture
 * cochée, alors qu'un jour de l'horizon est assez froid pour qu'une culture
 * de la liste, cochée, aurait déclenché : l'écran le dit (maquette).
 */
export function froidSansCultureCochee(entree: { aujourdHui: string; jours: readonly JourDePrevision[]; reglages: ReglagesDesAlertes }): boolean {
  const { reglages } = entree;
  if (!reglages.gelCultures || CULTURES_GEL.some((c) => reglages.cultures.has(c.cle))) return false;
  const seuilLePlusHaut = Math.max(...CULTURES_GEL.map((c) => seuilDAlerte(c, reglages.microclimatC)));
  const parJour = new Map(entree.jours.map((j) => [j.jour, j]));
  return horizon(entree.aujourdHui).some(({ jour }) => {
    const tMinC = parJour.get(jour)?.tMinC ?? null;
    return tMinC !== null && tMinC <= seuilLePlusHaut;
  });
}

/** La seule ligne de la purge du circuit d'eau, commune au téléphone et à l'ordinateur. */
export const COLLECTION_PURGE = 'purge';
export const ID_PURGE = 'circuit';

function estObjetAvecSeulement(valeur: unknown, cles: readonly string[]): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur) && Object.keys(valeur).sort().join() === [...cles].sort().join();
}

/** Vrai pour une purge bien formée : touchée un jour, pour un froid annoncé ce jour-là ou dans les 7 suivants. */
export function estPurgeValide(id: string, valeur: unknown): valeur is Purge {
  if (id !== ID_PURGE || !estObjetAvecSeulement(valeur, ['le', 'jourVise'])) return false;
  const { le, jourVise } = valeur;
  return estJour(le) && estJour(jourVise) && jourVise >= le && jourVise <= ajouterJours(le, JOURS_A_SURVEILLER);
}

const minuscule = (texte: string) => texte.charAt(0).toLowerCase() + texte.slice(1);

/** Entre un chiffre et son unité : la ligne ne les sépare jamais (« +3 » en fin de ligne, « °C » au début de la suivante). */
const INSECABLE = '\u00a0';

/** « +2 °C », « −1,4 °C », « 0 °C » : une température au dixième, avec son signe. */
export function ecrireTemperature(c: number): string {
  const arrondie = arrondir(c, 1);
  const chiffre = `${ecrireNombre(Math.abs(arrondie), 1)}${INSECABLE}°C`;
  if (arrondie > 0) return `+${chiffre}`;
  return arrondie < 0 ? `−${chiffre}` : chiffre;
}

/** « aujourd’hui », « demain », « jeudi 3 » : le jour d'une alerte, vu d'aujourd'hui. */
export function ecrireJourDeLAlerte(jour: string, aujourdHui: string): string {
  if (jour === aujourdHui) return 'aujourd’hui';
  return jour === ajouterJours(aujourdHui, 1) ? 'demain' : ecrireJourEtNumero(jour);
}

/** « Laitue, mesclun, pomme de terre et tomate » : les cultures d'une alerte de gel. */
export function ecrireCultures(cultures: readonly CultureGel[]): string {
  const noms = cultures.map((c, i) => (i === 0 ? c.nom : minuscule(c.nom)));
  const derniere = noms.pop();
  return noms.length === 0 ? (derniere ?? '') : `${noms.join(', ')} et ${derniere ?? ''}`;
}

/**
 * Le texte d'une alerte (§ 4.7, maquette) : « Gel jeudi 3 : −1 °C. Tomate et
 * aubergine à protéger. », « Risque de gel demain : minimale +2 °C. Tomate à
 * protéger. », « Rafales vendredi 4 : 72 km/h (votre seuil : 60 km/h). »,
 * « Minimale annoncée : +4 °C jeudi 3. Pensez à purger le circuit d’eau. »,
 * « Orage annoncé demain. Débranchez la pompe d’irrigation et coupez le
 * disjoncteur de la pompe du forage au tableau électrique. » (D-042).
 */
export function ecrireAlerte(alerte: AlerteMeteo, aujourdHui: string): string {
  const quand = ecrireJourDeLAlerte(alerte.jour, aujourdHui);
  if (alerte.sorte === 'orage') {
    // « Orage » ou « Orage avec grêle » : les mots de la page Météo pour ce jour.
    return `${cielDu(alerte.code)?.texte ?? 'Orage'} annoncé ${quand}. ${MISE_EN_SECURITE_AVANT_L_ORAGE}`;
  }
  if (alerte.sorte === 'gel') {
    const gel = alerte.tMinC <= 0 ? `Gel ${quand} : ${ecrireTemperature(alerte.tMinC)}` : `Risque de gel ${quand} : minimale ${ecrireTemperature(alerte.tMinC)}`;
    return `${gel}. ${ecrireCultures(alerte.cultures)} à protéger.`;
  }
  if (alerte.sorte === 'rafales') {
    return `Rafales ${quand} : ${ecrireNombre(Math.round(alerte.rafalesKmH))}${INSECABLE}km/h (votre seuil : ${ecrireNombre(alerte.seuilKmH, 1)}${INSECABLE}km/h).`;
  }
  return `Minimale annoncée : ${ecrireTemperature(alerte.tMinC)} ${quand}. Pensez à purger le circuit d’eau.`;
}

/** « gel-2026-12-03 » : une alerte d'un jour visé, une seule fois notifiée (§ 4.7) ; sert aussi d'étiquette à sa notification. */
export function cleDEnvoi(alerte: AlerteMeteo): string {
  return `${alerte.sorte}-${alerte.jour}`;
}

/** Le chiffre qui dit la force d'une alerte : la minimale prévue (gel, purge), la rafale, ou le code du temps annoncé (orage). */
export function forceDe(alerte: AlerteMeteo): number {
  if (alerte.sorte === 'orage') return alerte.code;
  return alerte.sorte === 'rafales' ? alerte.rafalesKmH : alerte.tMinC;
}

/** Une alerte déjà notifiée repart si la prévision se dégrade nettement (§ 4.7) : 2 °C de moins pour le gel et la purge, 10 km/h de plus pour les rafales. */
const DEGRADATION_GEL_C = 2;
const DEGRADATION_RAFALES_KM_H = 10;

/**
 * Les alertes qui méritent une notification (§ 4.7) : celles des 3 jours à
 * venir (pas « à surveiller »), jamais notifiées pour leur jour visé, ou
 * nettement dégradées depuis la dernière notification. `notifiees` donne,
 * pour chaque alerte déjà notifiée (`cleDEnvoi`), sa force d'alors. Un
 * orage ne se notifie qu'une fois par jour visé : avec ou sans grêle, la
 * consigne est la même (D-042).
 */
export function alertesANotifier(alertes: readonly AlerteMeteo[], notifiees: ReadonlyMap<string, number>): AlerteMeteo[] {
  return alertes.filter((alerte) => {
    if (alerte.niveau !== 'alerte') return false;
    const avant = notifiees.get(cleDEnvoi(alerte));
    if (avant === undefined) return true;
    if (alerte.sorte === 'orage') return false;
    // Au dixième près : les chiffres de la prévision sont lus au dixième (src/metier/meteo.ts).
    const ecart = arrondir(alerte.sorte === 'rafales' ? forceDe(alerte) - avant : avant - forceDe(alerte), 1);
    return ecart >= (alerte.sorte === 'rafales' ? DEGRADATION_RAFALES_KM_H : DEGRADATION_GEL_C);
  });
}
