/**
 * La lecture de la météo par l'appareil (cahier des charges, § 4.1 ; § 7
 * quinquies ; D-020) : rien sans commune, une lecture à l'ouverture et sur
 * « Actualiser », la dernière lecture gardée et visible sans réseau, une
 * seule lecture à la fois ; chaque lecture garde la pluie prévue pour demain
 * (§ 4.8, D-021). Open-Meteo est simulé ; la commune est fictive.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { chercherCommunes, LecteurMeteo, type Telecharger } from '../src/donnees/meteo.ts';
import { ADRESSE_DES_COMMUNES, ADRESSE_DES_PREVISIONS, type Lieu } from '../src/metier/meteo.ts';
import { COLLECTION_PREVISIONS } from '../src/metier/pluie.ts';
import { CLE_COMMUNE } from '../src/metier/reglages.ts';
import { MILLISECONDES_PAR_JOUR, MILLISECONDES_PAR_MINUTE } from '../src/metier/temps.ts';

const DEPART = Date.parse('2026-12-02T07:00:00+01:00');
const EXEMPLEVILLE: Lieu = { nom: 'Exempleville', precision: 'Exemple-Atlantique', latitude: 46.5, longitude: 2.5 };
const AUTREVILLE: Lieu = { nom: 'Autreville', precision: 'Exemple-Maritime', latitude: 45.25, longitude: -1.75 };

/** Une réponse d'Open-Meteo de deux jours, ET0 et pluie seulement. */
function previsions(et0Mm: number, sansVent = false) {
  const daily: Record<string, unknown> = {
    time: ['2026-12-02', '2026-12-03'],
    et0_fao_evapotranspiration: [et0Mm, 1],
    precipitation_sum: [0, 2],
    wind_speed_10m_mean: [10, 12],
  };
  if (sansVent) delete daily.wind_speed_10m_mean;
  return { timezone: 'Europe/Paris', daily };
}

/** Une réponse d'Open-Meteo dont on choisit les jours et leur pluie (`null` : inconnue). */
function pluies(jours: Record<string, number | null>) {
  return Response.json({ timezone: 'Europe/Paris', daily: { time: Object.keys(jours), precipitation_sum: Object.values(jours) } });
}

/** Un Open-Meteo simulé : chaque demande est notée ; la réponse se règle à la demande. */
function openMeteo() {
  const demandes: string[] = [];
  let repondre: (adresse: string) => Promise<Response> = () => Promise.resolve(Response.json(previsions(0.8)));
  const telecharger: Telecharger = (adresse, options) => {
    demandes.push(adresse);
    assert.equal(options.credentials, 'omit', 'jamais de cookie vers un autre site');
    assert.equal(options.cache, 'no-store');
    return repondre(adresse);
  };
  return { demandes, telecharger, regler: (r: typeof repondre) => void (repondre = r) };
}

/** Une promesse qu'on tient à la main : la réponse arrive quand le test le décide. */
function enAttente() {
  let tenir: (r: Response) => void = () => undefined;
  const promesse = new Promise<Response>((ok) => (tenir = ok));
  return { promesse, tenir };
}

async function appareil() {
  let maintenant = DEPART;
  const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', {
    horloge: () => maintenant,
    nouvelIdentifiant: () => '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10',
  });
  const reseau = openMeteo();
  const meteo = new LecteurMeteo(magasin, reseau.telecharger, () => maintenant);
  return { magasin, meteo, reseau, avancer: (ms: number) => void (maintenant += ms) };
}

/** Une fenêtre réduite à ce que `brancher` écoute. */
function fenetre() {
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  return Object.assign(new EventTarget(), { document }) as unknown as Window & { document: { visibilityState: string } };
}

