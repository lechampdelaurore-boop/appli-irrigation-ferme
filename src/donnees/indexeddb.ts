/**
 * La mémoire durable de l'appareil : IndexedDB, la base intégrée au
 * navigateur, qui garde les données quand la page se ferme, sans réseau.
 * Trois rangements : les lignes, les saisies en attente d'envoi, et l'état
 * de l'appli sur cet appareil (son identifiant, par exemple).
 */
import type { Json, Ligne } from './lignes.ts';
import type { Contenu, Lot, Persistance } from './magasin.ts';

const NOM_DE_LA_BASE = 'irrigation-ferme';
const VERSION_DE_LA_BASE = 1;
const LIGNES = 'lignes';
const ENVOIS = 'envois';
const ETAT = 'etat';
const CLE_DE_LIGNE = ['collection', 'id'];

function resultat<T>(demande: IDBRequest<T>): Promise<T> {
  return new Promise((ok, echec) => {
    demande.onsuccess = () => ok(demande.result);
    demande.onerror = () => echec(demande.error ?? new Error('Lecture refusée par la base de l’appareil'));
  });
}

function terminee(transaction: IDBTransaction): Promise<void> {
  return new Promise((ok, echec) => {
    transaction.oncomplete = () => ok();
    transaction.onerror = () => echec(transaction.error ?? new Error('Écriture refusée par la base de l’appareil'));
    transaction.onabort = () => echec(transaction.error ?? new Error('Écriture annulée par la base de l’appareil'));
  });
}

function persistance(base: IDBDatabase): Persistance {
  // Une autre page de l'appli ouverte avec une version plus récente de la base : on la laisse passer.
  base.onversionchange = () => base.close();
  return {
    async charger(): Promise<Contenu> {
      const transaction = base.transaction([LIGNES, ENVOIS, ETAT], 'readonly');
      const [lignes, envois, cles, valeurs] = await Promise.all([
        resultat(transaction.objectStore(LIGNES).getAll() as IDBRequest<Ligne[]>),
        resultat(transaction.objectStore(ENVOIS).getAll() as IDBRequest<Ligne[]>),
        resultat(transaction.objectStore(ETAT).getAllKeys()),
        resultat(transaction.objectStore(ETAT).getAll() as IDBRequest<Json[]>),
      ]);
      return { lignes, envois, etat: cles.map((cle, i) => [String(cle), valeurs[i] ?? null]) };
    },
    async ecrire(lot: Lot): Promise<void> {
      const transaction = base.transaction([LIGNES, ENVOIS, ETAT], 'readwrite');
      const fin = terminee(transaction);
      for (const ligne of lot.lignes ?? []) transaction.objectStore(LIGNES).put(ligne);
      for (const ligne of lot.envois ?? []) transaction.objectStore(ENVOIS).put(ligne);
      for (const { collection, id } of lot.envoisRetires ?? []) transaction.objectStore(ENVOIS).delete([collection, id]);
      for (const [cle, valeur] of Object.entries(lot.etat ?? {})) transaction.objectStore(ETAT).put(valeur, cle);
      await fin;
    },
  };
}

/** Ouvre (ou crée) la base de l'appareil. */
export function ouvrirIndexedDB(): Promise<Persistance> {
  return new Promise((ok, echec) => {
    const demande = indexedDB.open(NOM_DE_LA_BASE, VERSION_DE_LA_BASE);
    demande.onupgradeneeded = () => {
      const base = demande.result;
      base.createObjectStore(LIGNES, { keyPath: CLE_DE_LIGNE });
      base.createObjectStore(ENVOIS, { keyPath: CLE_DE_LIGNE });
      base.createObjectStore(ETAT);
    };
    demande.onsuccess = () => ok(persistance(demande.result));
    demande.onerror = () => echec(demande.error ?? new Error('Base de l’appareil inaccessible'));
    demande.onblocked = () => echec(new Error('Base de l’appareil bloquée par une autre page de l’appli'));
  });
}
