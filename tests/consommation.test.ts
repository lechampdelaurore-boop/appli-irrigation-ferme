/**
 * La consommation d'un compteur par période (cahier des charges, § 4.6 ;
 * D-019) : périodes du graphique, barres par semaine ou par mois, volume
 * réparti sur le temps écoulé, « — » pour ce qui n'est pas connu, totaux
 * par année, graduations de l'axe. Relevés fictifs.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ajouterJours,
  ajouterMois,
  ecrireJourEnChiffres,
  ecrireJourMoisAnnee,
  ecrireMoisAnnee,
  ecrireMoisCourt,
  estJour,
  lundiDe,
  minutesDuJour,
  premierDuMois,
} from '../src/metier/calendrier.ts';
import { calculerReleves, type Releve, type ReleveCalcule } from '../src/metier/compteurs.ts';
import {
  calculerGraphique,
  ecrireConsommation,
  ecrireGraduation,
  ecrireLaBarre,
  ecrireLaPeriode,
  ecrireSansReleve,
  ecrireTotalAnnuel,
  etendueDeLaPeriode,
  etiquetteDeLaBarre,
  nomDeLaBarre,
  pasDeLAxe,
  PERIODE_PAR_DEFAUT,
  PERIODES,
  totauxParAnnee,
  type Barre,
  type Etendue,
} from '../src/metier/consommation.ts';

const AUJOURDHUI = '2026-12-02';
const SANS_CHOIX: Etendue = { du: '', au: '' };

/** Des relevés fictifs d'eau potable : [date-heure, index] ou un relevé complet. */
function calcules(...releves: (readonly [string, number] | Partial<Releve>)[]): ReleveCalcule[] {
  return calculerReleves(
    releves.map((r, i) => {
      const modifs = Array.isArray(r) ? { dateHeure: r[0], indexM3: r[1] } : r;
      return { id: `r${i}`, releve: { compteur: 'eau-potable', dateHeure: '2026-07-06T07:50', indexM3: 0, remplace: false, ancienIndexM3: null, note: '', ...modifs } };
    }),
  );
}

/** [début de la barre, consommation écrite] pour chaque barre. */
function lire(barres: readonly Barre[]): [string, string][] {
  return barres.map((b) => [b.debut, ecrireLaBarre(b)]);
}

/** Trois relevés fictifs : 2 m³ par jour d'octobre à décembre. */
const AUTOMNE = calcules(['2026-10-01T08:00', 100], ['2026-11-01T08:00', 162], ['2026-12-01T08:00', 222]);

describe('le calendrier des barres, sur l’horloge de la ferme', () => {
  it('compte les jours, les lundis et les mois sans se soucier du changement d’heure', () => {
    assert.equal(ajouterJours('2026-03-29', 1), '2026-03-30');
    assert.equal(ajouterJours('2026-10-25', 1), '2026-10-26');
    assert.equal(ajouterJours('2026-01-01', -1), '2025-12-31');
    assert.equal(lundiDe('2026-12-02'), '2026-11-30');
    assert.equal(lundiDe('2026-11-30'), '2026-11-30');
    assert.equal(lundiDe('2026-12-06'), '2026-11-30');
    assert.equal(premierDuMois('2026-12-02'), '2026-12-01');
    assert.equal(ajouterMois('2026-12-02', -11), '2026-01-01');
    assert.equal(ajouterMois('2026-01-31', 1), '2026-02-01');
    assert.equal(ajouterMois('2026-03-15', -3), '2025-12-01');
  });

  it('écrit les jours et les mois comme à la main', () => {
    assert.equal(ecrireJourMoisAnnee('2025-12-01'), '1er décembre 2025');
    assert.equal(ecrireJourMoisAnnee('2026-07-14'), '14 juillet 2026');
    assert.equal(ecrireMoisAnnee('2026-11-01'), 'novembre 2026');
    assert.equal(ecrireMoisCourt('2026-07-01'), 'juil');
    assert.equal(ecrireMoisCourt('2026-08-01'), 'août');
    assert.equal(ecrireMoisCourt('2026-07-01', true), 'J');
    assert.equal(ecrireJourEnChiffres('2026-11-30'), '30/11');
    assert.equal(ecrireJourEnChiffres('2026-12-07'), '7/12');
  });

  it('refuse un jour qui n’existe pas', () => {
    assert.equal(estJour('2026-02-29'), false);
    assert.equal(estJour('2028-02-29'), true);
    assert.equal(estJour('2026-12-02T08:00'), false);
    assert.equal(minutesDuJour('2026-13-01'), null);
  });
});

