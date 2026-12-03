/**
 * Le rappel d'export (cahier des charges, § 4.9 : un rappel une fois par
 * mois pour le fichier de toutes les données ; D-016, D-028, D-030) : un
 * mois après le dernier fichier, ou après la plus ancienne donnée notée
 * tant qu'aucun fichier n'a été exporté ; « Plus tard » le repousse d'une
 * semaine ; le dernier export est une donnée de la ferme, que le fichier
 * contient.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { COLLECTIONS_AUTOMATIQUES, lireLigne, type Ligne } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { dernierExport, noterLeReport, noterLExport, rappelDExportDu } from '../src/donnees/rappel-export.ts';
import { ecrireSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde.ts';
import { unMoisPlusTard } from '../src/metier/calendrier.ts';
import {
  COLLECTION_RAPPEL_EXPORT,
  ecrireLeDernierFichier,
  ecrireLeReport,
  estRappelExportValide,
  ID_DERNIER_EXPORT,
  ID_PLUS_TARD,
  jourDuRappel,
  reporterLeRappel,
} from '../src/metier/rappel-export.ts';
import { COLLECTION_PREVISIONS } from '../src/metier/pluie.ts';
import { cleSurface } from '../src/metier/reglages.ts';
import { ZONES } from '../src/metier/zones.ts';

const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
/** Le dimanche 1er novembre 2026 à 9 h, à la ferme : la première saisie. */
const PREMIER_NOVEMBRE = Date.parse('2026-11-01T09:00:00+01:00');
/** Le mardi 1er décembre 2026 à 14 h 05. */
const PREMIER_DECEMBRE = new Date('2026-12-01T14:05:00+01:00');

describe('un mois plus tard', () => {
  it('le même jour du mois suivant, ou son dernier jour quand ce jour lui manque', () => {
    assert.equal(unMoisPlusTard('2026-11-03'), '2026-12-03');
    assert.equal(unMoisPlusTard('2026-12-31'), '2027-01-31');
    assert.equal(unMoisPlusTard('2026-01-31'), '2026-02-28');
    assert.equal(unMoisPlusTard('2028-01-31'), '2028-02-29');
    assert.equal(unMoisPlusTard('2026-03-31'), '2026-04-30');
    assert.equal(unMoisPlusTard('2026-02-28'), '2026-03-28');
  });
});

describe('les lignes du rappel', () => {
  it('le dernier export : une heure ; le report : un jour ; rien d’autre', () => {
    assert.ok(estRappelExportValide(ID_DERNIER_EXPORT, { le: PREMIER_NOVEMBRE }));
    assert.ok(estRappelExportValide(ID_PLUS_TARD, { revientLe: '2026-12-08' }));
    for (const valeur of [{ le: 0 }, { le: -1 }, { le: 1.5 }, { le: '2026-11-01' }, { le: PREMIER_NOVEMBRE, appareil: 'téléphone' }, null, [], 'le']) {
      assert.equal(estRappelExportValide(ID_DERNIER_EXPORT, valeur), false, JSON.stringify(valeur));
    }
    for (const valeur of [{ revientLe: '2026-02-30' }, { revientLe: 20261208 }, { revientLe: '2026-12-08', le: 1 }, {}]) {
      assert.equal(estRappelExportValide(ID_PLUS_TARD, valeur), false, JSON.stringify(valeur));
    }
    assert.equal(estRappelExportValide('autre', { le: PREMIER_NOVEMBRE }), false);
  });

  it('validées comme toute ligne, par l’appli, le serveur et le fichier ; écrites par l’appli seule', () => {
    const ligne: Ligne = {
      collection: COLLECTION_RAPPEL_EXPORT,
      id: ID_DERNIER_EXPORT,
      valeur: { le: PREMIER_NOVEMBRE },
      efface: false,
      modifieLe: PREMIER_NOVEMBRE,
      appareil: ICI,
      appareilNom: 'téléphone',
    };
    assert.deepEqual(lireLigne(ligne, PREMIER_DECEMBRE.getTime()), ligne);
    assert.equal(lireLigne({ ...ligne, valeur: { le: 'hier' } }, PREMIER_DECEMBRE.getTime()), null);
    // Ni « vos saisies en attente », ni « modifié sur l'ordinateur à … » pour elles.
    assert.ok(COLLECTIONS_AUTOMATIQUES.has(COLLECTION_RAPPEL_EXPORT));
  });
});

describe('le jour du rappel', () => {
  it('un mois après le dernier fichier, même si des données sont plus anciennes', () => {
    assert.equal(jourDuRappel('2026-11-03', '2026-11-01', null), '2026-12-03');
  });

  it('sans fichier exporté : un mois après la plus ancienne donnée notée ; sans donnée, jamais', () => {
    assert.equal(jourDuRappel(null, '2026-11-01', null), '2026-12-01');
    assert.equal(jourDuRappel(null, null, null), null);
    assert.equal(jourDuRappel(null, null, '2026-12-08'), null);
  });

  it('« Plus tard » le repousse d’une semaine ; un report passé ne compte plus', () => {
    assert.deepEqual(reporterLeRappel('2026-12-01'), { revientLe: '2026-12-08' });
    assert.deepEqual(reporterLeRappel('2026-12-28'), { revientLe: '2027-01-04' });
    assert.equal(jourDuRappel('2026-11-01', null, '2026-12-08'), '2026-12-08');
    // Un fichier exporté après le report : le rappel revient un mois après lui.
    assert.equal(jourDuRappel('2026-12-02', null, '2026-12-08'), '2027-01-02');
  });
});

