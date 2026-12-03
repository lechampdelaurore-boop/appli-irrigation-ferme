/**
 * La veille des alertes météo du serveur (serveur/veille.ts, D-035) : ce qui
 * part, à qui et quand, et ce qui ne part pas (aucun appareil abonné, aucune
 * commune, prévision trop vieille, heures de silence, alerte déjà notifiée),
 * avec un faux Open-Meteo et un faux service de notification. Chaque message
 * envoyé est déchiffré comme le ferait l'appareil. Le rappel du soir (D-039) :
 * à l'heure choisie, une fois par soir, d'après la liste du soir. Puis le
 * réveil de la base, qui lance la veille toutes les 5 minutes tant qu'un
 * appareil est abonné.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Json } from '../src/donnees/lignes.ts';
import { COLLECTION_PURGE, CULTURES_GEL, ID_PURGE } from '../src/metier/alertes.ts';
import { ajouterJours } from '../src/metier/calendrier.ts';
import { lireUnContenuDeNotification, NOTIFICATION_D_ESSAI, type ContenuDeNotification } from '../src/metier/notifications.ts';
import {
  CLE_ALERTE_PURGE,
  CLE_COMMUNE,
  CLE_HEURE_DU_RAPPEL,
  CLE_RAPPEL_DU_SOIR,
  CLE_SEUIL_RAFALES,
  CLE_SILENCE,
  CLE_SILENCE_A,
  CLE_SILENCE_DE,
  cleCulture,
  cleMmParHeure,
  MATERIELS,
} from '../src/metier/reglages.ts';
import { MILLISECONDES_PAR_HEURE, MILLISECONDES_PAR_MINUTE } from '../src/metier/temps.ts';
import { Registre } from '../serveur/registre.ts';
import { Veille, type Reveil } from '../serveur/veille.ts';
import type { Telecharger } from '../serveur/web-push.ts';
import { baseEnMemoire, nouvelleFerme } from './ferme-de-test.ts';
import { dechiffrer, nouvelAppareil, type AppareilDEssai } from './notifications-de-test.ts';

/** Mardi 1er décembre 2026, 14 h 05 à la ferme. */
const MAINTENANT = Date.UTC(2026, 11, 1, 13, 5);
const AUJOURDHUI = '2026-12-01';
const MINUTE = MILLISECONDES_PAR_MINUTE;
const HEURE = MILLISECONDES_PAR_HEURE;
const EXEMPLEVILLE = { nom: 'Exempleville', precision: 'Exemple-Atlantique', latitude: 46.5, longitude: 2.5 };
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const SERVICE = 'https://fcm.googleapis.com/fcm/send/appareil-';
const TOMATE = CULTURES_GEL.find((c) => c.nom === 'Tomate');
assert.ok(TOMATE);

/** Un message reçu par le faux service de notification. */
type Envoye = { adresse: string; entetes: Headers; corps: Uint8Array };

/**
 * Le faux réseau : Open-Meteo répond la minimale et la rafale de chaque jour
 * (10 °C et 20 km/h sauf mention contraire), le service de notification
 * répond 201 sauf mention contraire. Les demandes sont notées.
 */
function fauxReseau() {
  const reseau = {
    meteo: new Map<string, { tMinC?: number; rafalesKmH?: number }>(),
    openMeteoEnPanne: false,
    statuts: new Map<string, number>(),
    previsions: [] as URL[],
    envois: [] as Envoye[],
  };
  const telecharger: Telecharger = async (adresse, init) => {
    const url = new URL(adresse);
    if (url.hostname === 'fcm.googleapis.com') {
      reseau.envois.push({ adresse, entetes: new Headers(init.headers), corps: init.body as Uint8Array });
      return new Response(null, { status: reseau.statuts.get(adresse) ?? 201 });
    }
    reseau.previsions.push(url);
    if (reseau.openMeteoEnPanne) throw new TypeError('fetch failed');
    const jours = Array.from({ length: 15 }, (_, i) => ajouterJours('2026-11-24', i));
    const daily = {
      time: jours,
      temperature_2m_min: jours.map((jour) => reseau.meteo.get(jour)?.tMinC ?? 10),
      wind_gusts_10m_max: jours.map((jour) => reseau.meteo.get(jour)?.rafalesKmH ?? 20),
    };
    return Response.json({ timezone: 'Europe/Paris', daily });
  };
  return { reseau, telecharger };
}

let modifications = 0;
/** Une saisie de l'appareil, plus récente que la précédente. */
function saisie(collection: string, id: string, valeur: Json, efface = false) {
  modifications += 1;
  return { collection, id, valeur, efface, modifieLe: Date.UTC(2026, 10, 30) + modifications, appareil: ICI, appareilNom: 'téléphone' };
}

