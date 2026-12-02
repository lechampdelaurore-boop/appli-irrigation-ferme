/**
 * Le fichier de sauvegarde (cahier des charges, § 4.9 et § 7 quater) :
 * « Exporter toutes mes données » et « Importer un fichier de données ».
 * Un fichier relu est vérifié ligne par ligne ; l'import remplace toutes les
 * données, d'un coup, sur cet appareil puis, par la synchronisation, sur
 * l'autre.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Ligne, NomAppareil } from '../src/donnees/lignes.ts';
import { Magasin, persistanceEnMemoire, type Lot, type Persistance } from '../src/donnees/magasin.ts';
import { ecrireSauvegarde, issueDeLImport, lireSauvegarde, MESSAGES_DE_REFUS, nomDuFichier, TAILLE_MAX_OCTETS } from '../src/donnees/sauvegarde.ts';
import { Synchro, type EtatSynchro } from '../src/donnees/synchro.ts';
import { transportHttp } from '../src/donnees/transport.ts';
import { cleMmParHeure, cleSurface, MATERIELS } from '../src/metier/reglages.ts';
import { MILLISECONDES_PAR_MINUTE } from '../src/metier/temps.ts';
import { ZONES } from '../src/metier/zones.ts';
import { serveurDeTest } from './ferme-de-test.ts';

const MAINTENANT = Date.UTC(2026, 11, 2, 7, 0);
const TELEPHONE = '6f1c1b5e-2d7a-4c3b-9a51-0d8e2f4b7a10';
const ORDINATEUR = 'a9e3d0c4-5b6f-4e1a-8c2d-3f4e5a6b7c8d';
const MM_H_BLOCS = cleMmParHeure(MATERIELS[0]!);
const MM_H_GOUTTE = cleMmParHeure(MATERIELS.at(-1)!);
const SURFACE_B1N = cleSurface(ZONES[0]!);

function ligne(id: string, valeur: number | null, modifs: Partial<Ligne> = {}): Ligne {
  return { collection: 'reglages', id, valeur, efface: valeur === null, modifieLe: MAINTENANT, appareil: TELEPHONE, appareilNom: 'téléphone', ...modifs };
}

/** Une mémoire d'appareil qui compte ses écritures. */
function persistanceComptee(depart?: Ligne[]): Persistance & { ecritures: Lot[] } {
  const memoire = persistanceEnMemoire({ lignes: depart });
  const ecritures: Lot[] = [];
  return {
    ecritures,
    charger: () => memoire.charger(),
    ecrire: async (lot) => {
      ecritures.push(lot);
      await memoire.ecrire(lot);
    },
  };
}

function fichierAvec(modifs: Record<string, unknown>): string {
  return JSON.stringify({ format: 'irrigation-ferme', version: 1, exporteeLe: '2026-12-02T07:00:00.000Z', appareil: 'téléphone', lignes: [], ...modifs });
}

describe('le fichier exporté', () => {
  it('porte la date du jour à Paris dans son nom', () => {
    assert.equal(nomDuFichier(new Date(Date.UTC(2026, 11, 1, 23, 30))), 'irrigation-ferme-2026-12-02.json');
  });

  it('contient toutes les données en place, se relit telles quelles, sans les effacements', () => {
    const lignes = [ligne(MM_H_BLOCS, 6.5), ligne(SURFACE_B1N, 110, { appareilNom: 'ordinateur', appareil: ORDINATEUR }), ligne(MM_H_GOUTTE, null)];
    const texte = ecrireSauvegarde(lignes, MAINTENANT, 'téléphone');
    const brut = JSON.parse(texte) as { format: string; version: number; exporteeLe: string; appareil: string; lignes: unknown[] };
    assert.deepEqual([brut.format, brut.version, brut.exporteeLe, brut.appareil, brut.lignes.length], ['irrigation-ferme', 1, '2026-12-02T07:00:00.000Z', 'téléphone', 2]);
    assert.match(texte, /\n {2}"format": "irrigation-ferme",\n/, 'lisible par un humain');
    assert.deepEqual(lireSauvegarde(texte), {
      ok: true,
      sauvegarde: {
        exporteeLe: MAINTENANT,
        appareilNom: 'téléphone',
        lignes: [
          { collection: 'reglages', id: MM_H_BLOCS, valeur: 6.5 },
          { collection: 'reglages', id: SURFACE_B1N, valeur: 110 },
        ],
      },
    });
  });
});

