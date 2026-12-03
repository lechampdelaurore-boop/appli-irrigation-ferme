/**
 * La semaine suivante et la reprise automatique (cahier des charges, § 4.5
 * et § 4.5 bis ; maquette version 17 ; D-027) : la marque d'une semaine et
 * sa validation, le côté où la ligne d'un bloc finit la semaine et où elle
 * est aujourd'hui, la recopie (échange nord/sud, « Garder exactement les
 * mêmes jours », « Ajouter ») ; puis, gardés dans l'appareil : l'aperçu
 * d'une semaine à venir, son enregistrement au premier geste ou le lundi,
 * « Vider cette semaine », « Tout remettre pour la semaine suivante » et
 * « Annuler », « Reprendre la dernière semaine remplie », « Ligne au nord »
 * et « Votre ligne est au nord : commencez par B2 nord ? ».
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { autreMoitieDAbord, cocher, faireDeJour } from '../src/donnees/cases.ts';
import { lireLigne } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire } from '../src/donnees/magasin.ts';
import { ecrirePlan, planningGarde } from '../src/donnees/planning.ts';
import {
  annuler,
  avantDeChangerLePlanning,
  avantUnGeste,
  enregistrerLaSemaineEnCours,
  ouSontLesLignes,
  preparerLaRecopie,
  recopierSurLaSuivante,
  reprendreLaDerniereRemplie,
  semaineAffichee,
  viderLaSemaine,
} from '../src/donnees/semaines.ts';
import { arrosagesParLigne, etatsDeLaSemaine, idDeLaLigne, type Coche, type LigneEtEtat } from '../src/metier/cases.ts';
import type { PlanDeZone, PlanningDeLaSemaine } from '../src/metier/planning.ts';
import { cleDeuxLignes, CLE_REPRISE_AUTO, type Facon } from '../src/metier/reglages.ts';
import { ajouterA, coteActuel, coteDeFin, COLLECTION_SEMAINES, estMarqueValide, jourDeReference, recopier } from '../src/metier/semaines.ts';

const LUNDI_AVANT = '2026-11-23';
const LUNDI = '2026-11-30';
const MERCREDI = '2026-12-02';
const LUNDI_SUIVANT = '2026-12-07';
const DANS_DEUX_SEMAINES = '2026-12-14';
/** Le mercredi 2 décembre 2026 à 8 h 02, heure de la ferme (7 h 02 UTC). */
const MAINTENANT = Date.UTC(2026, 11, 2, 7, 2);
/** Le lundi 7 décembre 2026 à 0 h 05, heure de la ferme : la semaine suivante commence. */
const LUNDI_SUIVANT_0_H_05 = Date.UTC(2026, 11, 6, 23, 5);
const ICI = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';

/** Un plan d'après ses jours, écrits « L M M J V S D » : `x` coché, `.` non coché. */
function plan(jours: string, mm: number | null): PlanDeZone {
  return { jours: [...jours].map((j) => j === 'x'), mm };
}

function planning(aspersion: Record<string, PlanDeZone>, goutte: Record<string, PlanDeZone> = {}): PlanningDeLaSemaine {
  return { aspersion: new Map(Object.entries(aspersion)), 'goutte-a-goutte': new Map(Object.entries(goutte)) };
}

/** Un plan relu en « L M M J V S D » et son total : « xx..... 12 » ; une part à la main s'écrit en chiffres. */
function lu(p: PlanDeZone | undefined): string {
  if (!p) return 'absent';
  return `${p.jours.map((j) => (j === false ? '.' : j === true ? 'x' : `(${j})`)).join('')} ${p.mm ?? '—'}`;
}

/** Les lignes d'une semaine et où elles en sont, d'après des cases. */
function lignesDe(p: PlanningDeLaSemaine, lundi: string, coches: Record<string, Coche> = {}): LigneEtEtat[] {
  return etatsDeLaSemaine(p, lundi, arrosagesParLigne([]), new Map(Object.entries(coches)), MAINTENANT);
}

const id = (jour: string, zone: string, facon: Facon = 'aspersion') => idDeLaLigne(jour, facon, zone);

/** La semaine du 30 novembre : B1 nord lundi et mardi, B1 sud mercredi et jeudi, T1 lundi et mercredi, T2 au goutte-à-goutte. */
const SEMAINE = planning({ B1n: plan('xx.....', 12), B1s: plan('..xx...', 10), T1: plan('x.x....', 8) }, { T2: plan('x.x.x..', 9) });