/** Une ferme avec sa commune choisie, la tomate cochée et le rappel de purge éteint (sauf mention contraire). */
function ferme(options: { essai?: boolean } = {}) {
  const horloge = { maintenant: MAINTENANT };
  const { reseau, telecharger } = fauxReseau();
  const { registre, veille } = nouvelleFerme(() => horloge.maintenant, { telecharger, essai: options.essai });
  const enregistrer = (...lignes: ReturnType<typeof saisie>[]) => assert.deepEqual(registre.envoyer(lignes).invalides, []);
  const regler = (cle: string, valeur: Json) => enregistrer(saisie('reglages', cle, valeur));
  regler(CLE_COMMUNE, EXEMPLEVILLE);
  regler(cleCulture(TOMATE!), true);
  regler(CLE_ALERTE_PURGE, false);
  return {
    reseau,
    veille,
    horloge,
    enregistrer,
    regler,
    veiller: () => veille.veiller(horloge.maintenant),
    avancer: (ms: number) => void (horloge.maintenant += ms),
  };
}

type Appareil = AppareilDEssai & { adresse: string };

async function abonner(veille: Veille, numero: number, maintenant = MAINTENANT): Promise<Appareil> {
  const appareil = { ...(await nouvelAppareil()), adresse: `${SERVICE}${numero}` };
  assert.equal(await veille.abonner(appareil, maintenant), true);
  return appareil;
}

/** Ce que l'appareil lit dans un message reçu. */
async function lu(envoye: Envoye, appareil: Appareil): Promise<ContenuDeNotification | null> {
  assert.equal(envoye.adresse, appareil.adresse);
  return lireUnContenuDeNotification(JSON.parse(await dechiffrer(envoye.corps, appareil)));
}

const alerte = (texte: string, etiquette: string): ContenuDeNotification => ({ titre: 'Irrigation', texte, etiquette, adresse: '/' });