describe('un fichier relu est vérifié, et refusé tout entier au moindre doute', () => {
  const refus = (texte: string) => {
    const lecture = lireSauvegarde(texte);
    return lecture.ok ? 'accepté' : lecture.refus;
  };

  it('autre chose qu’une sauvegarde de l’appli', () => {
    assert.equal(refus('pas du JSON'), 'autre-fichier');
    assert.equal(refus('[]'), 'autre-fichier');
    assert.equal(refus('{"lignes":[]}'), 'autre-fichier');
    assert.equal(refus(fichierAvec({ format: 'module-irrigation' })), 'autre-fichier');
  });

  it('une sauvegarde d’une version plus récente de l’appli', () => {
    assert.equal(refus(fichierAvec({ version: 2 })), 'version');
  });

  it('une sauvegarde abîmée : forme, date, appareil, donnée invalide ou en double', () => {
    assert.equal(refus(fichierAvec({ version: '1' })), 'abime');
    assert.equal(refus(fichierAvec({ exporteeLe: 'hier' })), 'abime');
    assert.equal(refus(fichierAvec({ appareil: 'tablette' })), 'abime');
    assert.equal(refus(fichierAvec({ lignes: 'aucune' })), 'abime');
    assert.equal(refus(fichierAvec({ lignes: [ligne(MM_H_BLOCS, 0)] })), 'abime', 'mm/h nul');
    assert.equal(refus(fichierAvec({ lignes: [{ ...ligne(MM_H_BLOCS, 6), collection: 'inconnue' }] })), 'abime');
    assert.equal(refus(fichierAvec({ lignes: [ligne(MM_H_BLOCS, 6), ligne(MM_H_BLOCS, 7)] })), 'abime', 'en double');
  });

  it('un fichier bien trop gros', () => {
    assert.equal(refus(' '.repeat(TAILLE_MAX_OCTETS + 1)), 'trop-gros');
  });

  it('chaque refus se dit en clair, et dit que rien n’a changé', () => {
    for (const message of Object.values(MESSAGES_DE_REFUS)) assert.match(message, /Rien n’a été changé\.$/);
  });

  it('une heure d’origine dans l’avenir ne gêne pas : elle ne compte plus', () => {
    assert.equal(refus(fichierAvec({ lignes: [ligne(MM_H_BLOCS, 6, { modifieLe: MAINTENANT * 2 })] })), 'accepté');
  });
});

describe('l’import remplace toutes les données, d’un coup', () => {
  it('chaque donnée du fichier devient une saisie de cet appareil ; ce qui n’y est pas est effacé', async () => {
    const persistance = persistanceComptee([ligne(MM_H_BLOCS, 7, { modifieLe: MAINTENANT + MILLISECONDES_PAR_MINUTE }), ligne(SURFACE_B1N, 110)]);
    const magasin = await Magasin.ouvrir(persistance, 'ordinateur', { horloge: () => MAINTENANT, nouvelIdentifiant: () => ORDINATEUR });
    const avant = { version: magasin.version, saisies: magasin.saisies, ecritures: persistance.ecritures.length };

    const faites = await magasin.remplacerTout([
      { collection: 'reglages', id: MM_H_BLOCS, valeur: 6 },
      { collection: 'reglages', id: MM_H_GOUTTE, valeur: 2 },
    ]);

    assert.equal(faites, 3);
    assert.equal(magasin.valeur('reglages', MM_H_BLOCS), 6);
    assert.equal(magasin.valeur('reglages', MM_H_GOUTTE), 2);
    assert.equal(magasin.valeur('reglages', SURFACE_B1N), undefined, 'absente du fichier : effacée');
    const blocs = magasin.ligne('reglages', MM_H_BLOCS);
    assert.equal(blocs?.appareil, ORDINATEUR);
    assert.ok((blocs?.modifieLe ?? 0) > MAINTENANT + MILLISECONDES_PAR_MINUTE, 'plus récente que la donnée remplacée, même si l’horloge est en retard');
    assert.deepEqual(magasin.envoisEnAttente().map((l) => l.id).sort(), [MM_H_BLOCS, MM_H_GOUTTE, SURFACE_B1N].sort(), 'tout part au serveur');
    assert.equal(persistance.ecritures.length, avant.ecritures + 1, 'une seule écriture : tout ou rien');
    assert.equal(magasin.saisies, avant.saisies + 1, 'un seul envoi, après l’import');
    assert.ok(magasin.version > avant.version, 'l’écran se redessine');
  });

  it('une donnée refusée : rien n’est changé ni écrit', async () => {
    const persistance = persistanceComptee([ligne(MM_H_BLOCS, 7)]);
    const magasin = await Magasin.ouvrir(persistance, 'téléphone', { horloge: () => MAINTENANT, nouvelIdentifiant: () => TELEPHONE });
    const ecritures = persistance.ecritures.length;
    await assert.rejects(magasin.remplacerTout([{ collection: 'reglages', id: MM_H_BLOCS, valeur: -1 }]), /Donnée refusée/);
    assert.equal(magasin.valeur('reglages', MM_H_BLOCS), 7);
    assert.deepEqual(magasin.envoisEnAttente(), []);
    assert.equal(persistance.ecritures.length, ecritures);
  });
});