describe('ce que dit le rappel', () => {
  it('le dernier fichier, ou qu’il n’y en a pas encore ; le jour où revient le rappel', () => {
    assert.equal(ecrireLeDernierFichier(null, PREMIER_DECEMBRE), 'Aucun fichier de vos données n’a encore été exporté.');
    assert.equal(ecrireLeDernierFichier(Date.parse('2026-11-02T18:12:00+01:00'), PREMIER_DECEMBRE), 'Dernier fichier : le lundi 2 novembre à 18 h 12.');
    assert.equal(ecrireLeDernierFichier(Date.parse('2026-12-01T08:30:00+01:00'), PREMIER_DECEMBRE), 'Dernier fichier : aujourd’hui à 8 h 30.');
    // D'une année passée, avec l'année ; d'hier, la veille du jour de l'an, sans elle.
    assert.equal(ecrireLeDernierFichier(Date.parse('2025-11-03T18:12:00+01:00'), PREMIER_DECEMBRE), 'Dernier fichier : le 3 novembre 2025 à 18 h 12.');
    assert.equal(ecrireLeDernierFichier(Date.parse('2026-12-31T18:12:00+01:00'), new Date('2027-01-01T10:00:00+01:00')), 'Dernier fichier : hier à 18 h 12.');
    assert.equal(ecrireLeDernierFichier(Date.parse('2026-12-28T18:12:00+01:00'), new Date('2027-01-04T10:00:00+01:00')), 'Dernier fichier : le 28 décembre 2026 à 18 h 12.');
    assert.equal(ecrireLeReport({ revientLe: '2026-12-08' }), 'Le rappel reviendra le mardi 8 décembre.');
  });
});

describe('le rappel d’après les données de l’appareil', () => {
  /** Un appareil dont l'horloge se règle : `heure.ms`. */
  async function appareil() {
    const heure = { ms: PREMIER_NOVEMBRE };
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => heure.ms, nouvelIdentifiant: () => ICI });
    return { heure, magasin };
  }

  it('rien à protéger tant qu’aucune donnée n’est notée : la pluie prévue, que l’appli garde seule, ne compte pas', async () => {
    const { magasin } = await appareil();
    assert.equal(rappelDExportDu(magasin, PREMIER_DECEMBRE), false);
    await magasin.modifier(COLLECTION_PREVISIONS, '2026-11-02', { mm: 1.2 });
    assert.equal(rappelDExportDu(magasin, PREMIER_DECEMBRE), false);
  });

  it('une donnée notée le 1er novembre, jamais exportée : le rappel s’affiche dès le 1er décembre', async () => {
    const { magasin } = await appareil();
    await magasin.modifier('reglages', cleSurface(ZONES[0]!), 100);
    assert.equal(rappelDExportDu(magasin, new Date('2026-11-30T23:59:00+01:00')), false);
    assert.equal(rappelDExportDu(magasin, PREMIER_DECEMBRE), true);
    assert.equal(dernierExport(magasin), null);
  });

  it('un export l’éteint pour un mois ; « Plus tard » pour une semaine', async () => {
    const { heure, magasin } = await appareil();
    await magasin.modifier('reglages', cleSurface(ZONES[0]!), 100);
    heure.ms = PREMIER_DECEMBRE.getTime();
    noterLExport(magasin, PREMIER_DECEMBRE);
    assert.equal(dernierExport(magasin), PREMIER_DECEMBRE.getTime());
    assert.equal(rappelDExportDu(magasin, PREMIER_DECEMBRE), false);
    assert.equal(rappelDExportDu(magasin, new Date('2026-12-31T23:00:00+01:00')), false);
    const premierJanvier = new Date('2027-01-01T08:00:00+01:00');
    assert.equal(rappelDExportDu(magasin, premierJanvier), true);

    heure.ms = premierJanvier.getTime();
    assert.deepEqual(noterLeReport(magasin, premierJanvier), { revientLe: '2027-01-08' });
    assert.equal(rappelDExportDu(magasin, premierJanvier), false);
    assert.equal(rappelDExportDu(magasin, new Date('2027-01-07T20:00:00+01:00')), false);
    assert.equal(rappelDExportDu(magasin, new Date('2027-01-08T07:00:00+01:00')), true);
  });

  it('le fichier contient son propre export : importé, il dit de quand date le dernier fichier', async () => {
    const { heure, magasin } = await appareil();
    await magasin.modifier('reglages', cleSurface(ZONES[0]!), 100);
    heure.ms = PREMIER_DECEMBRE.getTime();
    noterLExport(magasin, PREMIER_DECEMBRE);
    const relu = lireSauvegarde(ecrireSauvegarde(magasin.toutesLesLignes(), PREMIER_DECEMBRE.getTime(), 'téléphone'));
    assert.ok(relu.ok);
    assert.ok(relu.sauvegarde.lignes.some((l) => l.collection === COLLECTION_RAPPEL_EXPORT && l.id === ID_DERNIER_EXPORT));

    // L'ordinateur, plus tard, importe ce fichier.
    const ailleurs = await appareil();
    ailleurs.heure.ms = Date.parse('2026-12-20T10:00:00+01:00');
    await ailleurs.magasin.remplacerTout(relu.sauvegarde.lignes);
    assert.equal(dernierExport(ailleurs.magasin), PREMIER_DECEMBRE.getTime());
    assert.equal(rappelDExportDu(ailleurs.magasin, new Date('2027-01-01T08:00:00+01:00')), true);
  });
});