describe('ce qui part : une notification par alerte des 3 jours à venir, à chaque appareil (§ 4.7)', () => {
  it('rien sans appareil abonné, ni sans commune : pas même une demande à Open-Meteo', async () => {
    const f = ferme();
    f.reseau.meteo.set('2026-12-03', { tMinC: -1 });
    assert.deepEqual(await f.veiller(), { etat: 'sans-abonnement', notifiees: [] });
    await abonner(f.veille, 1);
    f.enregistrer(saisie('reglages', CLE_COMMUNE, null, true));
    assert.deepEqual(await f.veiller(), { etat: 'sans-commune', notifiees: [] });
    assert.equal(f.reseau.previsions.length, 0);
    assert.equal(f.reseau.envois.length, 0);
  });

  it('le gel dans les 3 jours : chaque appareil reçoit, chiffré pour lui, le texte du bandeau', async () => {
    const f = ferme();
    f.reseau.meteo.set('2026-12-03', { tMinC: -1 });
    const telephone = await abonner(f.veille, 1);
    const ordinateur = await abonner(f.veille, 2);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: ['gel-2026-12-03'] });
    assert.equal(f.reseau.envois.length, 2);
    const attendu = alerte('Gel jeudi 3 : −1\u00a0°C. Tomate à protéger.', 'gel-2026-12-03');
    for (const appareil of [telephone, ordinateur]) {
      const envoye = f.reseau.envois.find((e) => e.adresse === appareil.adresse);
      assert.ok(envoye);
      assert.deepEqual(await lu(envoye, appareil), attendu);
      // Gardée 12 heures pour un téléphone éteint, remise tout de suite, et remplaçant une notification de même sujet pas encore remise.
      assert.equal(envoye.entetes.get('TTL'), '43200');
      assert.equal(envoye.entetes.get('Urgency'), 'high');
      assert.equal(envoye.entetes.get('Topic'), 'gel-2026-12-03');
    }
    await assert.rejects(dechiffrer(f.reseau.envois[0]!.corps, f.reseau.envois[0]!.adresse === telephone.adresse ? ordinateur : telephone));
  });

  it('les rafales et le rappel de purge partent aussi ; « à surveiller » (4e au 7e jour) jamais', async () => {
    const f = ferme();
    f.regler(CLE_SEUIL_RAFALES, 70);
    f.regler(CLE_ALERTE_PURGE, true);
    f.reseau.meteo.set('2026-12-02', { tMinC: 4, rafalesKmH: 75 });
    f.reseau.meteo.set('2026-12-06', { tMinC: -3, rafalesKmH: 90 });
    const telephone = await abonner(f.veille, 1);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: ['rafales-2026-12-02', 'purge-2026-12-02'] });
    assert.deepEqual(
      await Promise.all(f.reseau.envois.map((e) => lu(e, telephone))),
      [
        alerte('Rafales demain : 75\u00a0km/h (votre seuil : 70\u00a0km/h).', 'rafales-2026-12-02'),
        alerte('Minimale annoncée : +4\u00a0°C demain. Pensez à purger le circuit d’eau.', 'purge-2026-12-02'),
      ],
    );
  });

  it('« Purgé » éteint le rappel de purge, « Circuit remis en eau » le rallume', async () => {
    const f = ferme();
    f.regler(CLE_ALERTE_PURGE, true);
    f.reseau.meteo.set('2026-12-02', { tMinC: 4 });
    await abonner(f.veille, 1);
    f.enregistrer(saisie(COLLECTION_PURGE, ID_PURGE, { le: AUJOURDHUI, jourVise: '2026-12-02' }));
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: [] });
    f.enregistrer(saisie(COLLECTION_PURGE, ID_PURGE, null, true));
    f.avancer(5 * MINUTE);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: ['purge-2026-12-02'] });
  });

  it('une seule notification par alerte et par jour visé ; elle repart si la prévision s’aggrave nettement', async () => {
    const f = ferme();
    f.regler(CLE_SEUIL_RAFALES, 70);
    f.reseau.meteo.set('2026-12-03', { tMinC: -1, rafalesKmH: 75 });
    const telephone = await abonner(f.veille, 1);
    assert.deepEqual((await f.veiller()).notifiees, ['gel-2026-12-03', 'rafales-2026-12-03']);
    f.avancer(5 * MINUTE);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: [] });
    // Une heure plus tard, la prévision relue : 1,9 °C plus froid et 9 km/h de plus, ce n'est pas assez.
    f.reseau.meteo.set('2026-12-03', { tMinC: -2.9, rafalesKmH: 84 });
    f.avancer(HEURE);
    assert.deepEqual((await f.veiller()).notifiees, []);
    // 2 °C plus froid et 10 km/h de plus que la dernière notification : elles repartent.
    f.reseau.meteo.set('2026-12-03', { tMinC: -3, rafalesKmH: 85 });
    f.avancer(HEURE);
    assert.deepEqual((await f.veiller()).notifiees, ['gel-2026-12-03', 'rafales-2026-12-03']);
    assert.deepEqual(await lu(f.reseau.envois[2]!, telephone), alerte('Gel jeudi 3 : −3\u00a0°C. Tomate à protéger.', 'gel-2026-12-03'));
    // Plus doux ensuite : rien de plus.
    f.reseau.meteo.set('2026-12-03', { tMinC: -1, rafalesKmH: 75 });
    f.avancer(HEURE);
    assert.deepEqual((await f.veiller()).notifiees, []);
    assert.equal(f.reseau.envois.length, 4);
  });

  it('au plus 10 envois par veille : la suite part 5 minutes plus tard', async () => {
    const f = ferme();
    f.regler(CLE_SEUIL_RAFALES, 70);
    f.reseau.meteo.set('2026-12-02', { tMinC: -1, rafalesKmH: 80 });
    f.reseau.meteo.set('2026-12-03', { tMinC: -2 });
    for (const numero of [1, 2, 3, 4, 5]) await abonner(f.veille, numero);
    assert.deepEqual((await f.veiller()).notifiees, ['gel-2026-12-02', 'rafales-2026-12-02']);
    assert.equal(f.reseau.envois.length, 10);
    f.avancer(5 * MINUTE);
    assert.deepEqual((await f.veiller()).notifiees, ['gel-2026-12-03']);
    assert.equal(f.reseau.envois.length, 15);
  });
});

describe('les heures de silence (§ 4.7, maquette)', () => {
  it('retiennent les notifications, qui partent à la fin du silence ; rien n’est perdu', async () => {
    const f = ferme();
    f.regler(CLE_SILENCE, true);
    f.reseau.meteo.set('2026-12-03', { tMinC: -1 });
    const telephone = await abonner(f.veille, 1);
    // 22 h à la ferme : dans le silence de 21 h à 6 h proposé d'office.
    f.horloge.maintenant = Date.UTC(2026, 11, 1, 21, 0);
    assert.deepEqual(await f.veiller(), { etat: 'silence', notifiees: [] });
    // 5 h 55 le lendemain : encore le silence ; 6 h : il finit.
    f.horloge.maintenant = Date.UTC(2026, 11, 2, 4, 55);
    assert.deepEqual(await f.veiller(), { etat: 'silence', notifiees: [] });
    assert.equal(f.reseau.envois.length, 0);
    f.horloge.maintenant = Date.UTC(2026, 11, 2, 5, 0);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: ['gel-2026-12-03'] });
    assert.deepEqual(await lu(f.reseau.envois[0]!, telephone), alerte('Gel demain : −1\u00a0°C. Tomate à protéger.', 'gel-2026-12-03'));
  });

  it('suivent les heures réglées ; éteintes, rien n’est retenu', async () => {
    const f = ferme();
    f.regler(CLE_SILENCE, true);
    f.regler(CLE_SILENCE_DE, '12:30');
    f.regler(CLE_SILENCE_A, '14:30');
    f.reseau.meteo.set('2026-12-03', { tMinC: -1 });
    await abonner(f.veille, 1);
    assert.equal((await f.veiller()).etat, 'silence', '14 h 05');
    f.regler(CLE_SILENCE, false);
    assert.deepEqual((await f.veiller()).notifiees, ['gel-2026-12-03']);
  });
});