describe('les périodes du graphique (maquette version 17)', () => {
  it('« 1 an » par défaut, puis « 1 mois », « 3 mois », « Tout », « De… à… »', () => {
    assert.equal(PERIODE_PAR_DEFAUT, '1-an');
    assert.deepEqual(
      PERIODES.map((p) => p.nom),
      ['1 mois', '3 mois', '1 an', 'Tout', 'De… à…'],
    );
  });

  it('« 1 mois » et « 3 mois » : la semaine en cours et les 4 ou 12 d’avant ; « 1 an » : le mois en cours et les 11 d’avant', () => {
    assert.deepEqual(etendueDeLaPeriode('1-mois', AUJOURDHUI, null, SANS_CHOIX), { du: '2026-11-02', au: AUJOURDHUI });
    assert.deepEqual(etendueDeLaPeriode('3-mois', AUJOURDHUI, null, SANS_CHOIX), { du: '2026-09-07', au: AUJOURDHUI });
    assert.deepEqual(etendueDeLaPeriode('1-an', AUJOURDHUI, null, SANS_CHOIX), { du: '2026-01-01', au: AUJOURDHUI });
  });

  it('« Tout » part du premier relevé ; sans relevé, d’aujourd’hui', () => {
    assert.deepEqual(etendueDeLaPeriode('tout', AUJOURDHUI, '2025-06-02', SANS_CHOIX), { du: '2025-06-02', au: AUJOURDHUI });
    assert.deepEqual(etendueDeLaPeriode('tout', AUJOURDHUI, null, SANS_CHOIX), { du: AUJOURDHUI, au: AUJOURDHUI });
  });

  it('« De… à… » : les deux dates dans l’ordre, sans jour à venir ni avant 2000 ; il les faut toutes les deux', () => {
    assert.deepEqual(etendueDeLaPeriode('choisie', AUJOURDHUI, null, { du: '2026-11-30', au: '2026-11-01' }), { du: '2026-11-01', au: '2026-11-30' });
    assert.deepEqual(etendueDeLaPeriode('choisie', AUJOURDHUI, null, { du: '1999-05-01', au: '2027-01-01' }), { du: '2000-01-01', au: AUJOURDHUI });
    assert.equal(etendueDeLaPeriode('choisie', AUJOURDHUI, null, { du: '', au: '2026-11-01' }), null);
    assert.equal(etendueDeLaPeriode('choisie', AUJOURDHUI, null, { du: '2026-02-30', au: '2026-11-01' }), null);
  });
});