describe('l’import vaut pour le téléphone et l’ordinateur', () => {
  async function appareil(nom: NomAppareil, id: string, recuperer: typeof fetch, horloge: () => number) {
    const magasin = await Magasin.ouvrir(persistanceEnMemoire(), nom, { horloge, nouvelIdentifiant: () => id });
    return { magasin, synchro: new Synchro(magasin, transportHttp(recuperer), horloge) };
  }

  it('le fichier du téléphone, importé sur l’ordinateur, remet les deux appareils comme dans le fichier', async () => {
    let maintenant = MAINTENANT;
    const horloge = () => maintenant;
    const { recuperer } = serveurDeTest({ horloge });
    const telephone = await appareil('téléphone', TELEPHONE, recuperer, horloge);
    const ordinateur = await appareil('ordinateur', ORDINATEUR, recuperer, horloge);
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 6);
    await telephone.synchro.synchroniser();
    const fichier = ecrireSauvegarde(telephone.magasin.toutesLesLignes(), maintenant, 'téléphone');

    // Plus tard, des changements sur les deux appareils…
    maintenant += MILLISECONDES_PAR_MINUTE;
    await telephone.magasin.modifier('reglages', MM_H_BLOCS, 8);
    await telephone.magasin.modifier('reglages', MM_H_GOUTTE, 3);
    await telephone.synchro.synchroniser();
    await ordinateur.synchro.synchroniser();
    assert.equal(ordinateur.magasin.valeur('reglages', MM_H_BLOCS), 8);

    // … puis l'ordinateur importe le fichier.
    maintenant += MILLISECONDES_PAR_MINUTE;
    const lecture = lireSauvegarde(fichier);
    assert.ok(lecture.ok);
    await ordinateur.magasin.remplacerTout(lecture.sauvegarde.lignes);
    await ordinateur.synchro.synchroniser();
    await telephone.synchro.synchroniser();

    for (const { magasin } of [ordinateur, telephone]) {
      assert.equal(magasin.valeur('reglages', MM_H_BLOCS), 6);
      assert.equal(magasin.valeur('reglages', MM_H_GOUTTE), undefined, 'noté après l’export : effacé');
      assert.deepEqual(magasin.envoisEnAttente(), []);
    }
    assert.deepEqual(
      telephone.synchro.remplacements.map((r) => [r.id, r.appareilNom]).sort(),
      [
        [MM_H_BLOCS, 'ordinateur'],
        [MM_H_GOUTTE, 'ordinateur'],
      ].sort(),
      'le téléphone dit que ses saisies ont été remplacées sur l’ordinateur',
    );
  });
});

describe('l’import attend d’avoir tout reçu du serveur', () => {
  it('il remplace après un échange abouti, ou quand le serveur n’est pas encore en service', () => {
    assert.equal(issueDeLImport('a-jour').remplacer, true);
    assert.match(issueDeLImport('a-jour').message, /l’autre appareil suivra\.$/);
    assert.equal(issueDeLImport('serveur-absent').remplacer, true);
    assert.match(issueDeLImport('serveur-absent').message, /^C’est fait : les données de cet appareil sont celles du fichier\./);
  });

  it('sinon il ne change rien, et dit quoi faire', () => {
    const attentes: EtatSynchro[] = ['hors-reseau', 'connexion', 'erreur', 'jamais', 'en-cours'];
    for (const etat of attentes) {
      const issue = issueDeLImport(etat);
      assert.equal(issue.remplacer, false, etat);
      assert.match(issue.message, /Rien n’a été changé\.$/, etat);
    }
    assert.match(issueDeLImport('hors-reseau').message, /^Hors réseau : l’import attend le retour du réseau/);
    assert.match(issueDeLImport('connexion').message, /^Connexion expirée : reconnectez-vous/);
  });
});