async function nouveauMagasin(): Promise<Magasin> {
  return Magasin.ouvrir(persistanceEnMemoire(), 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ICI });
}

async function ecrireSemaine(magasin: Magasin, lundi: string, p: PlanningDeLaSemaine): Promise<void> {
  for (const facon of ['aspersion', 'goutte-a-goutte'] as const) for (const [zone, plan] of p[facon]) await ecrirePlan(magasin, lundi, facon, zone, plan);
}

describe('la marque d’une semaine décidée', () => {
  it('un lundi ; « reprise » : null, ou le lundi d’une semaine d’avant', () => {
    assert.ok(estMarqueValide(LUNDI, { reprise: null }));
    assert.ok(estMarqueValide(LUNDI_SUIVANT, { reprise: LUNDI }));
    assert.ok(estMarqueValide(LUNDI_SUIVANT, { reprise: LUNDI_AVANT }), 'après une semaine sautée');
    assert.ok(!estMarqueValide(MERCREDI, { reprise: null }), 'un mercredi n’est pas une semaine');
    assert.ok(!estMarqueValide(LUNDI, { reprise: LUNDI }), 'une semaine ne se reprend pas elle-même');
    assert.ok(!estMarqueValide(LUNDI, { reprise: LUNDI_SUIVANT }), 'ni une semaine d’après');
    assert.ok(!estMarqueValide(LUNDI_SUIVANT, { reprise: MERCREDI }));
    for (const refusee of [null, [], {}, { reprise: null, autre: 1 }, { reprise: 'lundi' }, 'lundi']) assert.ok(!estMarqueValide(LUNDI, refusee), JSON.stringify(refusee));
  });

  it('elle est validée comme toute ligne venue d’ailleurs', () => {
    const marque = { collection: COLLECTION_SEMAINES, id: LUNDI_SUIVANT, valeur: { reprise: LUNDI }, efface: false, modifieLe: MAINTENANT, appareil: ICI, appareilNom: 'téléphone' as const };
    assert.deepEqual(lireLigne(marque, MAINTENANT), marque);
    assert.equal(lireLigne({ ...marque, id: MERCREDI }, MAINTENANT), null);
    assert.equal(lireLigne({ ...marque, valeur: { reprise: LUNDI_SUIVANT } }, MAINTENANT), null);
  });
});

describe('le côté où finit la ligne d’un bloc', () => {
  it('le jour de référence : aujourd’hui dans la semaine, son lundi si elle est à venir, son dimanche si elle est passée', () => {
    assert.equal(jourDeReference(LUNDI, MERCREDI), MERCREDI);
    assert.equal(jourDeReference(LUNDI_SUIVANT, MERCREDI), LUNDI_SUIVANT);
    assert.equal(jourDeReference(LUNDI_AVANT, MERCREDI), '2026-11-29');
  });

  it('les jours à venir comptent d’après le plan ; les jours passés, d’après les cases', () => {
    const lignes = lignesDe(SEMAINE, LUNDI);
    assert.equal(coteDeFin('B1', lignes, MERCREDI), 'sud', 'mercredi et jeudi, au sud, sont à venir');
    assert.equal(coteDeFin('B1', lignes, LUNDI), 'sud');
    assert.equal(coteDeFin('B2', lignes, MERCREDI), null, 'B2 n’est pas arrosé');
    // Une semaine passée : seules les cases comptent ; sans aucune case, le plan.
    const passee = planning({ B1n: plan('x......', 6), B1s: plan('..x....', 6) });
    assert.equal(coteDeFin('B1', lignesDe(passee, LUNDI_AVANT), '2026-11-29'), 'sud', 'sans case, le plan');
    assert.equal(coteDeFin('B1', lignesDe(passee, LUNDI_AVANT, { [id(LUNDI_AVANT, 'B1n')]: { etat: 'fait', mm: 6 } }), '2026-11-29'), 'nord', 'B1 sud pas arrosé : la ligne est restée au nord');
    const autreJour = { [id('2026-11-25', 'B1s')]: { etat: 'fait', mm: 6 }, [id(LUNDI_AVANT, 'B1n')]: { etat: 'fait-un-autre-jour', le: '2026-11-27' } } satisfies Record<string, Coche>;
    assert.equal(coteDeFin('B1', lignesDe(passee, LUNDI_AVANT, autreJour), '2026-11-29'), 'nord', 'B1 nord arrosé vendredi, après B1 sud');
  });

  it('où est la ligne aujourd’hui : la dernière moitié arrosée, sinon la première prévue cette semaine', () => {
    const avant = lignesDe(planning({ B1s: plan('......x', 6) }), LUNDI_AVANT, { [id('2026-11-29', 'B1s')]: { etat: 'fait', mm: 6 } });
    const cetteSemaine = lignesDe(planning({ B1n: plan('..x....', 6), B1s: plan('....x..', 6), B2s: plan('...x...', 6), B2n: plan('.....x.', 6) }), LUNDI);
    assert.equal(coteActuel('B1', [...cetteSemaine, ...avant], MERCREDI), 'sud', 'arrosé au sud dimanche dernier');
    assert.equal(coteActuel('B2', [...cetteSemaine, ...avant], MERCREDI), 'sud', 'rien d’arrosé : la première moitié prévue cette semaine');
    assert.equal(coteActuel('B3', cetteSemaine, MERCREDI), null);
  });
});

