/**
 * Open-Meteo simulé pour les parcours de la météo : aucune demande ne part
 * pour de vrai (e2e/outils.ts les coupe toutes par défaut). Les chiffres sont
 * inventés, la commune est fictive : la vraie est une donnée de la ferme,
 * jamais écrite dans le dépôt.
 */
import type { Page, Route } from '@playwright/test';
import { expect } from './outils.ts';

/** L'heure de tous ces parcours : mardi 1er décembre 2026, 14 h 05 à la ferme. */
export const MAINTENANT = new Date('2026-12-01T14:05:00+01:00');

export const EXEMPLEVILLE = { nom: 'Exempleville', precision: 'Exemple-Atlantique, Région d’Exemple', latitude: 46.5, longitude: 2.5 };

/** Les communes trouvées pour « Exemple » : deux lieux habités et un aéroport, qui n'est pas proposé. */
const COMMUNES = {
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
      postcodes: ['99000', '99100'],
    },
    { id: 2, name: 'Exempleville-sur-Mer', latitude: 45.25, longitude: -1.75, feature_code: 'PPL', country_code: 'FR', admin1: 'Autre Région', admin2: 'Exemple-Maritime', postcodes: ['99350'] },
    { id: 3, name: 'Aéroport d’Exempleville', latitude: 46.4, longitude: 2.4, feature_code: 'AIRP', country_code: 'FR', admin1: 'Région d’Exemple' },
  ],
  generationtime_ms: 0.4,
};

/**
 * Les 15 jours lus le 1er décembre : du 24 novembre (7 jours passés) au
 * 8 décembre (7 jours à venir). Les cumuls sont ceux de la maquette :
 * 34,6 mm d'ET0 et 6,6 mm de pluie les 7 derniers jours, 35,4 et 13,0 les 7
 * prochains.
 */
const PREVISIONS = {
  latitude: 46.52,
  longitude: 2.48,
  generationtime_ms: 0.3,
  utc_offset_seconds: 3600,
  timezone: 'Europe/Paris',
  timezone_abbreviation: 'GMT+1',
  elevation: 150,
  daily_units: {
    time: 'iso8601',
    et0_fao_evapotranspiration: 'mm',
    precipitation_sum: 'mm',
    temperature_2m_min: '°C',
    temperature_2m_max: '°C',
    wind_speed_10m_mean: 'km/h',
    wind_gusts_10m_max: 'km/h',
    wind_direction_10m_dominant: '°',
    weather_code: 'wmo code',
  },
  daily: {
    time: Array.from({ length: 15 }, (_, i) => new Date(Date.UTC(2026, 10, 24 + i)).toISOString().slice(0, 10)),
    et0_fao_evapotranspiration: [4.6, 5.2, 5.0, 4.9, 5.1, 4.8, 5.0, 3.2, 5.1, 5.4, 4.8, 5.0, 5.3, 4.9, 4.9],
    precipitation_sum: [0, 3.1, 0, 0, 2.4, 1.1, 0, 1.0, 0, 0, 6.2, 4.3, 0, 2.5, 0],
    temperature_2m_min: [3.2, 2.1, 0.4, -2.6, 1, 4.4, 5, -1.4, -0.6, 2, 6.1, 5.5, 3, 1.2, 0.8],
    temperature_2m_max: [10.1, 9.5, 8, 7.2, 9, 11.4, 12, 8.6, 7.9, 9.3, 11, 10.6, 9.8, 8.4, 8.1],
    wind_speed_10m_mean: [8, 12.4, 6, 5.5, 14, 18, 10, 11.6, 9.4, 7, 21.3, 19, 12, 8.8, 6.2],
    wind_gusts_10m_max: [20, 31, 15, 14, 35, 44, 26, 30.2, 24.1, 19, 52.6, 48, 30, 22, 16],
    wind_direction_10m_dominant: [200, 225, 45, 10, 250, 260, 240, 271, 0, 90, 225, 230, 300, 315, 180],
    weather_code: [3, 61, 0, 0, 80, 63, 2, 0, 1, 2, 65, 81, 3, 61, 45],
  },
};

function json(route: Route, corps: unknown): Promise<void> {
  return route.fulfill({ json: corps, headers: { 'Access-Control-Allow-Origin': '*' } });
}

/** Open-Meteo répond : les demandes reçues sont notées, dans l'ordre. */
export async function simulerOpenMeteo(page: Page): Promise<{ previsions: URL[]; communes: URL[] }> {
  const demandes = { previsions: [] as URL[], communes: [] as URL[] };
  await page.route('https://api.open-meteo.com/**', (route) => {
    demandes.previsions.push(new URL(route.request().url()));
    return json(route, PREVISIONS);
  });
  await page.route('https://geocoding-api.open-meteo.com/**', (route) => {
    demandes.communes.push(new URL(route.request().url()));
    return json(route, COMMUNES);
  });
  return demandes;
}

/** Plus de réseau vers Open-Meteo. */
export async function couperOpenMeteo(page: Page): Promise<void> {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.route(/^https:\/\/([a-z-]+\.)?open-meteo\.com\//, (route) => route.abort('internetdisconnected'));
}

/** Choisit Exempleville dans les réglages, comme au doigt, puis revient à la page Météo. */
export async function choisirExempleville(page: Page): Promise<void> {
  await page.goto('/reglages');
  await page.getByRole('searchbox', { name: 'Votre commune : son nom' }).fill('Exemple');
  await page.getByRole('button', { name: 'Chercher', exact: true }).click();
  await page.getByRole('button', { name: 'Exempleville Exemple-Atlantique, Région d’Exemple' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Commune enregistrée' })).toBeVisible();
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Météo' })).toBeVisible();
}
