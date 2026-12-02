/**
 * La météo (cahier des charges, § 4.1 ; D-007, D-020) : la demande à
 * Open-Meteo, la lecture de sa réponse, le déficit climatique jour par jour
 * et en cumul, et ce que la page en écrit. La commune des essais est
 * fictive : la vraie est une donnée de la ferme, jamais écrite ici.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { lireLigne } from '../src/donnees/lignes.ts';
import { ecrireJourCourt, ecrireJourEtDate } from '../src/metier/calendrier.ts';
import { ecrireQuandProche } from '../src/metier/dates.ts';
import {
  ADRESSE_DES_COMMUNES,
  ADRESSE_DES_PREVISIONS,
  adresseDesCommunes,
  adresseDesPrevisions,
  chiffresDuJour,
  cielDu,
  COEFFICIENT_SOUS_TUNNEL,
  cumulDuDeficit,
  deficitDuJour,
  directionDuVent,
  ecrireDegres,
  ecrireKmH,
  ecrireMm,
  estGel,
  estLieuValide,
  JOURS_A_VENIR,
  JOURS_D_HISTORIQUE,
  JOURS_PASSES,
  lireLaLectureGardee,
  lireLesCommunes,
  lireLesPrevisions,
  memePosition,
  type JourMeteo,
  type LectureMeteo,
  type Lieu,
} from '../src/metier/meteo.ts';
import { CLE_COMMUNE, estReglageValide, REGLAGES, valeurDuReglage } from '../src/metier/reglages.ts';

/** Une commune fictive : aucune donnée de la ferme dans le dépôt. */
const EXEMPLEVILLE: Lieu = { nom: 'Exempleville', precision: '99001, Exemple-Atlantique, Région d’Exemple', latitude: 46.5, longitude: 2.5 };

const NOMS = {
  et0Mm: 'et0_fao_evapotranspiration',
  pluieMm: 'precipitation_sum',
  tMinC: 'temperature_2m_min',
  tMaxC: 'temperature_2m_max',
  ventKmH: 'wind_speed_10m_mean',
  rafalesKmH: 'wind_gusts_10m_max',
  directionDeg: 'wind_direction_10m_dominant',
  code: 'weather_code',
} as const;

const UNITES = {
  time: 'iso8601',
  et0_fao_evapotranspiration: 'mm',
  precipitation_sum: 'mm',
  temperature_2m_min: '°C',
  temperature_2m_max: '°C',
  wind_speed_10m_mean: 'km/h',
  wind_gusts_10m_max: 'km/h',
  wind_direction_10m_dominant: '°',
  weather_code: 'wmo code',
};

/** Une réponse comme celles d'Open-Meteo : `daily` en colonnes, une valeur par jour. */
function reponse(time: unknown[], colonnes: Record<string, unknown>, ajouts: Record<string, unknown> = {}) {
  return {
    latitude: 46.5,
    longitude: 2.5,
    generationtime_ms: 0.4,
    utc_offset_seconds: 3600,
    timezone: 'Europe/Paris',
    timezone_abbreviation: 'GMT+1',
    elevation: 150,
    daily_units: UNITES,
    daily: { time, ...colonnes },
    ...ajouts,
  };
}

const TROIS_JOURS = ['2026-12-01', '2026-12-02', '2026-12-03'];
const COLONNES = {
  [NOMS.et0Mm]: [0.62, 2.25, null],
  [NOMS.pluieMm]: [0, 12.04, 0.05],
  [NOMS.tMinC]: [-2.4, 3.1, 0.4],
  [NOMS.tMaxC]: [8.6, 11, 9.95],
  [NOMS.ventKmH]: [11.6, 8.04, 25],
  [NOMS.rafalesKmH]: [30.2, 22, 61.9],
  [NOMS.directionDeg]: [271, 4, 182],
  [NOMS.code]: [0, 61, 3],
};

function jour(j: string, chiffres: Partial<JourMeteo> = {}): JourMeteo {
  return { jour: j, et0Mm: null, pluieMm: null, tMinC: null, tMaxC: null, ventKmH: null, rafalesKmH: null, directionDeg: null, code: null, ...chiffres };
}