describe('le rappel du soir « Pensez au programmateur ce soir » (§ 4.2 bis, D-039)', () => {
  const BLOCS = MATERIELS.find((m) => m.cle === 'aspersion.blocs');
  assert.ok(BLOCS);
  /** Mardi 1er décembre 2026 (ou un autre jour de cette semaine), à cette heure de la ferme. */
  const a = (heure: number, minute: number, jour = 1) => Date.UTC(2026, 11, jour, heure - 1, minute);
  /** Le plan d'une zone d'aspersion de la semaine du lundi 30 novembre : `x` pour chaque jour coché, du lundi au dimanche. */
  const plan = (zone: string, jours: string, mm: number) => saisie('planning', `2026-11-30.aspersion.${zone}`, { jours: [...jours].map((j) => j === 'x'), mm });
  const rappel = (texte: string): ContenuDeNotification => ({ titre: 'Irrigation', texte, etiquette: 'rappel-du-soir', adresse: '/semaine' });
  /** Mardi soir au programmateur : B1 nord (12 mm, 2 h 00) et BF1 (7 mm, 1 h 10), les blocs à 6 mm/h. */
  function mardiSoir(options: { allume?: boolean } = {}) {
    const f = ferme();
    f.enregistrer(plan('B1n', '.x.....', 12), plan('BF1', '.x.....', 7));
    f.regler(cleMmParHeure(BLOCS!), 6);
    if (options.allume !== false) f.regler(CLE_RAPPEL_DU_SOIR, true);
    return f;
  }

  it('éteint au départ ; allumé, il part à l’heure choisie, une seule fois, à chaque appareil, et ouvre la Semaine', async () => {
    const f = mardiSoir({ allume: false });
    const telephone = await abonner(f.veille, 1);
    const ordinateur = await abonner(f.veille, 2);
    f.horloge.maintenant = a(18, 30);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: [] }, 'éteint par défaut');
    f.regler(CLE_RAPPEL_DU_SOIR, true);
    f.horloge.maintenant = a(18, 29);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: [] }, 'pas avant l’heure');
    f.horloge.maintenant = a(18, 30);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: [], rappel: true });
    assert.equal(f.reseau.envois.length, 2);
    for (const appareil of [telephone, ordinateur]) {
      const envoye = f.reseau.envois.find((e) => e.adresse === appareil.adresse);
      assert.ok(envoye);
      assert.deepEqual(await lu(envoye, appareil), rappel('Pensez au programmateur ce soir : 2 vannes, 3 h 10 en tout.'));
      // Gardé 3 heures pour un téléphone éteint : le lendemain, il ne sert plus.
      assert.equal(envoye.entetes.get('TTL'), '10800');
      assert.equal(envoye.entetes.get('Topic'), 'rappel-du-soir');
    }
    f.horloge.maintenant = a(18, 35);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: [] }, 'une seule fois par soir');
    assert.equal(f.reseau.envois.length, 2);
  });

  it('à l’heure réglée ; chaque soir qui a des vannes à régler, et rien les soirs sans', async () => {
    const f = ferme();
    f.enregistrer(plan('B1n', '.x.x...', 12));
    f.regler(cleMmParHeure(BLOCS!), 6);
    f.regler(CLE_RAPPEL_DU_SOIR, true);
    f.regler(CLE_HEURE_DU_RAPPEL, '20:15');
    const telephone = await abonner(f.veille, 1);
    f.horloge.maintenant = a(18, 30);
    assert.equal((await f.veiller()).rappel, undefined);
    f.horloge.maintenant = a(20, 15);
    assert.equal((await f.veiller()).rappel, true, 'mardi');
    f.horloge.maintenant = a(20, 15, 2);
    assert.equal((await f.veiller()).rappel, undefined, 'mercredi, rien à programmer');
    f.horloge.maintenant = a(20, 20, 3);
    assert.equal((await f.veiller()).rappel, true, 'jeudi');
    assert.deepEqual(
      await Promise.all(f.reseau.envois.map((e) => lu(e, telephone))),
      [rappel('Pensez au programmateur ce soir : 1 vanne, 1 h 00.'), rappel('Pensez au programmateur ce soir : 1 vanne, 1 h 00.')],
    );
  });

  it('il dit la liste du soir de l’écran : une ligne renvoyée par « Pas fait » y est, une ligne passée de jour n’y est plus', async () => {
    const f = mardiSoir();
    f.enregistrer(
      plan('B3n', 'x......', 6),
      saisie('coches', '2026-11-30.aspersion.B3n', { etat: 'pas-fait', au: AUJOURDHUI }),
      saisie('coches', '2026-12-01.aspersion.B1n', { etat: 'de-jour', le: AUJOURDHUI }),
    );
    const telephone = await abonner(f.veille, 1);
    f.horloge.maintenant = a(18, 30);
    assert.equal((await f.veiller()).rappel, true);
    assert.deepEqual(await lu(f.reseau.envois[0]!, telephone), rappel('Pensez au programmateur ce soir : 2 vannes, 2 h 10 en tout.'));
  });

  it('sans mm/h noté pour les blocs, il dit le nombre de vannes seul', async () => {
    const f = mardiSoir();
    f.enregistrer(saisie('reglages', cleMmParHeure(BLOCS!), null, true));
    const telephone = await abonner(f.veille, 1);
    f.horloge.maintenant = a(18, 30);
    assert.equal((await f.veiller()).rappel, true);
    assert.deepEqual(await lu(f.reseau.envois[0]!, telephone), rappel('Pensez au programmateur ce soir : 2 vannes.'));
  });

  it('les heures de silence le retiennent ; il part à leur fin si c’est dans l’heure, sinon plus ce soir-là', async () => {
    const f = mardiSoir();
    f.regler(CLE_SILENCE, true);
    f.regler(CLE_SILENCE_DE, '18:00');
    f.regler(CLE_SILENCE_A, '19:00');
    await abonner(f.veille, 1);
    f.horloge.maintenant = a(18, 30);
    assert.equal((await f.veiller()).rappel, undefined, 'dans le silence');
    f.horloge.maintenant = a(19, 0);
    assert.equal((await f.veiller()).rappel, true, 'le silence fini, dans l’heure');

    const g = mardiSoir();
    g.regler(CLE_SILENCE, true);
    g.regler(CLE_SILENCE_DE, '18:00');
    g.regler(CLE_SILENCE_A, '20:00');
    await abonner(g.veille, 1);
    for (const [heure, minute] of [[18, 30], [19, 25], [19, 30], [20, 0], [22, 0]] as const) {
      g.horloge.maintenant = a(heure, minute);
      assert.equal((await g.veiller()).rappel, undefined, `${heure} h ${minute}`);
    }
    assert.equal(g.reseau.envois.length, 0);
  });

  it('sans commune choisie, il part quand même : il ne dépend pas de la météo', async () => {
    const f = mardiSoir();
    f.enregistrer(saisie('reglages', CLE_COMMUNE, null, true));
    await abonner(f.veille, 1);
    f.horloge.maintenant = a(18, 30);
    assert.deepEqual(await f.veiller(), { etat: 'sans-commune', notifiees: [], rappel: true });
  });

  it('non remis (service de notification en panne), il repart à la veille suivante', async () => {
    const f = mardiSoir();
    const telephone = await abonner(f.veille, 1);
    f.reseau.statuts.set(telephone.adresse, 500);
    f.horloge.maintenant = a(18, 30);
    assert.equal((await f.veiller()).rappel, undefined);
    f.reseau.statuts.delete(telephone.adresse);
    f.horloge.maintenant = a(18, 35);
    assert.equal((await f.veiller()).rappel, true);
    assert.equal(f.reseau.envois.length, 2);
  });

  it('avec des alertes : le rappel d’abord, puis les alertes, au plus 10 envois par veille', async () => {
    const f = mardiSoir();
    f.reseau.meteo.set('2026-12-02', { tMinC: -1 });
    f.reseau.meteo.set('2026-12-03', { tMinC: -2 });
    for (const numero of [1, 2, 3, 4, 5]) await abonner(f.veille, numero);
    f.horloge.maintenant = a(18, 30);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: ['gel-2026-12-02'], rappel: true });
    assert.equal(f.reseau.envois.length, 10);
    f.horloge.maintenant = a(18, 35);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: ['gel-2026-12-03'] });
    assert.deepEqual(
      [...new Set(f.reseau.envois.map((e) => e.entetes.get('Topic')))],
      ['rappel-du-soir', 'gel-2026-12-02', 'gel-2026-12-03'],
    );
  });
});

