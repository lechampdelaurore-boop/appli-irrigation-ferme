/**
 * La connexion par code (cahier des charges, § 7 quater) : « Fermer la
 * session » ferme la session de Cloudflare Access, puis montre la page de
 * connexion, qui ramène à l'appli. Ces adresses passent toujours par le
 * réseau, jamais par la réserve de l'appareil (D-015).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ADRESSE_DE_CONNEXION, adresseDeFermeture } from '../src/donnees/connexion.ts';
import { traitement } from '../src/hors-reseau/regles.ts';
import { ADRESSE, serveurDeTest } from './ferme-de-test.ts';

const NAVIGATION = { method: 'GET', mode: 'navigate', cache: 'default' } as const;

describe('fermer la session, puis revenir', () => {
  it('Cloudflare ferme la session, puis renvoie vers la page de connexion de l’appli', () => {
    const adresse = new URL(adresseDeFermeture(ADRESSE), ADRESSE);
    assert.equal(adresse.origin, new URL(ADRESSE).origin, 'sur le domaine de l’appli : le témoin de connexion de l’appli est effacé aussitôt');
    assert.equal(adresse.pathname, '/cdn-cgi/access/logout');
    assert.equal(adresse.searchParams.get('returnTo'), new URL(ADRESSE_DE_CONNEXION, ADRESSE).href);
    assert.match(adresseDeFermeture(ADRESSE), /\?returnTo=https%3A%2F%2F[^?&]+%2Fapi%2Fconnexion$/, 'adresse de retour encodée, comme le demande Cloudflare');
  });

  it('les deux adresses passent toujours par le réseau', () => {
    const origine = new URL(ADRESSE).origin;
    for (const chemin of [adresseDeFermeture(ADRESSE), ADRESSE_DE_CONNEXION]) {
      assert.equal(traitement({ url: new URL(chemin, ADRESSE).href, ...NAVIGATION }, origine), 'reseau', chemin);
    }
  });

  it('après la page de connexion, le serveur ramène à l’appli', async () => {
    const { serveur, env } = serveurDeTest();
    const reponse = await serveur.repondre(new Request(new URL(ADRESSE_DE_CONNEXION, ADRESSE)), env, { access: { aud: 'essai' } });
    assert.equal(reponse.status, 302);
    assert.equal(reponse.headers.get('Location'), '/');
  });
});