describe('la demande à Open-Meteo (§ 4.1)', () => {
  it('90 jours passés (pour l’historique des précipitations), aujourd’hui et 7 à venir, en jours de la ferme, modèle « Automatique » (aucun modèle nommé)', () => {
    assert.equal(JOURS_PASSES, 7, 'la page montre les 7 derniers jours');
    assert.equal(JOURS_A_VENIR, 7);
    assert.equal(JOURS_D_HISTORIQUE, 90, 'l’historique remonte jusqu’à 90 jours (§ 4.8)');
    const adresse = new URL(adresseDesPrevisions(EXEMPLEVILLE));
    assert.equal(`${adresse.origin}${adresse.pathname}`, ADRESSE_DES_PREVISIONS);
    assert.deepEqual(Object.fromEntries(adresse.searchParams), {
      latitude: '46.5',
      longitude: '2.5',
      daily: Object.values(NOMS).join(','),
      timezone: 'Europe/Paris',
      past_days: '90',
      forecast_days: '8',
    });
    assert.ok(!adresse.searchParams.has('models'));
  });

  it('sans les chiffres facultatifs, le vent moyen n’est pas demandé, tout le reste l’est', () => {
    const adresse = new URL(adresseDesPrevisions(EXEMPLEVILLE, false));
    assert.equal(adresse.searchParams.get('daily'), Object.values(NOMS).filter((n) => n !== NOMS.ventKmH).join(','));
  });
});

describe('lire la réponse d’Open-Meteo', () => {
  it('un jour par date ; mm et km/h à 0,1 près, degrés à 0,1 près, direction et code entiers', () => {
    assert.deepEqual(lireLesPrevisions(reponse(TROIS_JOURS, COLONNES)), [
      jour('2026-12-01', { et0Mm: 0.6, pluieMm: 0, tMinC: -2.4, tMaxC: 8.6, ventKmH: 11.6, rafalesKmH: 30.2, directionDeg: 271, code: 0 }),
      jour('2026-12-02', { et0Mm: 2.3, pluieMm: 12, tMinC: 3.1, tMaxC: 11, ventKmH: 8, rafalesKmH: 22, directionDeg: 4, code: 61 }),
      jour('2026-12-03', { et0Mm: null, pluieMm: 0.1, tMinC: 0.4, tMaxC: 10, ventKmH: 25, rafalesKmH: 61.9, directionDeg: 182, code: 3 }),
    ]);
  });

  it('un chiffre absent, invraisemblable ou d’une autre unité reste inconnu, jamais inventé', () => {
    const lus = lireLesPrevisions(
      reponse(
        TROIS_JOURS,
        {
          ...COLONNES,
          [NOMS.et0Mm]: [-0.1, 31, '2'],
          [NOMS.tMinC]: [-91, 61, Number.NaN],
          [NOMS.rafalesKmH]: [501, true, {}],
          [NOMS.code]: [100, -1, 3],
          [NOMS.directionDeg]: [361, -5, null],
        },
        { daily_units: { ...UNITES, precipitation_sum: 'inch' } },
      ),
    );
    assert.ok(lus);
    for (const j of lus) {
      assert.equal(j.et0Mm, null, j.jour);
      assert.equal(j.pluieMm, null, `${j.jour} : pluie dans une autre unité`);
      assert.equal(j.tMinC, null, j.jour);
      assert.equal(j.rafalesKmH, null, j.jour);
      assert.equal(j.directionDeg, null, j.jour);
    }
    assert.deepEqual(
      lus.map((j) => j.code),
      [null, null, 3],
    );
  });

  it('un chiffre que la réponse ne donne pas (le vent moyen refusé) est inconnu, les autres sont lus', () => {
    const sansVent = Object.fromEntries(Object.entries(COLONNES).filter(([nom]) => nom !== NOMS.ventKmH));
    const lus = lireLesPrevisions(reponse(TROIS_JOURS, sansVent));
    assert.deepEqual(
      lus?.map((j) => [j.ventKmH, j.rafalesKmH]),
      [
        [null, 30.2],
        [null, 22],
        [null, 61.9],
      ],
    );
  });

  it('une réponse qui n’est pas celle demandée est refusée en entier', () => {
    const refusees: [string, unknown][] = [
      ['rien', null],
      ['un texte', 'erreur'],
      ['sans « daily »', { ...reponse(TROIS_JOURS, COLONNES), daily: undefined }],
      ['un autre fuseau', reponse(TROIS_JOURS, COLONNES, { timezone: 'GMT' })],
      ['aucun jour', reponse([], {})],
      ['une date qui n’existe pas', reponse(['2026-02-30'], {})],
      ['des jours dans le désordre', reponse(['2026-12-02', '2026-12-01'], {})],
      ['un jour en double', reponse(['2026-12-01', '2026-12-01'], {})],
      ['une colonne trop courte', reponse(TROIS_JOURS, { [NOMS.pluieMm]: [1, 2] })],
      ['une colonne qui n’en est pas une', reponse(TROIS_JOURS, { [NOMS.pluieMm]: 3 })],
      ['l’erreur d’Open-Meteo', { error: true, reason: 'Cannot initialize ForecastVariableDaily from invalid String value' }],
    ];
    for (const [cas, x] of refusees) assert.equal(lireLesPrevisions(x), null, cas);
  });
});