describe('la prévision, relue chez Open-Meteo par le serveur', () => {
  it('au plus une fois par heure ; après un échec, pas avant 15 minutes, et la dernière lue sert encore', async () => {
    const f = ferme();
    await abonner(f.veille, 1);
    const demandes = async (minutes: number) => {
      f.horloge.maintenant = MAINTENANT + minutes * MINUTE;
      assert.equal((await f.veiller()).etat, 'fait', `à ${minutes} min`);
      return f.reseau.previsions.length;
    };
    assert.equal(await demandes(0), 1);
    assert.equal(await demandes(5), 1);
    assert.equal(await demandes(55), 1);
    f.reseau.openMeteoEnPanne = true;
    assert.equal(await demandes(60), 2);
    assert.equal(await demandes(70), 2);
    assert.equal(await demandes(75), 3);
    f.reseau.openMeteoEnPanne = false;
    assert.equal(await demandes(80), 3);
    assert.equal(await demandes(90), 4);
    assert.equal(await demandes(95), 4);
    // La demande est celle de l'appli : la commune choisie, en jours de la ferme.
    const [demande] = f.reseau.previsions;
    assert.equal(demande?.origin + (demande?.pathname ?? ''), 'https://api.open-meteo.com/v1/forecast');
    assert.equal(demande?.searchParams.get('latitude'), '46.5');
    assert.equal(demande?.searchParams.get('timezone'), 'Europe/Paris');
  });

  it('plus de 12 heures sans prévision relue : plus rien ne part, jusqu’à la suivante', async () => {
    const f = ferme();
    await abonner(f.veille, 1);
    assert.equal((await f.veiller()).etat, 'fait');
    f.reseau.openMeteoEnPanne = true;
    f.reseau.meteo.set('2026-12-03', { tMinC: -1 });
    f.avancer(12 * HEURE + 5 * MINUTE);
    assert.deepEqual(await f.veiller(), { etat: 'sans-prevision', notifiees: [] });
    f.reseau.openMeteoEnPanne = false;
    f.avancer(15 * MINUTE);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: ['gel-2026-12-03'] });
  });

  it('une autre commune choisie : la prévision gardée ne sert plus, elle est relue', async () => {
    const f = ferme();
    await abonner(f.veille, 1);
    await f.veiller();
    f.regler(CLE_COMMUNE, { ...EXEMPLEVILLE, nom: 'Autreville', latitude: 45.25 });
    f.avancer(5 * MINUTE);
    await f.veiller();
    assert.deepEqual(
      f.reseau.previsions.map((demande) => demande.searchParams.get('latitude')),
      ['46.5', '45.25'],
    );
  });

  it('une seule veille à la fois : la suivante attend la fin de celle en cours', async () => {
    const f = ferme();
    await abonner(f.veille, 1);
    const [une, deux] = await Promise.all([f.veiller(), f.veiller()]);
    assert.equal(une, deux);
    assert.equal(f.reseau.previsions.length, 1);
  });

  it('le faux Open-Meteo d’un essai local n’est suivi que dans l’environnement d’essai', async () => {
    for (const essai of [false, true]) {
      const f = ferme({ essai });
      await abonner(f.veille, 1);
      await f.veille.veiller(f.horloge.maintenant, { openMeteo: 'http://127.0.0.1:9999/previsions' });
      const [demande] = f.reseau.previsions;
      assert.equal(demande?.origin, essai ? 'http://127.0.0.1:9999' : 'https://api.open-meteo.com');
      assert.equal(demande?.searchParams.get('longitude'), '2.5');
    }
  });
});