describe('lire la météo', () => {
  it('sans commune, rien n’est demandé à personne', async () => {
    const { meteo, reseau } = await appareil();
    assert.equal(meteo.etat, 'sans-commune');
    await meteo.lire(true);
    assert.deepEqual(reseau.demandes, []);
    assert.equal(meteo.lecture, null);
    assert.equal(meteo.etat, 'sans-commune');
  });

  it('avec une commune : une demande à Open-Meteo pour sa position, la lecture gardée avec son heure', async () => {
    const { magasin, meteo, reseau } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    const vus: string[] = [];
    meteo.ecouter(() => vus.push(meteo.etat));
    await meteo.lire();
    assert.equal(reseau.demandes.length, 1);
    const adresse = new URL(reseau.demandes[0]!);
    assert.equal(`${adresse.origin}${adresse.pathname}`, ADRESSE_DES_PREVISIONS);
    assert.equal(adresse.searchParams.get('latitude'), '46.5');
    assert.equal(adresse.searchParams.get('longitude'), '2.5');
    assert.deepEqual(vus, ['en-cours', 'a-jour']);
    assert.equal(meteo.lecture?.luLe, DEPART);
    assert.deepEqual(
      meteo.lecture?.jours.map((j) => [j.jour, j.et0Mm, j.pluieMm, j.ventKmH, j.tMinC]),
      [
        ['2026-12-02', 0.8, 0, 10, null],
        ['2026-12-03', 1, 2, 12, null],
      ],
    );
    assert.deepEqual(
      magasin.envoisEnAttente().map((l) => [l.collection, l.id, l.valeur]),
      [
        ['reglages', CLE_COMMUNE, EXEMPLEVILLE],
        [COLLECTION_PREVISIONS, '2026-12-03', { mm: 2 }],
      ],
      'la lecture reste dans l’appareil : seules la commune et la pluie prévue pour demain partent au serveur',
    );
  });

  it('une lecture de moins d’un quart d’heure n’est pas refaite à l’ouverture ; « Actualiser » la refait toujours', async () => {
    const { magasin, meteo, reseau, avancer } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    await meteo.lire();
    avancer(14 * MILLISECONDES_PAR_MINUTE);
    await meteo.lire();
    assert.equal(reseau.demandes.length, 1);
    await meteo.lire(true);
    assert.equal(reseau.demandes.length, 2);
    avancer(15 * MILLISECONDES_PAR_MINUTE);
    await meteo.lire();
    assert.equal(reseau.demandes.length, 3);
  });

  it('sans réseau, la dernière lecture reste, et l’état le dit', async () => {
    const { magasin, meteo, reseau } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    await meteo.lire();
    reseau.regler(() => Promise.reject(new TypeError('Failed to fetch')));
    await meteo.lire(true);
    assert.equal(meteo.etat, 'hors-reseau');
    assert.equal(meteo.lecture?.luLe, DEPART);
  });

  it('une réponse refusée ou illisible : erreur, et la dernière lecture reste', async () => {
    const { magasin, meteo, reseau } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    await meteo.lire();
    for (const mauvaise of [
      () => new Response('panne', { status: 503 }),
      () => new Response('{ pas du JSON', { status: 200 }),
      () => Response.json({ daily: { time: ['2026-12-02'], precipitation_sum: [1, 2] } }),
    ]) {
      reseau.regler(() => Promise.resolve(mauvaise()));
      await meteo.lire(true);
      assert.equal(meteo.etat, 'erreur');
      assert.equal(meteo.lecture?.luLe, DEPART);
    }
  });

  it('si Open-Meteo refuse la demande (un chiffre inconnu), elle est refaite sans le vent moyen : le reste arrive', async () => {
    const { magasin, meteo, reseau } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    reseau.regler((adresse) =>
      Promise.resolve(
        adresse.includes('wind_speed_10m_mean')
          ? Response.json({ error: true, reason: 'Cannot initialize ForecastVariableDaily' }, { status: 400 })
          : Response.json(previsions(0.8, true)),
      ),
    );
    await meteo.lire();
    assert.equal(reseau.demandes.length, 2);
    assert.ok(!reseau.demandes[1]!.includes('wind_speed_10m_mean'));
    assert.equal(meteo.etat, 'a-jour');
    assert.deepEqual(
      meteo.lecture?.jours.map((j) => [j.et0Mm, j.ventKmH]),
      [
        [0.8, null],
        [1, null],
      ],
    );
  });

  it('une seule lecture à la fois', async () => {
    const { magasin, meteo, reseau } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    const reponse = enAttente();
    reseau.regler(() => reponse.promesse);
    const premiere = meteo.lire(true);
    const seconde = meteo.lire(true);
    assert.equal(meteo.etat, 'en-cours');
    reponse.tenir(Response.json(previsions(0.8)));
    await Promise.all([premiere, seconde]);
    assert.equal(reseau.demandes.length, 1);
  });

  it('la lecture d’une autre commune ne s’affiche jamais pour la commune des réglages', async () => {
    const { magasin, meteo } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    await meteo.lire();
    const luLe = () => meteo.lecture?.luLe ?? null;
    await magasin.modifier('reglages', CLE_COMMUNE, AUTREVILLE);
    assert.equal(luLe(), null);
    await magasin.modifier('reglages', CLE_COMMUNE, { ...AUTREVILLE, ...EXEMPLEVILLE, nom: 'Exempleville-Centre' });
    assert.equal(luLe(), DEPART, 'même position : même météo');
  });

  it('la commune change pendant une lecture : celle-ci est écartée, la nouvelle commune est lue juste après', async () => {
    const { magasin, meteo, reseau } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    const reponse = enAttente();
    reseau.regler(() => reponse.promesse);
    const lecture = meteo.lire(true);
    await magasin.modifier('reglages', CLE_COMMUNE, AUTREVILLE);
    reseau.regler(() => Promise.resolve(Response.json(previsions(2.5))));
    reponse.tenir(Response.json(previsions(0.8)));
    await lecture;
    assert.equal(reseau.demandes.length, 2);
    assert.equal(new URL(reseau.demandes[1]!).searchParams.get('latitude'), '45.25');
    assert.equal(meteo.lecture?.latitude, 45.25);
    assert.equal(meteo.lecture?.jours[0]?.et0Mm, 2.5);
  });
});