describe('les barres : le volume réparti sur le temps écoulé (§ 4.6)', () => {
  it('un an : une barre par mois, au prorata du temps, et rien avant le premier relevé', () => {
    const graphique = calculerGraphique(AUTOMNE, { du: '2026-01-01', au: AUJOURDHUI });
    assert.equal(graphique.pas, 'mois');
    assert.equal(graphique.barres.length, 12);
    assert.deepEqual(lire(graphique.barres).slice(8), [
      ['2026-09-01', 'pas de relevé'],
      ['2026-10-01', '61,3 m³'],
      ['2026-11-01', '60,0 m³'],
      ['2026-12-01', '0,7 m³'],
    ]);
    assert.equal(ecrireConsommation(graphique.totalM3), '122,0');
    assert.equal(graphique.moyenneM3ParJour?.toFixed(3), '2.000');
    // Les barres partagent la période sans trou ni double compte.
    const somme = graphique.barres.reduce((s, b) => s + (b.m3 ?? 0), 0);
    assert.ok(Math.abs(somme - 122) < 1e-9);
  });

  it('jusqu’à 100 jours, une barre par semaine, du lundi au dimanche, rognée aux jours de la période', () => {
    const graphique = calculerGraphique(AUTOMNE, { du: '2026-11-01', au: '2026-11-30' });
    assert.equal(graphique.pas, 'semaine');
    assert.deepEqual(lire(graphique.barres), [
      // Du lundi 26 octobre, mais compté depuis le 1er novembre : un seul jour.
      ['2026-10-26', '2,0 m³'],
      ['2026-11-02', '14,0 m³'],
      ['2026-11-09', '14,0 m³'],
      ['2026-11-16', '14,0 m³'],
      ['2026-11-23', '14,0 m³'],
      ['2026-11-30', '2,0 m³'],
    ]);
    assert.equal(ecrireConsommation(graphique.totalM3), '60,0');
    assert.equal(calculerGraphique(AUTOMNE, { du: '2026-01-01', au: '2026-04-10' }).pas, 'semaine');
    assert.equal(calculerGraphique(AUTOMNE, { du: '2026-01-01', au: '2026-04-11' }).pas, 'mois');
  });

  it('chaque jour compte 24 heures, même au changement d’heure', () => {
    const graphique = calculerGraphique(calcules(['2026-10-24T00:00', 0], ['2026-10-27T00:00', 3]), { du: '2026-10-19', au: '2026-11-01' });
    assert.deepEqual(lire(graphique.barres), [
      ['2026-10-19', '2,0 m³'],
      ['2026-10-26', '1,0 m³'],
    ]);
  });

  it('compteur remplacé sans le dernier index de l’ancien : « — » partout où il compte, jamais un total trop petit', () => {
    const remplace = calcules(['2026-11-01T08:00', 1000], { dateHeure: '2026-11-08T08:00', indexM3: 2.5, remplace: true }, ['2026-11-15T08:00', 9.5]);
    const graphique = calculerGraphique(remplace, { du: '2026-11-01', au: '2026-11-30' });
    assert.deepEqual(lire(graphique.barres), [
      ['2026-10-26', '— (volume inconnu : voir l’historique)'],
      ['2026-11-02', '— (volume inconnu : voir l’historique)'],
      ['2026-11-09', '6,3 m³'],
      ['2026-11-16', 'pas de relevé'],
      ['2026-11-23', 'pas de relevé'],
      ['2026-11-30', 'pas de relevé'],
    ]);
    assert.equal(graphique.totalM3, null);
    assert.equal(graphique.moyenneM3ParJour, null);
    // Avec son dernier index, tout redevient connu.
    const complet = calcules(['2026-11-01T08:00', 1000], { dateHeure: '2026-11-08T08:00', indexM3: 2.5, remplace: true, ancienIndexM3: 1004.5 }, ['2026-11-15T08:00', 9.5]);
    assert.equal(ecrireConsommation(calculerGraphique(complet, { du: '2026-11-01', au: '2026-11-30' }).totalM3), '14,0');
  });

  it('deux relevés à la même minute qui se contredisent : la semaine qui les contient est « — »', () => {
    const contradiction = calcules(['2026-11-02T08:00', 90], ['2026-11-09T08:00', 100], ['2026-11-09T08:00', 105], ['2026-11-16T08:00', 112]);
    assert.deepEqual(lire(calculerGraphique(contradiction, { du: '2026-11-02', au: '2026-11-22' }).barres), [
      ['2026-11-02', '9,5 m³'],
      ['2026-11-09', '— (volume inconnu : voir l’historique)'],
      ['2026-11-16', '0,3 m³'],
    ]);
    // Le même index à la même minute ne contredit rien.
    const doublon = calcules(['2026-11-02T08:00', 90], ['2026-11-09T08:00', 100], ['2026-11-09T08:00', 100]);
    assert.equal(ecrireConsommation(calculerGraphique(doublon, { du: '2026-11-02', au: '2026-11-15' }).totalM3), '10,0');
  });

  it('moins de deux relevés, ou une période sans relevé : rien n’est inventé', () => {
    const seul = calculerGraphique(calcules(['2026-11-02T08:00', 90]), { du: '2026-11-01', au: '2026-11-30' });
    assert.ok(seul.barres.every((b) => b.etat === 'sans-releve' && b.m3 === null));
    assert.equal(seul.totalM3, null);
    const avant = calculerGraphique(AUTOMNE, { du: '2026-01-01', au: '2026-03-31' });
    assert.equal(avant.totalM3, null);
    assert.equal(avant.moyenneM3ParJour, null);
    assert.equal(ecrireSansReleve(avant.etendue), '— : pas de relevé sur la période du 1er janvier 2026 au 31 mars 2026.');
  });

  it('la moyenne par jour, « — » sous un jour compté', () => {
    const court = calcules(['2026-11-02T08:00', 90], ['2026-11-02T20:00', 91]);
    const graphique = calculerGraphique(court, { du: '2026-11-01', au: '2026-11-30' });
    assert.equal(ecrireConsommation(graphique.totalM3), '1,0');
    assert.equal(graphique.moyenneM3ParJour, null);
  });
});