describe('les appareils abonnés', () => {
  it('un appareil disparu (410) est oublié ; une panne du service (500) laisse l’alerte pour la veille suivante', async () => {
    const f = ferme();
    f.reseau.meteo.set('2026-12-03', { tMinC: -1 });
    const perdu = await abonner(f.veille, 1);
    const enPanne = await abonner(f.veille, 2);
    f.reseau.statuts.set(perdu.adresse, 410);
    f.reseau.statuts.set(enPanne.adresse, 500);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: [] });
    f.reseau.statuts.delete(enPanne.adresse);
    f.avancer(5 * MINUTE);
    assert.deepEqual(await f.veiller(), { etat: 'fait', notifiees: ['gel-2026-12-03'] });
    assert.deepEqual(
      f.reseau.envois.map((e) => e.adresse),
      [perdu.adresse, enPanne.adresse, enPanne.adresse],
    );
  });

  it('au plus 5 appareils : le moins récemment vu est oublié ; un appareil qui revient est renouvelé', async () => {
    const f = ferme();
    const appareils: Appareil[] = [];
    for (const numero of [1, 2, 3, 4, 5]) appareils.push(await abonner(f.veille, numero, MAINTENANT + numero));
    // Le premier revient (ouverture de l'appli) : il devient le plus récent.
    assert.equal(await f.veille.abonner(appareils[0]!, MAINTENANT + 10), true);
    await abonner(f.veille, 6, MAINTENANT + 11);
    assert.equal(await f.veille.essayer(appareils[1]!.adresse, MAINTENANT), false);
    assert.equal(f.reseau.envois.length, 0, 'rien n’est envoyé à un appareil oublié');
    assert.equal(await f.veille.essayer(appareils[0]!.adresse, MAINTENANT), true);
  });

  it('refuse une clé d’appareil qui n’est pas sur la courbe : aucun message ne pourrait lui être chiffré', async () => {
    const f = ferme();
    const appareil = await nouvelAppareil();
    const horsCourbe = `BA${'A'.repeat(85)}`;
    assert.equal(await f.veille.abonner({ ...appareil, p256dh: horsCourbe, adresse: `${SERVICE}1` }, MAINTENANT), false);
    assert.deepEqual(await f.veiller(), { etat: 'sans-abonnement', notifiees: [] });
  });

  it('la notification d’essai ne part qu’à l’appareil qui la demande ; « Ne plus les recevoir ici » l’oublie', async () => {
    const f = ferme();
    const telephone = await abonner(f.veille, 1);
    await abonner(f.veille, 2);
    assert.equal(await f.veille.essayer(telephone.adresse, MAINTENANT), true);
    assert.equal(f.reseau.envois.length, 1);
    assert.deepEqual(await lu(f.reseau.envois[0]!, telephone), NOTIFICATION_D_ESSAI);
    assert.equal(f.reseau.envois[0]!.entetes.get('TTL'), '600');
    f.veille.desabonner(telephone.adresse);
    assert.equal(await f.veille.essayer(telephone.adresse, MAINTENANT), false);
    assert.equal(f.reseau.envois.length, 1);
  });
});