describe('garder la pluie prévue pour demain (§ 4.8, D-021)', () => {
  /** Les pluies prévues gardées, par jour. */
  const gardees = (magasin: Magasin) => Object.fromEntries(magasin.lignes(COLLECTION_PREVISIONS).map((l) => [l.id, l.valeur]));

  it('chaque lecture garde la pluie annoncée pour demain, à la ferme, comme une ligne de données', async () => {
    const { magasin, meteo } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    await meteo.lire();
    assert.deepEqual(gardees(magasin), { '2026-12-03': { mm: 2 } }, 'demain seulement : ni aujourd’hui ni les autres jours');
  });

  it('la même annonce n’écrit rien de nouveau ; une annonce changée le même jour remplace la précédente', async () => {
    const { magasin, meteo, reseau, avancer } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    await meteo.lire();
    const ecriteLe = () => magasin.lignes(COLLECTION_PREVISIONS)[0]?.modifieLe;
    const premiere = ecriteLe();
    avancer(20 * MILLISECONDES_PAR_MINUTE);
    await meteo.lire(true);
    assert.equal(ecriteLe(), premiere, 'rien n’a changé : la ligne n’est pas réécrite');
    reseau.regler(() => Promise.resolve(pluies({ '2026-12-02': 0, '2026-12-03': 6.5 })));
    avancer(20 * MILLISECONDES_PAR_MINUTE);
    await meteo.lire(true);
    assert.deepEqual(gardees(magasin), { '2026-12-03': { mm: 6.5 } }, 'la dernière annonce de la veille');
  });

  it('le lendemain, c’est le jour d’après qui est gardé ; l’annonce de la veille ne bouge plus', async () => {
    const { magasin, meteo, reseau, avancer } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    await meteo.lire();
    avancer(MILLISECONDES_PAR_JOUR);
    reseau.regler(() => Promise.resolve(pluies({ '2026-12-03': 9.5, '2026-12-04': 1 })));
    await meteo.lire(true);
    assert.deepEqual(gardees(magasin), { '2026-12-03': { mm: 2 }, '2026-12-04': { mm: 1 } });
  });

  it('une pluie annoncée inconnue n’est pas gardée : jamais un zéro inventé', async () => {
    const { magasin, meteo, reseau } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    reseau.regler(() => Promise.resolve(pluies({ '2026-12-02': 0, '2026-12-03': null })));
    await meteo.lire();
    assert.equal(meteo.etat, 'a-jour');
    assert.deepEqual(gardees(magasin), {});
  });

  it('une lecture écartée (la commune a changé entre-temps) ne garde rien', async () => {
    const { magasin, meteo, reseau } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    const reponse = enAttente();
    reseau.regler(() => reponse.promesse);
    const lecture = meteo.lire(true);
    await magasin.modifier('reglages', CLE_COMMUNE, AUTREVILLE);
    reseau.regler(() => Promise.resolve(pluies({ '2026-12-02': 0, '2026-12-03': null })));
    reponse.tenir(pluies({ '2026-12-02': 0, '2026-12-03': 9.5 }));
    await lecture;
    assert.equal(meteo.lecture?.latitude, 45.25);
    assert.deepEqual(gardees(magasin), {});
  });
});