describe('les totaux par année, d’après tous les relevés', () => {
  it('à cheval sur deux années, chacune avec ce qu’elle compte', () => {
    const hiver = totauxParAnnee(calcules(['2025-12-15T08:00', 0], ['2026-01-14T08:00', 30]));
    assert.deepEqual(hiver.map(ecrireTotalAnnuel), ['2025 : 16,7 m³ (depuis le 15 décembre)', '2026 : 13,3 m³ (jusqu’au 14 janvier)']);
  });

  it('une seule année ; un premier relevé au 1er janvier à 0 h ne borne rien', () => {
    assert.deepEqual(totauxParAnnee(AUTOMNE).map(ecrireTotalAnnuel), ['2026 : 122,0 m³ (du 1er octobre au 1er décembre)']);
    assert.deepEqual(totauxParAnnee(calcules(['2026-01-01T00:00', 0], ['2026-03-01T00:00', 59])).map(ecrireTotalAnnuel), ['2026 : 59,0 m³ (jusqu’au 1er mars)']);
  });

  it('une année touchée par un volume inconnu s’écrit « — » ; moins de deux relevés, aucun total', () => {
    const remplace = calcules(['2026-11-01T08:00', 1000], { dateHeure: '2026-11-08T08:00', indexM3: 2.5, remplace: true }, ['2026-11-15T08:00', 9.5]);
    assert.deepEqual(totauxParAnnee(remplace).map(ecrireTotalAnnuel), ['2026 : — (un relevé sans volume connu : voir l’historique) (du 1er novembre au 15 novembre)']);
    assert.deepEqual(totauxParAnnee(calcules(['2026-11-01T08:00', 1000])), []);
  });
});

describe('ce que l’écran écrit du graphique', () => {
  it('le nom d’une barre, son étiquette et la période', () => {
    const graphique = calculerGraphique(AUTOMNE, { du: '2026-01-01', au: AUJOURDHUI });
    const [janvier] = graphique.barres;
    const novembre = graphique.barres[10];
    assert.ok(janvier && novembre);
    assert.equal(nomDeLaBarre(novembre, 'mois'), 'Novembre 2026');
    assert.equal(nomDeLaBarre({ ...novembre, debut: '2026-11-30' }, 'semaine'), 'Semaine du 30 novembre');
    assert.equal(etiquetteDeLaBarre(novembre, 'mois', false), 'nov');
    assert.equal(etiquetteDeLaBarre(novembre, 'mois', true), 'N');
    assert.equal(etiquetteDeLaBarre({ ...novembre, debut: '2026-11-30' }, 'semaine', false), '30/11');
    assert.equal(ecrireLaPeriode(graphique), 'Du 1er janvier 2026 au 2 décembre 2026, en m³ par mois.');
    assert.equal(ecrireLaBarre(janvier), 'pas de relevé');
  });

  it('des graduations rondes, au litre près au plus', () => {
    const graduer = (plusHaute: number) => [0, 1, 2, 3].map((i) => ecrireGraduation(pasDeLAxe(plusHaute) * i)).join(' | ');
    assert.equal(graduer(61.333), '0 | 25 | 50 | 75');
    assert.equal(graduer(7.5), '0 | 2,5 | 5 | 7,5');
    assert.equal(graduer(0.3), '0 | 0,1 | 0,2 | 0,3');
    assert.equal(graduer(0.6), '0 | 0,2 | 0,4 | 0,6');
    assert.equal(graduer(0.7), '0 | 0,25 | 0,5 | 0,75');
    assert.equal(graduer(0), '0 | 1 | 2 | 3');
    assert.equal(graduer(0.0000001), '0 | 0,001 | 0,002 | 0,003');
    assert.equal(graduer(1234), '0 | 500 | 1 000 | 1 500');
  });
});
