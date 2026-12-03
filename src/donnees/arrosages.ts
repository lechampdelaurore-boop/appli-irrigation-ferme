/**
 * Les arrosages au minuteur gardés dans l'appareil (src/metier/arrosages.ts ;
 * D-022, D-023) : démarrer, arrêter plus tôt, passer « sans passerelle »
 * quand elle n'est pas installée, et retenir, sur cet appareil seulement, les
 * fins déjà vues. Démarrer écrit une ligne par zone, à la même heure ; elle
 * part au serveur comme toute saisie (§ 7), l'autre appareil voit donc les
 * minuteurs en cours.
 */
import { COLLECTION_ARROSAGES, etatDe, estArrosageValide, jourANoter, vusAGarder, type Alarme, type Arrosage, type ArrosageRange } from '../metier/arrosages.ts';
import type { Facon } from '../metier/reglages.ts';
import type { LecteurDeLignes } from './lignes.ts';
import type { Magasin } from './magasin.ts';

/** Clé d'état de cet appareil : les fins déjà vues (jamais envoyées au serveur). */
const ETAT_FINS_VUES = 'arrosages.fins-vues';

/** Les arrosages gardés dans l'appareil (ou au serveur), avec l'appareil qui a écrit chacun le dernier. */
export function arrosagesGardes(magasin: LecteurDeLignes): ArrosageRange[] {
  return magasin
    .lignes(COLLECTION_ARROSAGES)
    .flatMap((ligne) => (estArrosageValide(ligne.valeur) ? [{ id: ligne.id, arrosage: ligne.valeur, appareil: ligne.appareil }] : []));
}

/** Les réglages gardés, lus comme les règles des arrosages les attendent (src/metier/arrosages.ts). */
export function lecteurDesReglages(magasin: LecteurDeLignes): (cle: string) => unknown {
  return (cle) => magasin.valeur('reglages', cle);
}

/**
 * Ce qu'il faut pour démarrer une zone : les mm et le mm/h sont déjà
 * vérifiés (preparerDepart). `jour` : la ligne d'un jour passé de la
 * semaine pour laquelle l'arrosage compte (D-025).
 */
export type DemandeDeDepart = { zone: string; facon: Facon; mm: number; mmParHeure: number; jour?: string };

/** Démarre des arrosages ensemble, à la même heure (§ 4.2 ter) ; rend ce qui a été gardé. */
export async function demarrerArrosages(
  magasin: Magasin,
  demandes: readonly DemandeDeDepart[],
  alarme: Alarme,
  maintenant: number,
  nouvelIdentifiant: () => string = () => crypto.randomUUID(),
): Promise<ArrosageRange[]> {
  const ranges = demandes.map((demande): ArrosageRange => {
    const arrosage: Arrosage = { zone: demande.zone, facon: demande.facon, mm: demande.mm, mmParHeure: demande.mmParHeure, debut: maintenant, arreteLe: null, alarme };
    const jour = jourANoter(demande.jour, maintenant);
    return { id: nouvelIdentifiant(), arrosage: jour === undefined ? arrosage : { ...arrosage, jour }, appareil: magasin.appareil.id };
  });
  await Promise.all(ranges.map((r) => magasin.modifier(COLLECTION_ARROSAGES, r.id, r.arrosage)));
  return ranges;
}

/**
 * « Arrêter plus tôt » : l'heure de l'arrêt est notée, les mm arrosés s'en
 * calculent (§ 4.2 point 5). Rend l'arrosage arrêté, ou `null` s'il n'était
 * plus en cours (fini juste avant, ou arrêté sur l'autre appareil). Un
 * arrêt n'est jamais noté avant le départ, même si l'horloge de cet appareil
 * retarde sur celle de l'appareil qui a démarré.
 */
export async function arreterPlusTot(magasin: Magasin, id: string, maintenant: number): Promise<Arrosage | null> {
  const range = arrosagesGardes(magasin).find((r) => r.id === id);
  if (!range || etatDe(range.arrosage, maintenant) !== 'en-cours') return null;
  const arrete: Arrosage = { ...range.arrosage, arreteLe: Math.max(maintenant, range.arrosage.debut) };
  await magasin.modifier(COLLECTION_ARROSAGES, id, arrete);
  return arrete;
}

/**
 * La passerelle n'a pas reçu ces minuteurs : elle n'est pas installée sur ce
 * téléphone (Chrome a ouvert la page de secours, D-023). Ils passent « sans
 * passerelle » : l'appli dit de régler l'Horloge à la main, et sonne si elle
 * est ouverte à la fin. Seuls ceux de cet appareil encore en cours changent ;
 * rend ceux qui ont changé.
 */
export async function passerSansPasserelle(magasin: Magasin, ids: readonly string[], maintenant: number): Promise<ArrosageRange[]> {
  const concernes = arrosagesGardes(magasin).filter(
    (r) => ids.includes(r.id) && r.appareil === magasin.appareil.id && r.arrosage.alarme !== 'sans-passerelle' && etatDe(r.arrosage, maintenant) === 'en-cours',
  );
  const changes = concernes.map((r): ArrosageRange => ({ ...r, arrosage: { ...r.arrosage, alarme: 'sans-passerelle' } }));
  await Promise.all(changes.map((r) => magasin.modifier(COLLECTION_ARROSAGES, r.id, r.arrosage)));
  return changes;
}

/** Les fins déjà vues sur cet appareil. */
export function finsVues(magasin: Magasin): Set<string> {
  const vues = magasin.etat(ETAT_FINS_VUES);
  return new Set(Array.isArray(vues) ? vues.filter((id): id is string => typeof id === 'string') : []);
}

/** Retient des fins comme vues ; celles trop anciennes pour être montrées sont oubliées. */
export async function marquerVues(magasin: Magasin, ids: readonly string[], maintenant: number): Promise<void> {
  const vues = finsVues(magasin);
  for (const id of ids) vues.add(id);
  await magasin.ecrireEtat(ETAT_FINS_VUES, vusAGarder(arrosagesGardes(magasin), vues, maintenant));
}