describe('recopier une semaine', () => {
  it('mêmes zones, mêmes jours, mêmes mm ; un bloc arrosé des deux côtés échange ses jours si la ligne finit de l’autre côté', () => {
    const recopie = recopier(SEMAINE, lignesDe(SEMAINE, LUNDI), MERCREDI, false);
    assert.equal(lu(recopie.planning.aspersion.get('B1n')), '..xx... 12', 'chacun garde ses mm');
    assert.equal(lu(recopie.planning.aspersion.get('B1s')), 'xx..... 10');
    assert.equal(lu(recopie.planning.aspersion.get('T1')), 'x.x.... 8');
    assert.equal(lu(recopie.planning['goutte-a-goutte'].get('T2')), 'x.x.x.. 9');
    assert.deepEqual(recopie.blocs, [{ bloc: 'B1', texte: 'la ligne finit au sud : la semaine suivante commence au sud, nord et sud échangent leurs jours (chacun garde ses mm)' }]);
    assert.equal(recopie.lignes, 9);
    assert.equal(lu(SEMAINE.aspersion.get('B1n')), 'xx..... 12', 'la semaine recopiée ne change pas');
  });

  it('« Garder exactement les mêmes jours », une ligne qui finit déjà du bon côté, des jours identiques au nord et au sud', () => {
    const garde = recopier(SEMAINE, lignesDe(SEMAINE, LUNDI), MERCREDI, true);
    assert.equal(lu(garde.planning.aspersion.get('B1n')), 'xx..... 12');
    assert.deepEqual(garde.blocs, [{ bloc: 'B1', texte: 'mêmes jours, commence au nord' }]);

    const dejaAuNord = planning({ B1n: plan('x.....x', 12), B1s: plan('.xx....', 10) });
    const recopie = recopier(dejaAuNord, lignesDe(dejaAuNord, LUNDI_SUIVANT), LUNDI_SUIVANT, false);
    assert.equal(lu(recopie.planning.aspersion.get('B1n')), 'x.....x 12');
    assert.deepEqual(recopie.blocs, [{ bloc: 'B1', texte: 'la ligne finit au nord : la semaine suivante commence déjà au nord, jours gardés' }]);

    const memesJours = planning({ B2n: { jours: [3, false, 9, false, false, false, false], mm: 12 }, B2s: plan('x.x....', 10) });
    const pareil = recopier(memesJours, lignesDe(memesJours, LUNDI), MERCREDI, false);
    assert.equal(lu(pareil.planning.aspersion.get('B2n')), '(3).(9).... 12', 'la part à la main est recopiée telle quelle');
    assert.deepEqual(pareil.blocs, [{ bloc: 'B2', texte: 'le nord et le sud ont les mêmes jours : jours gardés' }]);
  });

  it('à l’échange, les parts modifiées à la main sont abandonnées ; une zone cochée sans jour est recopiée', () => {
    const p = planning({ B3n: { jours: [4, 8, false, false, false, false, false], mm: 12 }, B3s: plan('...x...', 6), BF1: plan('.......', 5) });
    const recopie = recopier(p, lignesDe(p, LUNDI_SUIVANT), LUNDI_SUIVANT, false);
    assert.equal(lu(recopie.planning.aspersion.get('B3n')), '...x... 12');
    assert.equal(lu(recopie.planning.aspersion.get('B3s')), 'xx..... 6');
    assert.equal(lu(recopie.planning.aspersion.get('BF1')), '....... 5');
    assert.equal(recopie.lignes, 3);
  });

  it('« Ajouter » ne double pas une zone déjà prévue le même jour ; ses autres jours gardent leur part, le total devient leur somme', () => {
    const arrivee = planning({ T1: plan('x......', 6), BF1: plan('.x.....', 7) });
    const ajout = planning({ T1: plan('x.x....', 8), B1n: plan('xx.....', 12) });
    const resultat = ajouterA(arrivee, ajout);
    assert.equal(lu(resultat.aspersion.get('T1')), '(6).(4).... 10', 'lundi garde ses 6 mm ; mercredi reçoit sa part de 4 mm');
    assert.equal(lu(resultat.aspersion.get('BF1')), '.x..... 7');
    assert.equal(lu(resultat.aspersion.get('B1n')), 'xx..... 12');
    assert.equal(lu(ajouterA(arrivee, planning({ T1: plan('x......', 3) })).aspersion.get('T1')), 'x...... 6', 'le même jour : rien ne change');
    assert.equal(lu(ajouterA(planning({ T1: plan('x......', null) }), ajout).aspersion.get('T1')), 'x.x.... —', 'sans total connu, les jours s’ajoutent');
  });
});

