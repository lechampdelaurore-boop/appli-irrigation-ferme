/** Les écrans de l'appli et leurs adresses (cahier des charges, § 6). */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { ADRESSES, ecranDeLAdresse, ONGLETS } from '../src/navigation.ts';

it('trois onglets, Météo d’abord (l’accueil), puis Semaine et Compteurs', () => {
  assert.deepEqual(
    ONGLETS.map((o) => o.titre),
    ['Météo', 'Semaine', 'Compteurs'],
  );
  assert.equal(ADRESSES.meteo, '/');
});

it('chaque adresse ouvre son écran, avec ou sans barre finale', () => {
  assert.equal(ecranDeLAdresse('/'), 'meteo');
  assert.equal(ecranDeLAdresse('/semaine'), 'semaine');
  assert.equal(ecranDeLAdresse('/semaine/'), 'semaine');
  assert.equal(ecranDeLAdresse('/compteurs'), 'compteurs');
  assert.equal(ecranDeLAdresse('/reglages'), 'reglages');
  assert.equal(ecranDeLAdresse('/bilan'), 'bilan');
});

it('une adresse inconnue ouvre l’accueil', () => {
  assert.equal(ecranDeLAdresse('/inconnue'), 'meteo');
  assert.equal(ecranDeLAdresse(''), 'meteo');
  assert.equal(ecranDeLAdresse('/semaine/12'), 'meteo');
});
