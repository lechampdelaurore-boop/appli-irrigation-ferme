/**
 * Le lien de l'appli vers la passerelle Android (cahier des charges, § 4.2,
 * étage D ; D-023) : le format du contrat de passerelle-android/README.md
 * (« Le lien », version 1), que Lien.kt lit et que LienTest.kt essaie. L'appli
 * n'écrit jamais un lien que la passerelle refuserait.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adresseDeSecours, enIntent, lienArreter, lienMinuteur, lireLeSecours } from '../src/metier/passerelle.ts';

const MAINTENANT = Date.UTC(2026, 11, 2, 13, 2);
const MINUTE = 60_000;
const ID_1 = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const ID_2 = '0b9e4d2c-1a3f-4e5d-8c7b-6a5f4e3d2c1b';

describe('le lien « minuteur »', () => {
  it('suit l’exemple du contrat : v=1, puis id, fin et nom de chaque minuteur, dans l’ordre, puis la sonnerie', () => {
    const fin = MAINTENANT + 100 * MINUTE;
    assert.equal(
      lienMinuteur([{ id: 'b1n-0712', fin, nom: 'B1 nord' }], 'horloge', MAINTENANT),
      `irrigation-ferme://minuteur?v=1&id=b1n-0712&fin=${fin}&nom=B1%20nord&sonnerie=horloge`,
    );
    assert.equal(
      lienMinuteur(
        [
          { id: ID_1, fin: MAINTENANT + MINUTE, nom: 'T3' },
          { id: ID_2, fin: MAINTENANT + 2 * MINUTE, nom: 'T4' },
        ],
        'passerelle',
        MAINTENANT,
      ),
      `irrigation-ferme://minuteur?v=1&id=${ID_1}&fin=${MAINTENANT + MINUTE}&nom=T3&id=${ID_2}&fin=${MAINTENANT + 2 * MINUTE}&nom=T4&sonnerie=passerelle`,
    );
  });

  it('encode le nom comme la passerelle le décode (espaces en %20, apostrophe typographique en UTF-8)', () => {
    const lien = lienMinuteur([{ id: 'essai', fin: MAINTENANT + MINUTE, nom: 'Essai de l’appli' }], 'horloge', MAINTENANT);
    assert.match(lien ?? '', /&nom=Essai%20de%20l%E2%80%99appli&/);
    const nom = new URL((lien ?? '').replace('irrigation-ferme://', 'http://x/')).searchParams.get('nom');
    assert.equal(nom, 'Essai de l’appli');
  });

  it('ôte les caractères de contrôle et les espaces du bord, comme la passerelle', () => {
    const lien = lienMinuteur([{ id: 'a', fin: MAINTENANT + MINUTE, nom: ' B1\u0007 nord\u0085 ' }], 'horloge', MAINTENANT);
    assert.match(lien ?? '', /&nom=B1%20nord&/);
  });

  it('refuse ce que la passerelle refuserait : fin passée ou à plus de 24 heures, nom de plus de 60 caractères', () => {
    const un = (fin: number, nom = 'B1 nord') => lienMinuteur([{ id: 'a', fin, nom }], 'horloge', MAINTENANT);
    assert.equal(un(MAINTENANT), null, 'fin passée');
    assert.equal(un(MAINTENANT - MINUTE), null);
    assert.notEqual(un(MAINTENANT + 24 * 60 * MINUTE), null, '24 heures tout juste');
    assert.equal(un(MAINTENANT + 24 * 60 * MINUTE + 1), null);
    assert.equal(un(MAINTENANT + 0.5), null, 'une fin en millisecondes entières');
    assert.notEqual(un(MAINTENANT + MINUTE, 'x'.repeat(60)), null);
    assert.equal(un(MAINTENANT + MINUTE, 'x'.repeat(61)), null);
  });

  it('refuse un identifiant mal formé, en double, ou plus de 50 minuteurs', () => {
    const fin = MAINTENANT + MINUTE;
    assert.equal(lienMinuteur([], 'horloge', MAINTENANT), null);
    for (const id of ['', 'a b', 'é', 'a/b', 'x'.repeat(65)]) assert.equal(lienMinuteur([{ id, fin, nom: 'T1' }], 'horloge', MAINTENANT), null, id);
    assert.notEqual(lienMinuteur([{ id: 'A-z_09'.padEnd(64, 'x'), fin, nom: 'T1' }], 'horloge', MAINTENANT), null);
    assert.equal(
      lienMinuteur(
        [
          { id: 'a', fin, nom: 'T1' },
          { id: 'a', fin, nom: 'T2' },
        ],
        'horloge',
        MAINTENANT,
      ),
      null,
    );
    const cinquante = Array.from({ length: 50 }, (_, i) => ({ id: `m${i}`, fin, nom: `Z${i}` }));
    assert.notEqual(lienMinuteur(cinquante, 'horloge', MAINTENANT), null);
    assert.equal(lienMinuteur([...cinquante, { id: 'm50', fin, nom: 'Z50' }], 'horloge', MAINTENANT), null);
  });
});

describe('le lien « arreter »', () => {
  it('donne les identifiants à arrêter, sans fin ni nom', () => {
    assert.equal(lienArreter(['t3', 't4']), 'irrigation-ferme://arreter?v=1&id=t3&id=t4');
    assert.equal(lienArreter([ID_1]), `irrigation-ferme://arreter?v=1&id=${ID_1}`);
  });

  it('refuse des identifiants que la passerelle refuserait', () => {
    assert.equal(lienArreter([]), null);
    assert.equal(lienArreter(['a', 'a']), null);
    assert.equal(lienArreter(['a b']), null);
  });
});

describe('le lien « intent » de Chrome et la page de secours', () => {
  const page = new URL('https://arrosage.example/irriguer?x=1#haut');

  it('vise la passerelle et donne la page de secours, encodée', () => {
    const secours = adresseDeSecours(page, [ID_1]);
    assert.equal(secours, `https://arrosage.example/irriguer?passerelle=absente&id=${ID_1}`);
    assert.equal(
      enIntent(`irrigation-ferme://minuteur?v=1&id=${ID_1}&fin=1&nom=B1%20nord&sonnerie=horloge`, secours),
      `intent://minuteur?v=1&id=${ID_1}&fin=1&nom=B1%20nord&sonnerie=horloge#Intent;scheme=irrigation-ferme;package=io.github.lechampdelaurore_boop.passerelle;` +
        `S.browser_fallback_url=https%3A%2F%2Farrosage.example%2Firriguer%3Fpasserelle%3Dabsente%26id%3D${ID_1};end`,
    );
    assert.throws(() => enIntent('https://ailleurs.example/', secours));
  });

  it('la page de secours dit quels minuteurs la passerelle n’a pas reçus', () => {
    assert.deepEqual(lireLeSecours(new URL(adresseDeSecours(page, [ID_1, ID_2]))), { ids: [ID_1, ID_2] });
    assert.deepEqual(lireLeSecours(new URL(adresseDeSecours(page))), { ids: [] }, 'après un arrêt ou un essai');
    assert.equal(lireLeSecours(page), null, 'une adresse ordinaire');
    assert.deepEqual(lireLeSecours(new URL('https://arrosage.example/?passerelle=absente&id=a%20b&id=ok')), { ids: ['ok'] }, 'un identifiant mal formé est écarté');
  });
});
