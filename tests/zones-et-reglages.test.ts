/**
 * Les 31 zones, leurs surfaces du plan 2026 et les réglages du matériel
 * (cahier des charges, § 2 et § 3 ; surfaces-zones.md, François, 1er décembre
 * 2026).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CULTURES_GEL } from '../src/metier/alertes.ts';
import {
  cleDeuxLignes,
  cleDose,
  cleMmParHeure,
  cleSurface,
  CLE_PROPOSER_MM,
  CLE_REPERE_DE_NUIT,
  CLE_REPRISE_AUTO,
  CLE_SONNERIE,
  DOSE_MM_MAX,
  doseHabituelleDe,
  estReglageValide,
  MATERIELS,
  materielDe,
  messageDeRefus,
  MM_PAR_HEURE_MAX,
  mmParHeureDe,
  REGLAGES,
  repereDeNuitHeures,
  sonnerieChoisie,
  SURFACE_M2_MAX,
  valeurDuReglage,
  type DefinitionNombre,
} from '../src/metier/reglages.ts';
import { BLOCS_B, SURFACES_PLAN_2026_M2, TUNNELS, ZONES, zoneParId } from '../src/metier/zones.ts';

function zone(id: string) {
  const trouvee = zoneParId(id);
  assert.ok(trouvee, `zone ${id} absente`);
  return trouvee;
}

describe('les 31 zones de la ferme (§ 2)', () => {
  it('31 zones : 24 moitiés de blocs B, 3 blocs fleurs, 4 tunnels, dans l’ordre des zones', () => {
    assert.equal(ZONES.length, 31);
    assert.deepEqual(
      ZONES.map((z) => z.nom),
      [
        ...BLOCS_B.flatMap((b) => [`${b} nord`, `${b} sud`]),
        'BF1',
        'BF2',
        'BF3',
        'T1',
        'T2',
        'T3',
        'T4',
      ],
    );
    assert.deepEqual(BLOCS_B, ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'B12']);
    assert.deepEqual(TUNNELS, ['T1', 'T2', 'T3', 'T4']);
  });

  it('des identifiants uniques et stables, et chaque moitié rattachée à son bloc', () => {
    assert.equal(new Set(ZONES.map((z) => z.id)).size, 31);
    assert.deepEqual(zone('B1n'), { id: 'B1n', nom: 'B1 nord', famille: 'B', bloc: 'B1', cote: 'nord' });
    assert.deepEqual(zone('B12s'), { id: 'B12s', nom: 'B12 sud', famille: 'B', bloc: 'B12', cote: 'sud' });
    assert.deepEqual(zone('BF2'), { id: 'BF2', nom: 'BF2', famille: 'BF', bloc: 'BF2' });
    assert.deepEqual(zone('T3'), { id: 'T3', nom: 'T3', famille: 'T', bloc: 'T3' });
    assert.equal(zoneParId('B13n'), undefined);
  });

  it('surfaces du plan 2026, en m² : chaque moitié de bloc vaut la moitié du bloc', () => {
    assert.equal(SURFACES_PLAN_2026_M2.B1n, 103.125);
    assert.equal(SURFACES_PLAN_2026_M2.B1s, 103.125);
    for (const bloc of BLOCS_B.slice(1)) {
      assert.equal(SURFACES_PLAN_2026_M2[`${bloc}n`], 120, bloc);
      assert.equal(SURFACES_PLAN_2026_M2[`${bloc}s`], 120, bloc);
    }
    assert.equal(SURFACES_PLAN_2026_M2.BF1, 96);
    assert.equal(SURFACES_PLAN_2026_M2.BF2, 56.25);
    assert.equal(SURFACES_PLAN_2026_M2.BF3, 45);
    assert.equal(SURFACES_PLAN_2026_M2.T1, 128);
    for (const t of ['T2', 'T3', 'T4']) assert.equal(SURFACES_PLAN_2026_M2[t], 256, t);
  });

  it('totaux du plan : 2 846,25 m² de blocs B, 896 m² de tunnels', () => {
    const total = (famille: string) => ZONES.filter((z) => z.famille === famille).reduce((s, z) => s + (SURFACES_PLAN_2026_M2[z.id] ?? 0), 0);
    assert.equal(total('B'), 2846.25);
    assert.equal(total('BF'), 197.25);
    assert.equal(total('T'), 896);
  });
});

describe('le matériel : un réglage par famille (§ 2, § 3)', () => {
  it('six matériels : l’aspersion des blocs B et BF, celle de chaque tunnel, le goutte-à-goutte', () => {
    assert.deepEqual(
      MATERIELS.map((m) => m.cle),
      ['aspersion.blocs', 'aspersion.T1', 'aspersion.T2', 'aspersion.T3', 'aspersion.T4', 'goutte-a-goutte'],
    );
  });

  it('les 27 zones B et BF partagent le même matériel d’aspersion ; chaque tunnel a le sien', () => {
    for (const z of ZONES.filter((x) => x.famille !== 'T')) assert.equal(materielDe(z, 'aspersion').cle, 'aspersion.blocs', z.nom);
    for (const t of TUNNELS) assert.equal(materielDe(zone(t), 'aspersion').cle, `aspersion.${t}`);
  });

  it('un seul goutte-à-goutte pour les 31 zones', () => {
    for (const z of ZONES) assert.equal(materielDe(z, 'goutte-a-goutte').cle, 'goutte-a-goutte', z.nom);
  });

  it('nord et sud d’un bloc ont le même mm/h (même matériel déplacé)', () => {
    const lus = new Map([[cleMmParHeure(MATERIELS[0]!), 6.5]]);
    const lire = (cle: string) => lus.get(cle);
    assert.equal(mmParHeureDe(zone('B1n'), 'aspersion', lire), 6.5);
    assert.equal(mmParHeureDe(zone('B1s'), 'aspersion', lire), 6.5);
    assert.equal(mmParHeureDe(zone('BF3'), 'aspersion', lire), 6.5);
    assert.equal(mmParHeureDe(zone('T1'), 'aspersion', lire), null, 'un tunnel a son propre réglage');
  });
});

describe('les réglages', () => {
  const rien = () => undefined;

  it('mm/h et doses inconnus au départ (« — »), jamais inventés', () => {
    for (const m of MATERIELS) {
      assert.equal(valeurDuReglage(cleMmParHeure(m), rien), null, m.cle);
      assert.equal(valeurDuReglage(cleDose(m), rien), null, m.cle);
    }
    assert.equal(mmParHeureDe(zone('B4s'), 'goutte-a-goutte', rien), null);
  });

  it('surfaces du plan 2026 au départ ; « Deux lignes dans ce bloc » éteint au départ', () => {
    for (const z of ZONES) assert.equal(valeurDuReglage(cleSurface(z), rien), SURFACES_PLAN_2026_M2[z.id], z.nom);
    for (const b of BLOCS_B) assert.equal(valeurDuReglage(cleDeuxLignes(b), rien), false, b);
  });

  it('une valeur enregistrée remplace celle de départ, y compris « inconnue »', () => {
    const cle = cleSurface(zone('B1n'));
    assert.equal(valeurDuReglage(cle, () => 110), 110);
    assert.equal(valeurDuReglage(cle, () => null), null);
  });

  it('autant de réglages que de matériels, de zones et de blocs, plus la commune de la météo, l’alarme, la proposition des mm, le repère de la nuit, la reprise de la semaine, les alertes météo (6 réglages, dont l’orage, et une case par culture), les heures de silence (3 réglages) et le rappel du soir (2 réglages)', () => {
    assert.equal(REGLAGES.size, MATERIELS.length * 2 + ZONES.length + BLOCS_B.length + 5 + 6 + CULTURES_GEL.length + 3 + 2);
  });

  it('le repère de durée de la nuit : 6 h au départ, en heures, au dixième près ou non, jamais vide (§ 4.2 bis, D-026)', () => {
    assert.equal(valeurDuReglage(CLE_REPERE_DE_NUIT, rien), 6);
    assert.equal(repereDeNuitHeures(rien), 6);
    assert.equal(repereDeNuitHeures(() => 7.5), 7.5);
    for (const valide of [0.5, 6, 7.5, 24]) assert.ok(estReglageValide(CLE_REPERE_DE_NUIT, valide), String(valide));
    for (const refusee of [null, 0, -1, 24.5, '6', undefined]) assert.ok(!estReglageValide(CLE_REPERE_DE_NUIT, refusee), String(refusee));
    assert.equal(repereDeNuitHeures(() => null), 6, 'une valeur vide laisse celle de départ');
    assert.equal(REGLAGES.get(CLE_REPERE_DE_NUIT)?.libelle, 'durée de nuit au-delà de laquelle prévenir');
    assert.equal(messageDeRefus(REGLAGES.get(CLE_REPERE_DE_NUIT) as DefinitionNombre), 'Écrivez un nombre plus grand que 0, jusqu’à 24 h, par exemple 6,5.');
  });

  it('« Proposer les mm d’après la météo » : éteint au départ, un seul réglage pour toute l’appli (§ 4.3)', () => {
    assert.equal(valeurDuReglage(CLE_PROPOSER_MM, rien), false);
    assert.equal(valeurDuReglage(CLE_PROPOSER_MM, () => true), true);
    for (const refusee of ['oui', 1, null, undefined]) assert.ok(!estReglageValide(CLE_PROPOSER_MM, refusee), String(refusee));
  });

  it('« Reprendre la semaine passée automatiquement » : allumé au départ, un seul réglage pour toute l’appli (§ 4.5 bis, D-027)', () => {
    assert.equal(valeurDuReglage(CLE_REPRISE_AUTO, rien), true);
    assert.equal(valeurDuReglage(CLE_REPRISE_AUTO, () => false), false);
    for (const refusee of ['non', 0, null, undefined]) assert.ok(!estReglageValide(CLE_REPRISE_AUTO, refusee), String(refusee));
    assert.equal(REGLAGES.get(CLE_REPRISE_AUTO)?.libelle, 'reprendre la semaine passée automatiquement');
  });

  it('la dose habituelle d’une zone : celle de son matériel, ou inconnue', () => {
    assert.equal(doseHabituelleDe(zone('B2n'), 'aspersion', rien), null);
    const lire = (cle: string) => (cle === cleDose(materielDe(zone('T3'), 'aspersion')) ? 14 : cle === cleDose(materielDe(zone('B2n'), 'goutte-a-goutte')) ? 9 : undefined);
    assert.equal(doseHabituelleDe(zone('T3'), 'aspersion', lire), 14);
    assert.equal(doseHabituelleDe(zone('B2n'), 'aspersion', lire), null, 'l’aspersion des blocs a son propre matériel');
    assert.equal(doseHabituelleDe(zone('T3'), 'goutte-a-goutte', lire), 9, 'un seul goutte-à-goutte partout');
  });

  it('l’alarme de fin d’arrosage : l’Horloge par la passerelle au départ (D-004), un choix parmi trois', () => {
    assert.equal(sonnerieChoisie(rien), 'horloge');
    for (const sonnerie of ['horloge', 'passerelle', 'sans-passerelle']) {
      assert.ok(estReglageValide(CLE_SONNERIE, sonnerie), sonnerie);
      assert.equal(sonnerieChoisie(() => sonnerie), sonnerie);
    }
    for (const refusee of ['Horloge', 'reveil', '', null, true, 1, undefined]) assert.ok(!estReglageValide(CLE_SONNERIE, refusee), String(refusee));
    assert.equal(sonnerieChoisie(() => 'reveil'), 'horloge', 'une valeur refusée laisse celle de départ');
    assert.equal(REGLAGES.get(CLE_SONNERIE)?.libelle, 'alarme de fin d’arrosage');
  });

  it('refuse 0, les négatifs, le texte et les valeurs au-delà des bornes', () => {
    const mmh = cleMmParHeure(MATERIELS[0]!);
    for (const valide of [0.5, 6, 12.75, MM_PAR_HEURE_MAX, null]) assert.ok(estReglageValide(mmh, valide), String(valide));
    for (const refusee of [0, -1, MM_PAR_HEURE_MAX + 0.1, '6', Number.NaN, Number.POSITIVE_INFINITY, true, undefined]) {
      assert.ok(!estReglageValide(mmh, refusee), String(refusee));
    }
    assert.ok(estReglageValide(cleDose(MATERIELS[5]!), DOSE_MM_MAX));
    assert.ok(!estReglageValide(cleDose(MATERIELS[5]!), DOSE_MM_MAX + 1));
    assert.ok(estReglageValide(cleSurface(zone('T2')), SURFACE_M2_MAX));
    assert.ok(!estReglageValide(cleSurface(zone('T2')), SURFACE_M2_MAX + 1));
  });

  it('« Deux lignes » n’accepte qu’oui ou non', () => {
    assert.ok(estReglageValide(cleDeuxLignes('B3'), true));
    assert.ok(estReglageValide(cleDeuxLignes('B3'), false));
    assert.ok(!estReglageValide(cleDeuxLignes('B3'), null));
    assert.ok(!estReglageValide(cleDeuxLignes('B3'), 1));
  });

  it('refuse une clé inconnue', () => {
    assert.ok(!estReglageValide('mm-par-heure.inconnu', 6));
    assert.ok(!estReglageValide(cleDeuxLignes('B13'), true));
    assert.throws(() => valeurDuReglage('inconnu', rien));
  });

  it('une valeur enregistrée invalide est ignorée au profit de celle de départ', () => {
    assert.equal(valeurDuReglage(cleSurface(zone('T1')), () => -3), 128);
  });

  it('le message de refus dit la borne et l’unité, avec un exemple', () => {
    const definition = REGLAGES.get(cleMmParHeure(MATERIELS[0]!)) as DefinitionNombre;
    assert.equal(messageDeRefus(definition), 'Écrivez un nombre plus grand que 0, jusqu’à 200 mm/h, par exemple 6,5.');
    const surface = REGLAGES.get(cleSurface(zone('B1n'))) as DefinitionNombre;
    assert.match(messageDeRefus(surface), /jusqu’à 100\u202f000 m²/);
  });
});
