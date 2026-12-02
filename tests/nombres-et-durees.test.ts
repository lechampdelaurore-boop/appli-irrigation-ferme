/**
 * Saisie et écriture des chiffres à la française, durées d'arrosage
 * (cahier des charges, § 4.2 point 2) et dates à l'heure de la ferme.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { capitale, ecrireHeure, ecrireJour, ecrireQuand, jourEnChiffres } from '../src/metier/dates.ts';
import { dureeEnMinutes, ecrireDuree } from '../src/metier/duree.ts';
import { ecrireNombre, INCONNU, lireNombre, pluriel } from '../src/metier/nombres.ts';

describe('lire une saisie', () => {
  it('virgule ou point, espaces ignorés', () => {
    assert.deepEqual(lireNombre('6,5'), { ok: true, valeur: 6.5 });
    assert.deepEqual(lireNombre('6.5'), { ok: true, valeur: 6.5 });
    assert.deepEqual(lireNombre(' 12 '), { ok: true, valeur: 12 });
    assert.deepEqual(lireNombre('1 234,567'), { ok: true, valeur: 1234.567 });
    assert.deepEqual(lireNombre('1\u202f234,5'), { ok: true, valeur: 1234.5 });
    assert.deepEqual(lireNombre('103,125'), { ok: true, valeur: 103.125 });
  });

  it('un champ vide veut dire « inconnu », pas zéro', () => {
    assert.deepEqual(lireNombre(''), { ok: true, valeur: null });
    assert.deepEqual(lireNombre('   '), { ok: true, valeur: null });
  });

  it('refuse ce qui n’est pas un nombre', () => {
    for (const saisie of ['abc', '6,5,1', '6,', ',5', '1e3', '6 mm', '--2', '0x10']) {
      assert.deepEqual(lireNombre(saisie), { ok: false }, saisie);
    }
  });
});

describe('écrire un nombre', () => {
  it('à la française, sans zéro inutile', () => {
    assert.equal(ecrireNombre(6), '6');
    assert.equal(ecrireNombre(6.5), '6,5');
    assert.equal(ecrireNombre(103.125), '103,125');
    assert.equal(ecrireNombre(56.25), '56,25');
    assert.equal(ecrireNombre(2846.25), '2\u202f846,25');
    assert.equal(ecrireNombre(1.23456), '1,235');
    assert.equal(ecrireNombre(1.26, 1), '1,3');
  });

  it('« — » pour une valeur inconnue', () => {
    assert.equal(INCONNU, '—');
    assert.equal(ecrireNombre(null), '—');
    assert.equal(ecrireNombre(undefined), '—');
    assert.equal(ecrireNombre(Number.NaN), '—');
  });

  it('se relit tel quel', () => {
    for (const n of [6, 6.5, 103.125, 2846.25, 100000]) assert.deepEqual(lireNombre(ecrireNombre(n)), { ok: true, valeur: n });
  });

  it('le mot s’accorde au nombre', () => {
    assert.equal(pluriel(0, 'saisie', 'saisies'), '0 saisie');
    assert.equal(pluriel(1, 'saisie', 'saisies'), '1 saisie');
    assert.equal(pluriel(2, 'saisie', 'saisies'), '2 saisies');
  });
});

describe('durée d’un arrosage = mm ÷ mm/h (§ 4.2 point 2)', () => {
  it('en minutes entières arrondies au plus près', () => {
    assert.equal(dureeEnMinutes(10, 6), 100);
    assert.equal(dureeEnMinutes(6, 9), 40);
    assert.equal(dureeEnMinutes(10, 4), 150);
    assert.equal(dureeEnMinutes(1, 7), 9); // 8,57 min
    assert.equal(dureeEnMinutes(1, 8), 8); // 7,5 min : au plus près, vers le haut
    assert.equal(dureeEnMinutes(2.5, 7), 21); // 21,43 min
  });

  it('une minute au moins', () => {
    assert.equal(dureeEnMinutes(0.1, 12), 1);
    assert.equal(dureeEnMinutes(0.01, 200), 1);
  });

  it('inconnue sans mm/h, ou sans mm à apporter', () => {
    assert.equal(dureeEnMinutes(10, null), null);
    assert.equal(dureeEnMinutes(null, 6), null);
    assert.equal(dureeEnMinutes(0, 6), null);
    assert.equal(dureeEnMinutes(10, 0), null);
  });

  it('s’écrit comme dans la maquette', () => {
    assert.equal(ecrireDuree(100), '1 h 40');
    assert.equal(ecrireDuree(40), '40 min');
    assert.equal(ecrireDuree(60), '1 h 00');
    assert.equal(ecrireDuree(125), '2 h 05');
    assert.equal(ecrireDuree(1), '1 min');
    assert.equal(ecrireDuree(null), '—');
  });
});

describe('dates à l’heure de la ferme (Europe/Paris)', () => {
  it('jour et heure, quel que soit le fuseau de l’appareil', () => {
    // 7 juillet 2026, 12 h 05 UTC = 14 h 05 à Paris (heure d'été)
    const ete = new Date(Date.UTC(2026, 6, 7, 12, 5));
    assert.equal(ecrireJour(ete), 'mardi 7 juillet');
    assert.equal(ecrireHeure(ete), '14 h 05');
    // 2 décembre 2026, 6 h 30 UTC = 7 h 30 à Paris (heure d'hiver)
    const hiver = new Date(Date.UTC(2026, 11, 2, 6, 30));
    assert.equal(ecrireJour(hiver), 'mercredi 2 décembre');
    assert.equal(ecrireHeure(hiver), '7 h 30');
    // 23 h 30 UTC le 1er décembre = 0 h 30 le 2 décembre à Paris
    const minuit = new Date(Date.UTC(2026, 11, 1, 23, 30));
    assert.equal(ecrireJour(minuit), 'mercredi 2 décembre');
    assert.equal(ecrireHeure(minuit), '0 h 30');
  });

  it('capitale', () => {
    assert.equal(capitale('mardi 7 juillet'), 'Mardi 7 juillet');
    assert.equal(capitale(''), '');
  });

  it('« modifié sur l’ordinateur à 18 h 12 » : l’heure seule le jour même, le jour en plus sinon', () => {
    const modifie = new Date(Date.UTC(2026, 11, 2, 17, 12));
    assert.equal(ecrireQuand(modifie, new Date(Date.UTC(2026, 11, 2, 22, 59))), 'à 18 h 12');
    assert.equal(ecrireQuand(modifie, new Date(Date.UTC(2026, 11, 2, 23, 0))), 'le mercredi 2 décembre à 18 h 12', 'minuit passé à Paris');
  });

  it('le jour en chiffres, dans l’ordre qui se trie, à l’heure de Paris', () => {
    assert.equal(jourEnChiffres(new Date(Date.UTC(2026, 11, 1, 22, 59))), '2026-12-01');
    assert.equal(jourEnChiffres(new Date(Date.UTC(2026, 11, 1, 23, 0))), '2026-12-02', 'minuit passé à Paris');
    assert.equal(jourEnChiffres(new Date(Date.UTC(2027, 6, 7, 21, 59))), '2027-07-07', 'heure d’été');
  });
});