describe('la semaine suivante et la reprise automatique, gardées dans l’appareil', () => {
  it('une semaine à venir encore vierge montre en aperçu la reprise de la dernière semaine remplie, sans rien écrire', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI, SEMAINE);
    const suivante = semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT);
    assert.equal(suivante.apercuDe, LUNDI);
    assert.equal(suivante.marque, null);
    assert.equal(lu(suivante.planning.aspersion.get('B1n')), '..xx... 12');
    assert.equal(suivante.lignes.length, 9);
    assert.ok(suivante.lignes.every((l) => l.etat.quoi === 'a-faire'), 'cases décochées');
    assert.equal(planningGarde(magasin, LUNDI_SUIVANT).aspersion.size, 0, 'rien n’est écrit');
    // L'aperçu d'après reprend l'aperçu : la ligne repart au nord.
    const dansDeux = semaineAffichee(magasin, DANS_DEUX_SEMAINES, MAINTENANT);
    assert.equal(dansDeux.apercuDe, LUNDI_SUIVANT);
    assert.equal(lu(dansDeux.planning.aspersion.get('B1n')), 'xx..... 12');
    // Ni la semaine en cours remplie, ni une semaine passée, ni l'option éteinte.
    assert.equal(semaineAffichee(magasin, LUNDI, MAINTENANT).apercuDe, null);
    assert.equal(semaineAffichee(magasin, '2026-12-28', MAINTENANT).apercuDe, '2026-12-21', 'quatre semaines plus loin, toujours en aperçu');
    await magasin.modifier('reglages', CLE_REPRISE_AUTO, false);
    assert.equal(semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT).apercuDe, null);
    assert.equal(semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT).lignes.length, 0, 'éteinte : la semaine arrive vide');
  });

  it('la semaine en cours vierge reprend la dernière remplie ; une semaine passée n’est jamais reprise', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI_AVANT, SEMAINE);
    assert.equal(semaineAffichee(magasin, LUNDI, MAINTENANT).apercuDe, LUNDI_AVANT);
    assert.equal(semaineAffichee(magasin, '2026-11-16', MAINTENANT).apercuDe, null);
  });

  it('le premier changement enregistre l’aperçu, avec sa marque ; une semaine changée à la main reçoit la sienne', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI, SEMAINE);
    await avantDeChangerLePlanning(magasin, LUNDI_SUIVANT, MAINTENANT);
    assert.equal(lu(planningGarde(magasin, LUNDI_SUIVANT).aspersion.get('B1n')), '..xx... 12');
    assert.equal(lu(planningGarde(magasin, LUNDI_SUIVANT)['goutte-a-goutte'].get('T2')), 'x.x.x.. 9');
    assert.deepEqual(magasin.valeur(COLLECTION_SEMAINES, LUNDI_SUIVANT), { reprise: LUNDI });
    const enregistree = semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT);
    assert.equal(enregistree.apercuDe, null);
    assert.deepEqual(enregistree.marque, { reprise: LUNDI });

    await avantDeChangerLePlanning(magasin, LUNDI, MAINTENANT);
    assert.deepEqual(magasin.valeur(COLLECTION_SEMAINES, LUNDI), { reprise: null }, 'faite à la main : jamais reprise, même vidée ensuite');
    await avantDeChangerLePlanning(magasin, LUNDI_SUIVANT, MAINTENANT);
    assert.deepEqual(magasin.valeur(COLLECTION_SEMAINES, LUNDI_SUIVANT), { reprise: LUNDI }, 'une marque reste ce qu’elle est');
  });

  it('cocher une ligne de l’aperçu l’enregistre d’abord ; un geste sur une semaine enregistrée n’écrit rien de plus', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI, SEMAINE);
    const [premiere] = semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT).lignes;
    assert.ok(premiere);
    await cocher(magasin, premiere);
    assert.equal(semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT).apercuDe, null);
    assert.equal(semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT).lignes.find((l) => l.ligne.id === premiere.ligne.id)?.etat.quoi, 'fait');
    const envois = magasin.envoisEnAttente().length;
    await avantUnGeste(magasin, LUNDI_SUIVANT, MAINTENANT);
    assert.equal(magasin.envoisEnAttente().length, envois);
  });

  it('le lundi à 0 h, la semaine qui commence est enregistrée une seule fois', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI, SEMAINE);
    assert.equal(await enregistrerLaSemaineEnCours(magasin, MAINTENANT), false, 'la semaine en cours est déjà remplie');
    assert.equal(await enregistrerLaSemaineEnCours(magasin, LUNDI_SUIVANT_0_H_05), true);
    assert.equal(lu(planningGarde(magasin, LUNDI_SUIVANT).aspersion.get('B1s')), 'xx..... 10', 'la ligne a fini au sud dimanche : la semaine commence au sud');
    assert.deepEqual(magasin.valeur(COLLECTION_SEMAINES, LUNDI_SUIVANT), { reprise: LUNDI });
    assert.equal(await enregistrerLaSemaineEnCours(magasin, LUNDI_SUIVANT_0_H_05), false);
  });

  it('« Vider cette semaine » : l’aperçu est abandonné ; la semaine d’après reprend alors la dernière semaine remplie', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI, SEMAINE);
    await viderLaSemaine(magasin, LUNDI_SUIVANT);
    const videe = semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT);
    assert.equal(videe.apercuDe, null);
    assert.equal(videe.lignes.length, 0);
    assert.deepEqual(videe.marque, { reprise: null });
    assert.equal(semaineAffichee(magasin, DANS_DEUX_SEMAINES, MAINTENANT).apercuDe, LUNDI, 'après une semaine sautée');
  });

  it('« Tout remettre pour la semaine suivante » : « Recopier » sur l’aperçu, puis « Annuler » le rétablit', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI, SEMAINE);
    const preparee = preparerLaRecopie(magasin, LUNDI, true, MAINTENANT);
    assert.equal(preparee.vers, LUNDI_SUIVANT);
    assert.equal(preparee.suivanteRemplie, false, 'un aperçu ne compte pas comme une semaine remplie');
    assert.equal(preparee.recopie.lignes, 9);
    const annulation = await recopierSurLaSuivante(magasin, preparee, false);
    assert.equal(lu(planningGarde(magasin, LUNDI_SUIVANT).aspersion.get('B1n')), 'xx..... 12', 'mêmes jours gardés');
    assert.deepEqual(semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT).marque, { reprise: null }, 'recopiée à la main');
    await annuler(magasin, annulation);
    assert.equal(planningGarde(magasin, LUNDI_SUIVANT).aspersion.size, 0);
    assert.equal(magasin.valeur(COLLECTION_SEMAINES, LUNDI_SUIVANT), undefined);
    assert.equal(semaineAffichee(magasin, LUNDI_SUIVANT, MAINTENANT).apercuDe, LUNDI, 'l’aperçu revient');
  });

  it('sur une semaine déjà remplie : « Remplacer » ou « Ajouter »', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI, SEMAINE);
    await ecrireSemaine(magasin, LUNDI_SUIVANT, planning({ T1: plan('x......', 6), BF1: plan('.x.....', 7) }));
    const preparee = preparerLaRecopie(magasin, LUNDI, false, MAINTENANT);
    assert.equal(preparee.suivanteRemplie, true);
    const avant = await recopierSurLaSuivante(magasin, preparee, true);
    const ajoutee = planningGarde(magasin, LUNDI_SUIVANT);
    assert.equal(lu(ajoutee.aspersion.get('T1')), '(6).(4).... 10');
    assert.equal(lu(ajoutee.aspersion.get('BF1')), '.x..... 7');
    assert.equal(lu(ajoutee.aspersion.get('B1n')), '..xx... 12');
    await annuler(magasin, avant);
    assert.equal(lu(planningGarde(magasin, LUNDI_SUIVANT).aspersion.get('T1')), 'x...... 6');
    assert.equal(planningGarde(magasin, LUNDI_SUIVANT).aspersion.has('B1n'), false);
    await recopierSurLaSuivante(magasin, preparerLaRecopie(magasin, LUNDI, false, MAINTENANT), false);
    assert.equal(planningGarde(magasin, LUNDI_SUIVANT).aspersion.has('BF1'), false, 'remplacée');
    assert.equal(lu(planningGarde(magasin, LUNDI_SUIVANT).aspersion.get('T1')), 'x.x.... 8');
  });

  it('« Reprendre la dernière semaine remplie », utile après une semaine sautée', async () => {
    const magasin = await nouveauMagasin();
    assert.equal(await reprendreLaDerniereRemplie(magasin, LUNDI, MAINTENANT), null, 'aucune semaine remplie');
    await ecrireSemaine(magasin, LUNDI_AVANT, SEMAINE);
    await viderLaSemaine(magasin, LUNDI);
    const reprise = await reprendreLaDerniereRemplie(magasin, LUNDI, MAINTENANT);
    assert.ok(reprise);
    assert.equal(reprise.depuis, LUNDI_AVANT);
    assert.equal(reprise.lignes, 9);
    assert.equal(lu(planningGarde(magasin, LUNDI).aspersion.get('B1s')), 'xx..... 10');
    assert.deepEqual(magasin.valeur(COLLECTION_SEMAINES, LUNDI), { reprise: null });
    await annuler(magasin, reprise.annulation);
    assert.equal(planningGarde(magasin, LUNDI).aspersion.size, 0);
    assert.deepEqual(magasin.valeur(COLLECTION_SEMAINES, LUNDI), { reprise: null }, 'la semaine reste vidée');
  });

  it('« Ligne au nord », puis « Votre ligne est au nord : commencez par B2 nord ? » pour un bloc passé de jour', async () => {
    const magasin = await nouveauMagasin();
    await ecrireSemaine(magasin, LUNDI, planning({ B1n: plan('xx.....', 12), B1s: plan('..xx...', 10), B2n: plan('..x....', 6), B2s: plan('..x....', 6) }));
    assert.deepEqual(Object.fromEntries(ouSontLesLignes(magasin, MAINTENANT)), { B1: 'nord', B2: 'nord' });
    const lignes = semaineAffichee(magasin, LUNDI, MAINTENANT).lignes;
    const trouver = (jour: string, zone: string) => {
      const l = lignes.find((x) => x.ligne.id === id(jour, zone));
      assert.ok(l, `${jour} ${zone}`);
      return l;
    };
    await cocher(magasin, trouver(LUNDI, 'B1n'));
    await cocher(magasin, trouver(MERCREDI, 'B1s'));
    assert.equal(ouSontLesLignes(magasin, MAINTENANT).get('B1'), 'sud');

    const b2Nord = trouver(MERCREDI, 'B2n');
    const b2Sud = trouver(MERCREDI, 'B2s');
    assert.equal(autreMoitieDAbord(magasin, b2Sud.ligne, MAINTENANT), null, 'de nuit, au programmateur');
    await faireDeJour(magasin, b2Nord.ligne, MERCREDI);
    await faireDeJour(magasin, b2Sud.ligne, MERCREDI);
    assert.equal(autreMoitieDAbord(magasin, b2Sud.ligne, MAINTENANT)?.ligne.id, b2Nord.ligne.id);
    assert.equal(autreMoitieDAbord(magasin, b2Nord.ligne, MAINTENANT), null, 'la ligne est déjà au nord');
    await magasin.modifier('reglages', cleDeuxLignes('B2'), true);
    assert.equal(autreMoitieDAbord(magasin, b2Sud.ligne, MAINTENANT), null, 'deux lignes dans ce bloc');
    await magasin.modifier('reglages', cleDeuxLignes('B2'), false);
    await cocher(magasin, semaineAffichee(magasin, LUNDI, MAINTENANT).lignes.find((l) => l.ligne.id === b2Nord.ligne.id) ?? b2Nord);
    assert.equal(autreMoitieDAbord(magasin, b2Sud.ligne, MAINTENANT), null, 'B2 nord est fait');
  });
});