describe('les jours affichés', () => {
  const lecture = (luLe: string): LectureMeteo => ({
    luLe: Date.parse(luLe),
    latitude: 46.5,
    longitude: 2.5,
    jours: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map((j) => jour(j, { et0Mm: 1, pluieMm: 0 })),
  });

  it('lue aujourd’hui : les jours passés sont ceux du modèle, aujourd’hui et la suite sont des prévisions', () => {
    const ce = lecture('2026-12-02T07:00:00+01:00');
    for (const j of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']) assert.equal(chiffresDuJour(ce, j, '2026-12-02')?.jour, j);
  });

  it('lue hier : hier n’était pas fini à la lecture, il reste « — » ; avant-hier compte', () => {
    const hier = lecture('2026-12-01T23:50:00+01:00');
    assert.equal(chiffresDuJour(hier, '2026-12-01', '2026-12-02'), null);
    assert.equal(chiffresDuJour(hier, '2026-11-30', '2026-12-02')?.jour, '2026-11-30');
    assert.equal(chiffresDuJour(hier, '2026-12-02', '2026-12-02')?.jour, '2026-12-02', 'la prévision d’hier pour aujourd’hui reste montrée');
  });

  it('un jour hors de la lecture, ou aucune lecture : inconnu', () => {
    assert.equal(chiffresDuJour(lecture('2026-12-02T07:00:00+01:00'), '2026-12-04', '2026-12-02'), null);
    assert.equal(chiffresDuJour(null, '2026-12-02', '2026-12-02'), null);
  });

  it('la lecture gardée dans l’appareil est relue à l’identique, ou écartée si elle est illisible', () => {
    const gardee = lecture('2026-12-02T07:00:00+01:00');
    assert.deepEqual(lireLaLectureGardee(structuredClone(gardee)), gardee);
    assert.equal(lireLaLectureGardee(undefined), null);
    assert.equal(lireLaLectureGardee({ ...gardee, luLe: 'hier' }), null);
    assert.equal(lireLaLectureGardee({ ...gardee, jours: [{ ...jour('2026-12-02'), pluieMm: 2.25 }] }), null, 'pas arrondie comme à la lecture');
    assert.equal(lireLaLectureGardee({ ...gardee, jours: [jour('2026-13-01')] }), null);
  });
});

describe('le déficit climatique (§ 4.1, D-007)', () => {
  it('par jour : ET0 − pluie, jamais sous 0, inconnu si l’un des deux l’est', () => {
    assert.equal(deficitDuJour(3.2, 1), 2.2);
    assert.equal(deficitDuJour(0.3, 0.1), 0.2);
    assert.equal(deficitDuJour(1, 5), 0);
    assert.equal(deficitDuJour(null, 0), null);
    assert.equal(deficitDuJour(2, null), null);
  });

  it('les cumuls de la maquette : 35,4 − 13,0 = 22,4 et 28,3 sous tunnel ; 34,6 − 6,6 = 28,0 et 27,7', () => {
    const semaine = (et0: number[], pluie: number[]) => et0.map((e, i) => ({ et0Mm: e, pluieMm: pluie[i] ?? null }));
    assert.equal(COEFFICIENT_SOUS_TUNNEL, 0.8);
    assert.deepEqual(cumulDuDeficit(semaine([5.1, 5.4, 4.8, 5.0, 5.3, 4.9, 4.9], [0, 0, 6.2, 4.3, 0, 2.5, 0])), {
      et0Mm: 35.4,
      pluieMm: 13,
      pleinChampMm: 22.4,
      sousTunnelMm: 28.3,
    });
    assert.deepEqual(cumulDuDeficit(semaine([4.6, 5.2, 5.0, 4.9, 5.1, 4.8, 5.0], [0, 3.1, 0, 0, 2.4, 1.1, 0])), {
      et0Mm: 34.6,
      pluieMm: 6.6,
      pleinChampMm: 28,
      sousTunnelMm: 27.7,
    });
  });

  it('total ET0 − total pluie : une grosse pluie compense les jours secs, le cumul peut être plus petit que la somme de la colonne', () => {
    const jours = [
      { et0Mm: 5, pluieMm: 0 },
      { et0Mm: 5, pluieMm: 0 },
      { et0Mm: 5, pluieMm: 12 },
    ];
    const cumul = cumulDuDeficit(jours);
    assert.equal(cumul.pleinChampMm, 3);
    const sommeDeLaColonne = jours.reduce((s, j) => s + (deficitDuJour(j.et0Mm, j.pluieMm) ?? 0), 0);
    assert.equal(sommeDeLaColonne, 10);
    assert.equal(cumulDuDeficit([{ et0Mm: 2, pluieMm: 10 }]).pleinChampMm, 0, 'jamais sous 0');
  });

  it('sous tunnel, la pluie n’entre pas ; un jour inconnu rend le total inconnu (« — »)', () => {
    assert.deepEqual(cumulDuDeficit([{ et0Mm: 4, pluieMm: 30 }]), { et0Mm: 4, pluieMm: 30, pleinChampMm: 0, sousTunnelMm: 3.2 });
    assert.deepEqual(
      cumulDuDeficit([
        { et0Mm: 4, pluieMm: 0 },
        { et0Mm: null, pluieMm: 1 },
      ]),
      { et0Mm: null, pluieMm: 1, pleinChampMm: null, sousTunnelMm: null },
    );
    assert.deepEqual(
      cumulDuDeficit([
        { et0Mm: 4, pluieMm: 0 },
        { et0Mm: 1, pluieMm: null },
      ]),
      { et0Mm: 5, pluieMm: null, pleinChampMm: null, sousTunnelMm: 4 },
    );
    assert.deepEqual(cumulDuDeficit([]), { et0Mm: null, pluieMm: null, pleinChampMm: null, sousTunnelMm: null });
  });
});

describe('ce que la page écrit', () => {
  it('mm toujours à une décimale, degrés entiers avec le vrai signe moins, km/h entiers, « — » pour l’inconnu', () => {
    assert.equal(ecrireMm(2.2), '2,2');
    assert.equal(ecrireMm(0), '0,0');
    assert.equal(ecrireMm(12), '12,0');
    assert.equal(ecrireMm(null), '—');
    assert.equal(ecrireDegres(14.5), '15');
    assert.equal(ecrireDegres(-3.6), '−4');
    assert.equal(ecrireDegres(-0.4), '0', 'jamais « −0 »');
    assert.equal(ecrireDegres(null), '—');
    assert.equal(ecrireKmH(11.6), '12 km/h');
    assert.equal(ecrireKmH(null), '—');
  });

  it('gel : la minimale affichée à 0° ou en dessous', () => {
    assert.ok(estGel(-3));
    assert.ok(estGel(0.4));
    assert.ok(!estGel(0.5));
    assert.ok(!estGel(null));
  });

  it('d’où vient le vent, en huit directions', () => {
    const cas: [number | null, string | null][] = [
      [0, 'du nord'],
      [22, 'du nord'],
      [23, 'de nord-est'],
      [90, 'd’est'],
      [135, 'de sud-est'],
      [180, 'du sud'],
      [225, 'de sud-ouest'],
      [270, 'd’ouest'],
      [315, 'de nord-ouest'],
      [338, 'du nord'],
      [360, 'du nord'],
      [null, null],
    ];
    for (const [degres, direction] of cas) assert.equal(directionDuVent(degres), direction, String(degres));
  });

  it('le temps du jour, en mots et en image', () => {
    assert.deepEqual(cielDu(0), { texte: 'Ensoleillé', sorte: 'soleil' });
    assert.deepEqual(cielDu(3), { texte: 'Couvert', sorte: 'nuages' });
    assert.deepEqual(cielDu(63), { texte: 'Pluie', sorte: 'pluie' });
    assert.deepEqual(cielDu(81), { texte: 'Averses', sorte: 'pluie' });
    assert.deepEqual(cielDu(75), { texte: 'Neige', sorte: 'neige' });
    assert.deepEqual(cielDu(99), { texte: 'Orage avec grêle', sorte: 'orage' });
    assert.equal(cielDu(4), null);
    assert.equal(cielDu(null), null);
  });

  it('les jours et l’heure de la dernière lecture, à l’heure de la ferme', () => {
    assert.equal(ecrireJourCourt('2026-12-02'), 'mer 2');
    assert.equal(ecrireJourCourt('2026-12-01'), 'mar 1er');
    assert.equal(ecrireJourEtDate('2026-12-01'), 'mardi 1er décembre');
    const maintenant = new Date('2026-12-02T14:05:00+01:00');
    assert.equal(ecrireQuandProche(new Date('2026-12-02T13:58:00+01:00'), maintenant), 'aujourd’hui à 13 h 58');
    assert.equal(ecrireQuandProche(new Date('2026-12-02T00:30:00+01:00'), maintenant), 'aujourd’hui à 0 h 30');
    assert.equal(ecrireQuandProche(new Date('2026-12-01T07:05:00+01:00'), maintenant), 'hier à 7 h 05');
    assert.equal(ecrireQuandProche(new Date('2026-11-30T07:05:00+01:00'), maintenant), 'le lundi 30 novembre à 7 h 05');
    // Le lendemain du passage à l'heure d'été, « hier » reste la veille du calendrier.
    assert.equal(ecrireQuandProche(new Date('2027-03-28T10:00:00+02:00'), new Date('2027-03-29T00:30:00+02:00')), 'hier à 10 h 00');
  });
});

describe('la commune de la météo (§ 4.1, réglages)', () => {
  it('la recherche : une commune française, par son nom, en français', () => {
    const adresse = new URL(adresseDesCommunes('  Exempleville '));
    assert.equal(`${adresse.origin}${adresse.pathname}`, ADRESSE_DES_COMMUNES);
    assert.deepEqual(Object.fromEntries(adresse.searchParams), { name: 'Exempleville', count: '10', language: 'fr', format: 'json', countryCode: 'FR' });
  });

  it('les communes trouvées : des lieux habités, avec le code postal quand il est unique, le département et la région', () => {
    const trouvees = lireLesCommunes({
      results: [
        {
          id: 1,
          name: 'Exempleville',
          latitude: 46.5,
          longitude: 2.5,
          feature_code: 'PPLA',
          country_code: 'FR',
          admin1: 'Région d’Exemple',
          admin2: 'Exemple-Atlantique',
          postcodes: ['99000', '99100', '99200'],
        },
        { id: 2, name: 'Exempleville-sur-Mer', latitude: 45.25, longitude: -1.75, feature_code: 'PPL', admin1: 'Autre Région', admin2: 'Exemple-Maritime', postcodes: ['99350'] },
        { id: 3, name: 'Aéroport d’Exempleville', latitude: 46.4, longitude: 2.4, feature_code: 'AIRP', admin1: 'Région d’Exemple' },
        { id: 4, name: 'Lieu-sans-code', latitude: 44, longitude: 1 },
        { id: 5, name: '', latitude: 44, longitude: 1, feature_code: 'PPL' },
        { id: 6, name: 'Sans-position', feature_code: 'PPL' },
      ],
      generationtime_ms: 0.4,
    });
    assert.deepEqual(trouvees, [
      { nom: 'Exempleville', precision: 'Exemple-Atlantique, Région d’Exemple', latitude: 46.5, longitude: 2.5 },
      { nom: 'Exempleville-sur-Mer', precision: '99350, Exemple-Maritime, Autre Région', latitude: 45.25, longitude: -1.75 },
      { nom: 'Lieu-sans-code', precision: '', latitude: 44, longitude: 1 },
    ]);
  });

  it('rien de trouvé : une liste vide ; une réponse illisible : refusée', () => {
    assert.deepEqual(lireLesCommunes({ generationtime_ms: 0.2 }), []);
    assert.equal(lireLesCommunes({ results: 'non' }), null);
    assert.equal(lireLesCommunes(null), null);
  });

  it('une commune gardée est vérifiée, par l’appli comme par le serveur', () => {
    assert.ok(estLieuValide(EXEMPLEVILLE));
    const refusees: unknown[] = [
      null,
      'Exempleville',
      { ...EXEMPLEVILLE, autre: 1 },
      { nom: 'Exempleville', latitude: 46.5, longitude: 2.5 },
      { ...EXEMPLEVILLE, nom: '   ' },
      { ...EXEMPLEVILLE, nom: 'x'.repeat(101) },
      { ...EXEMPLEVILLE, precision: 'x'.repeat(201) },
      { ...EXEMPLEVILLE, latitude: 90.5 },
      { ...EXEMPLEVILLE, longitude: -181 },
      { ...EXEMPLEVILLE, latitude: Number.NaN },
      { ...EXEMPLEVILLE, longitude: '2.5' },
    ];
    for (const x of refusees) assert.ok(!estLieuValide(x), JSON.stringify(x));
  });

  it('un réglage comme les autres : aucune commune au départ, rien n’est inventé', () => {
    assert.equal(REGLAGES.get(CLE_COMMUNE)?.libelle, 'commune de la météo');
    assert.equal(
      valeurDuReglage(CLE_COMMUNE, () => undefined),
      null,
    );
    assert.deepEqual(
      valeurDuReglage(CLE_COMMUNE, () => EXEMPLEVILLE),
      EXEMPLEVILLE,
    );
    assert.ok(estReglageValide(CLE_COMMUNE, EXEMPLEVILLE));
    assert.ok(estReglageValide(CLE_COMMUNE, null));
    assert.ok(!estReglageValide(CLE_COMMUNE, 46.5));
    assert.ok(!estReglageValide(CLE_COMMUNE, { ...EXEMPLEVILLE, latitude: 100 }));
    const ligne = {
      collection: 'reglages',
      id: CLE_COMMUNE,
      valeur: EXEMPLEVILLE,
      efface: false,
      modifieLe: Date.UTC(2026, 11, 2),
      appareil: '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10',
      appareilNom: 'téléphone',
    };
    assert.deepEqual(lireLigne(ligne, Date.UTC(2026, 11, 2)), ligne, 'le serveur l’accepte aussi');
  });

  it('une même position : la lecture faite pour l’une vaut pour l’autre', () => {
    assert.ok(memePosition(EXEMPLEVILLE, { latitude: 46.5, longitude: 2.5 }));
    assert.ok(!memePosition(EXEMPLEVILLE, { latitude: 46.5, longitude: 2.6 }));
    assert.ok(!memePosition(EXEMPLEVILLE, null));
    assert.ok(memePosition(null, null));
  });
});

describe('sécurité (§ 7 quater)', () => {
  it('la page ne peut demander des données qu’au site lui-même et aux deux adresses d’Open-Meteo, nommément', () => {
    const entetes = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
    const politique = /Content-Security-Policy: (.+)/.exec(entetes)?.[1] ?? '';
    const directives = new Map(politique.split(';').map((d) => d.trim().split(/\s+/)).map(([nom = '', ...valeurs]) => [nom, valeurs]));
    assert.deepEqual(directives.get('default-src'), ["'self'"]);
    assert.deepEqual(directives.get('connect-src'), ["'self'", new URL(ADRESSE_DES_PREVISIONS).origin, new URL(ADRESSE_DES_COMMUNES).origin]);
  });
});
