/**
 * La carte « Sauvegarde automatique » des réglages (maquette version 17 ;
 * cahier des charges, § 4.9 ; D-040) : la dernière copie faite par le
 * serveur, « Sauvegarder maintenant », et les copies gardées, chacune avec
 * « Restaurer cette copie », après confirmation dans une feuille.
 */
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { useMagasin, useSynchro } from '../donnees/contexte.ts';
import { avecLaNouvelle, ECHECS_DES_COPIES, lireLesCopies, raisonDeLEchec, restaurerLaCopie, sauvegarderMaintenant, type Copie } from '../donnees/copies.ts';
import { transportDesCopies } from '../donnees/transport.ts';
import { Icone } from '../icones.tsx';
import { COPIES_GARDEES } from '../metier/copies.ts';
import { capitale, ecrireHeure, ecrireJour } from '../metier/dates.ts';
import { Feuille } from './feuille.tsx';

const TRANSPORT = transportDesCopies();

type Liste = { quoi: 'lecture' } | { quoi: 'lue'; copies: Copie[] } | { quoi: 'echec'; message: string };

type Action = { quoi: 'repos'; message?: string } | { quoi: 'sauvegarde' } | { quoi: 'confirmation'; copie: Copie } | { quoi: 'restauration' };

/** « jeudi 3 décembre » */
function jourDeLaCopie(copie: Copie): string {
  return ecrireJour(new Date(copie.faiteLe));
}

/** « 23 h 10 » */
function heureDeLaCopie(copie: Copie): string {
  return ecrireHeure(new Date(copie.faiteLe));
}

/** « jeudi 3 décembre à 23 h 10 » */
function quandDeLaCopie(copie: Copie): string {
  return `${jourDeLaCopie(copie)} à ${heureDeLaCopie(copie)}`;
}