describe('ce que la veille garde dans la base de la ferme', () => {
  function deuxVeillesSurLaMemeBase() {
    const { sql, enTransaction } = baseEnMemoire();
    const registre = new Registre(sql, enTransaction, () => MAINTENANT);
    registre.preparer();
    const { reseau, telecharger } = fauxReseau();
    const nouvelle = () => {
      const veille = new Veille(sql, registre, { telecharger });
      veille.preparer();
      return veille;
    };
    return { sql, registre, reseau, nouvelle };
  }

  it('la clé de l’appli : tirée une fois, gardée, et la même après un redémarrage du serveur ; elle signe les envois', async () => {
    const { reseau, nouvelle } = deuxVeillesSurLaMemeBase();
    const premiere = nouvelle();
    const [a, b] = await Promise.all([premiere.clePublique(), premiere.clePublique()]);
    assert.equal(a, b);
    assert.match(a, /^B[A-Za-z0-9_-]{86}$/);
    const apresRedemarrage = nouvelle();
    assert.equal(await apresRedemarrage.clePublique(), a);
    const appareil = { ...(await nouvelAppareil()), adresse: `${SERVICE}1` };
    await apresRedemarrage.abonner(appareil, MAINTENANT);
    assert.equal(await apresRedemarrage.essayer(appareil.adresse, MAINTENANT), true);
    assert.match(reseau.envois[0]?.entetes.get('Authorization') ?? '', new RegExp(`^vapid t=[^,]+, k=${a}$`));
  });

  it('un jour passé ne se notifie plus : ses traces s’effacent', async () => {
    const { sql, registre, reseau, nouvelle } = deuxVeillesSurLaMemeBase();
    const veille = nouvelle();
    registre.envoyer([saisie('reglages', CLE_COMMUNE, EXEMPLEVILLE), saisie('reglages', cleCulture(TOMATE!), true), saisie('reglages', CLE_ALERTE_PURGE, false)]);
    reseau.meteo.set(AUJOURDHUI, { tMinC: -1 });
    await veille.abonner({ ...(await nouvelAppareil()), adresse: `${SERVICE}1` }, MAINTENANT);
    assert.deepEqual((await veille.veiller(MAINTENANT)).notifiees, ['gel-2026-12-01']);
    const notees = () => sql.exec('SELECT cle FROM notifiees').toArray().map((rang) => rang.cle);
    assert.deepEqual(notees(), ['gel-2026-12-01']);
    await veille.veiller(Date.UTC(2026, 11, 2, 8, 0));
    assert.deepEqual(notees(), []);
  });

  it('les alertes notifiées, pour la pastille « notification envoyée » : leurs clés seules, triées, gardées après un redémarrage', async () => {
    const { registre, reseau, nouvelle } = deuxVeillesSurLaMemeBase();
    const veille = nouvelle();
    assert.deepEqual(veille.alertesNotifiees(), []);
    registre.envoyer([saisie('reglages', CLE_COMMUNE, EXEMPLEVILLE), saisie('reglages', cleCulture(TOMATE!), true), saisie('reglages', CLE_SEUIL_RAFALES, 70)]);
    reseau.meteo.set('2026-12-03', { tMinC: -1 });
    reseau.meteo.set('2026-12-02', { rafalesKmH: 80 });
    await veille.abonner({ ...(await nouvelAppareil()), adresse: `${SERVICE}1` }, MAINTENANT);
    await veille.veiller(MAINTENANT);
    // Le rappel de purge, allumé d'office, part aussi pour le froid du jeudi.
    assert.deepEqual(nouvelle().alertesNotifiees(), ['gel-2026-12-03', 'purge-2026-12-03', 'rafales-2026-12-02']);
  });

  it('le jour du dernier rappel du soir est gardé : un redémarrage du serveur ne le renvoie pas', async () => {
    const { registre, reseau, nouvelle } = deuxVeillesSurLaMemeBase();
    const blocs = MATERIELS.find((m) => m.cle === 'aspersion.blocs');
    assert.ok(blocs);
    registre.envoyer([
      saisie('planning', '2026-11-30.aspersion.B1n', { jours: [false, true, false, false, false, false, false], mm: 12 }),
      saisie('reglages', cleMmParHeure(blocs), 6),
      saisie('reglages', CLE_RAPPEL_DU_SOIR, true),
    ]);
    const appareil = { ...(await nouvelAppareil()), adresse: `${SERVICE}1` };
    const premiere = nouvelle();
    await premiere.abonner(appareil, MAINTENANT);
    const aDixHuitHeuresTrente = Date.UTC(2026, 11, 1, 17, 30);
    assert.equal((await premiere.veiller(aDixHuitHeuresTrente)).rappel, true);
    assert.equal((await nouvelle().veiller(aDixHuitHeuresTrente + 5 * MINUTE)).rappel, undefined);
    assert.equal(reseau.envois.length, 1);
  });
});