describe('les lectures branchées sur l’appli', () => {
  it('ouverte sans commune, l’appli lit la météo dès que la commune est choisie', async () => {
    const { magasin, meteo, reseau } = await appareil();
    meteo.brancher(fenetre());
    await meteo.lire();
    assert.deepEqual(reseau.demandes, []);
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    await meteo.lire();
    assert.equal(reseau.demandes.length, 1);
    assert.equal(meteo.etat, 'a-jour');
    assert.equal(meteo.lecture?.latitude, 46.5);
  });

  it('à l’ouverture, au retour du réseau, au retour sur l’appli et au changement de commune ; débranchées, plus rien', async () => {
    const { magasin, meteo, reseau, avancer } = await appareil();
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    const f = fenetre();
    const debrancher = meteo.brancher(f);
    await meteo.lire();
    assert.equal(reseau.demandes.length, 1, 'à l’ouverture');

    avancer(20 * MILLISECONDES_PAR_MINUTE);
    f.dispatchEvent(new Event('online'));
    await meteo.lire();
    assert.equal(reseau.demandes.length, 2, 'au retour du réseau');

    avancer(20 * MILLISECONDES_PAR_MINUTE);
    f.document.visibilityState = 'hidden';
    f.document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(reseau.demandes.length, 2, 'appli quittée : rien');
    f.document.visibilityState = 'visible';
    f.document.dispatchEvent(new Event('visibilitychange'));
    await meteo.lire();
    assert.equal(reseau.demandes.length, 3, 'au retour sur l’appli');

    await magasin.modifier('reglages', CLE_COMMUNE, AUTREVILLE);
    await meteo.lire();
    assert.equal(reseau.demandes.length, 4, 'nouvelle commune, lue tout de suite');
    assert.equal(meteo.lecture?.latitude, 45.25);

    await magasin.modifier('reglages', CLE_COMMUNE, null);
    assert.equal(meteo.etat, 'sans-commune');

    debrancher();
    avancer(20 * MILLISECONDES_PAR_MINUTE);
    await magasin.modifier('reglages', CLE_COMMUNE, EXEMPLEVILLE);
    f.dispatchEvent(new Event('online'));
    assert.equal(reseau.demandes.length, 4);
  });
});

describe('chercher une commune', () => {
  it('par son nom, chez Open-Meteo ; sans réseau ou sur une réponse illisible, l’échec est dit', async () => {
    const demandes: string[] = [];
    const repondre =
      (reponse: () => Promise<Response>): Telecharger =>
      (adresse) => {
        demandes.push(adresse);
        return reponse();
      };
    const trouvees = await chercherCommunes(
      'Exemple',
      repondre(() => Promise.resolve(Response.json({ results: [{ name: 'Exempleville', latitude: 46.5, longitude: 2.5, feature_code: 'PPL', admin2: 'Exemple-Atlantique' }] }))),
    );
    assert.deepEqual(trouvees, { communes: [{ nom: 'Exempleville', precision: 'Exemple-Atlantique', latitude: 46.5, longitude: 2.5 }] });
    const adresse = new URL(demandes[0]!);
    assert.equal(`${adresse.origin}${adresse.pathname}`, ADRESSE_DES_COMMUNES);
    assert.equal(adresse.searchParams.get('name'), 'Exemple');
    assert.deepEqual(await chercherCommunes('Exemple', repondre(() => Promise.resolve(Response.json({})))), { communes: [] });
    assert.deepEqual(await chercherCommunes('Exemple', repondre(() => Promise.reject(new TypeError('Failed to fetch')))), { echec: 'hors-reseau' });
    assert.deepEqual(await chercherCommunes('Exemple', repondre(() => Promise.resolve(new Response('panne', { status: 500 })))), { echec: 'erreur' });
  });
});