export function CarteSauvegardeAutomatique() {
  const magasin = useMagasin();
  const synchro = useSynchro();
  const idListe = useId();
  const [liste, setListe] = useState<Liste>({ quoi: 'lecture' });
  const [action, setAction] = useState<Action>({ quoi: 'repos' });
  const [ouverte, setOuverte] = useState(false);
  /** Le numéro de la copie faite par « Sauvegarder maintenant » sur cet écran : « à l'instant ». */
  const [faiteALInstant, setFaiteALInstant] = useState<number | null>(null);
  /** Chaque lecture de la liste a son numéro : seule la plus récente compte. */
  const lectures = useRef(0);

  // Relue après chaque échange avec le serveur : la copie de la semaine se fait au premier échange qui la trouve due.
  const dernierEchange = synchro.dernierEchange;
  useEffect(() => {
    lectures.current += 1;
    const lecture = lectures.current;
    lireLesCopies(TRANSPORT).then(
      (copies) => lecture === lectures.current && setListe({ quoi: 'lue', copies }),
      (erreur: unknown) => lecture === lectures.current && setListe({ quoi: 'echec', message: ECHECS_DES_COPIES[raisonDeLEchec(erreur)] }),
    );
    return () => {
      lectures.current += 1;
    };
  }, [dernierEchange]);

  /** L'échange qui précède une copie ou sa remise en place : son état une fois fini. */
  async function synchroniser() {
    await synchro.synchroniser();
    return synchro.etat;
  }

  async function sauvegarder() {
    setAction({ quoi: 'sauvegarde' });
    const demande = await sauvegarderMaintenant(TRANSPORT, synchroniser);
    if (!demande.ok) {
      setAction({ quoi: 'repos', message: demande.message });
      return;
    }
    const { copie, nouvelle } = demande;
    // Une lecture de la liste partie avant la copie ne la contient peut-être pas : elle ne compte plus.
    lectures.current += 1;
    setListe((avant) => ({ quoi: 'lue', copies: avecLaNouvelle(avant.quoi === 'lue' ? avant.copies : [], copie) }));
    if (nouvelle) setFaiteALInstant(copie.numero);
    setAction({
      quoi: 'repos',
      message: nouvelle
        ? `Copie faite. Les ${COPIES_GARDEES} dernières sont gardées.`
        : `Rien n’a changé depuis la dernière copie, du ${quandDeLaCopie(copie)} : elle garde déjà vos données actuelles.`,
    });
  }

  async function restaurer(copie: Copie) {
    setAction({ quoi: 'restauration' });
    // L'échange d'abord reçoit ce que l'autre appareil a noté : tout sera remplacé.
    const message = await restaurerLaCopie(TRANSPORT, copie, { synchroniser, remplacerTout: (lignes) => magasin.remplacerTout(lignes) });
    setAction({ quoi: 'repos', message });
  }

  const occupee = action.quoi === 'sauvegarde' || action.quoi === 'restauration';
  const copies = liste.quoi === 'lue' ? liste.copies : [];
  const derniere = copies[0];

  return (
    <section class="bloc" aria-labelledby="titre-sauvegarde-automatique">
      <h2 id="titre-sauvegarde-automatique">Sauvegarde automatique</h2>
      <p class="sous">{`Une fois par semaine, l’appli copie toutes vos données sur votre compte Cloudflare (gratuit) et garde les ${COPIES_GARDEES} dernières copies.`}</p>
      {liste.quoi === 'lecture' && <p class="sous">Lecture des copies sur le serveur…</p>}
      {liste.quoi === 'echec' && <p>{liste.message}</p>}
      {liste.quoi === 'lue' && !derniere && <p>Aucune copie pour l’instant : la première se fait au prochain échange avec le serveur, ou tout de suite avec « Sauvegarder maintenant ».</p>}
      {derniere && (
        <div class="bandeau fait">
          <Icone nom="coche" />
          <p>
            {'Dernière copie : '}
            <b>{derniere.numero === faiteALInstant ? `${jourDeLaCopie(derniere)}, à l’instant` : quandDeLaCopie(derniere)}</b>
          </p>
        </div>
      )}
      <button type="button" class="bouton plein" disabled={occupee} onClick={() => void sauvegarder()}>
        Sauvegarder maintenant
      </button>
      {copies.length > 0 && (
        <>
          <button type="button" class="replie" aria-expanded={ouverte} aria-controls={idListe} onClick={() => setOuverte(!ouverte)}>
            <span>{copies.length === 1 ? 'La copie gardée' : `Les ${copies.length} copies gardées`}</span>
            <Icone nom="ouvrir" />
          </button>
          {ouverte && (
            <div id={idListe}>
              {copies.map((copie) => (
                <div key={copie.numero} class="copie-gardee">
                  <div class="pile-serree">
                    <b>{capitale(jourDeLaCopie(copie))}</b>
                    <span class="sous">{`à ${heureDeLaCopie(copie)}`}</span>
                  </div>
                  <button type="button" class="bouton contour" disabled={occupee} onClick={() => setAction({ quoi: 'confirmation', copie })}>
                    Restaurer cette copie
                    <span class="pour-lecteur">{` du ${quandDeLaCopie(copie)}`}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {action.quoi === 'sauvegarde' && <p role="status">Copie en cours…</p>}
      {action.quoi === 'restauration' && <p role="status">Restauration en cours…</p>}
      {action.quoi === 'repos' && action.message && <p role="status">{action.message}</p>}
      {action.quoi === 'confirmation' && (
        <Feuille titre={`Restaurer la copie du ${quandDeLaCopie(action.copie)} ?`} fermer={() => setAction({ quoi: 'repos', message: 'Restauration annulée : rien n’a été changé.' })}>
          <p class="sous">Toutes vos données actuelles seront remplacées par cette copie. Faites d’abord « Sauvegarder maintenant » si vous voulez garder l’état actuel.</p>
          <button type="button" class="bouton danger grand" onClick={() => void restaurer(action.copie)}>
            Restaurer cette copie
          </button>
          <button type="button" class="bouton contour plein" onClick={() => setAction({ quoi: 'repos', message: 'Restauration annulée : rien n’a été changé.' })}>
            Annuler
          </button>
        </Feuille>
      )}
    </section>
  );
}