/** Le réveil de la base, comme `ctx.storage` chez Cloudflare : une seule heure à la fois. */
function fauxReveil(): Reveil & { heure: number | null; poses: number[] } {
  const reveil = {
    heure: null as number | null,
    poses: [] as number[],
    quand: async () => reveil.heure,
    poser: async (heure: number) => {
      reveil.heure = heure;
      reveil.poses.push(heure);
    },
  };
  return reveil;
}

describe('le réveil de la base : une veille toutes les 5 minutes, tant qu’un appareil est abonné', () => {
  it('posé au premier abonnement (et au démarrage de la base), dans 5 minutes ; un réveil déjà posé ne bouge pas', async () => {
    const f = ferme();
    const reveil = fauxReveil();
    await f.veille.armer(reveil, MAINTENANT);
    assert.equal(reveil.heure, null, 'sans appareil abonné, pas de réveil');
    await abonner(f.veille, 1);
    await f.veille.armer(reveil, MAINTENANT);
    assert.equal(reveil.heure, MAINTENANT + 5 * MINUTE);
    await abonner(f.veille, 2, MAINTENANT + MINUTE);
    await f.veille.armer(reveil, MAINTENANT + MINUTE);
    assert.deepEqual(reveil.poses, [MAINTENANT + 5 * MINUTE]);
  });

  it('il sonne : la veille, puis le réveil suivant ; sans appareil abonné, plus de réveil', async () => {
    const f = ferme();
    f.reseau.meteo.set('2026-12-03', { tMinC: -1 });
    const reveil = fauxReveil();
    const appareil = await abonner(f.veille, 1);
    await f.veille.auReveil(reveil, MAINTENANT);
    assert.equal(f.reseau.envois.length, 1);
    assert.equal((await lu(f.reseau.envois[0]!, appareil))?.etiquette, 'gel-2026-12-03');
    assert.equal(reveil.heure, MAINTENANT + 5 * MINUTE);
    f.veille.desabonner(appareil.adresse);
    reveil.heure = null;
    await f.veille.auReveil(reveil, MAINTENANT + 5 * MINUTE);
    assert.equal(reveil.heure, null);
    assert.deepEqual(reveil.poses, [MAINTENANT + 5 * MINUTE]);
  });

  it('une veille qui échoue n’arrête rien : le réveil suivant est posé quand même', async () => {
    const { sql, enTransaction } = baseEnMemoire();
    const registre = new Registre(sql, enTransaction, () => MAINTENANT);
    registre.preparer();
    const panne = () => {
      throw new Error('SQLITE_IOERR');
    };
    const enPanne = { valeur: panne, lignes: panne };
    const veille = new Veille(sql, enPanne, { telecharger: fauxReseau().telecharger });
    veille.preparer();
    await abonner(veille, 1);
    const reveil = fauxReveil();
    await veille.auReveil(reveil, MAINTENANT);
    assert.equal(reveil.heure, MAINTENANT + 5 * MINUTE);
  });

  it('en essai local, la veille du réveil croit être à l’heure dite ; le réveil suivant suit la vraie heure', async () => {
    const f = ferme({ essai: true });
    f.reseau.meteo.set('2026-12-03', { tMinC: -1 });
    await abonner(f.veille, 1);
    const reveil = fauxReveil();
    const vraieHeure = Date.UTC(2027, 0, 15, 9, 0);
    await f.veille.auReveil(reveil, vraieHeure, { veilleA: MAINTENANT, options: {} });
    assert.deepEqual(
      f.reseau.envois.map((envoi) => envoi.entetes.get('Topic')),
      ['gel-2026-12-03'],
    );
    assert.equal(reveil.heure, vraieHeure + 5 * MINUTE);
  });
});
