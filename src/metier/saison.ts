/**
 * La saison d'irrigation (cahier des charges, § 4.9 ; maquette version 17 :
 * « Saison 2026 (depuis le 1er avril) » ; D-028) : elle commence le
 * 1er avril. La saison en cours est celle du dernier 1er avril passé : de
 * janvier à mars, c'est encore celle de l'année d'avant. Elle sert de
 * période de départ aux exports tableur et au bilan de saison (D-029).
 */
import { ecrireJourDuMois } from './calendrier.ts';

/** Le jour où commence une saison, mois et jour : le 1er avril. */
const DEBUT_DE_SAISON_MOIS_JOUR = '04-01';

/** L'année de la saison en cours le jour `aujourdHui` (« AAAA-MM-JJ »). */
function anneeDeLaSaison(aujourdHui: string): number {
  const annee = Number(aujourdHui.slice(0, 4));
  return aujourdHui.slice(5) >= DEBUT_DE_SAISON_MOIS_JOUR ? annee : annee - 1;
}

/** Le premier jour de la saison d'une année : « 2026-04-01 ». */
function debutDeLaSaison(annee: number): string {
  return `${String(annee).padStart(4, '0')}-${DEBUT_DE_SAISON_MOIS_JOUR}`;
}

/** La saison en cours, de son 1er avril à aujourd'hui compris. */
export function saisonEnCours(aujourdHui: string): { du: string; au: string } {
  return { du: debutDeLaSaison(anneeDeLaSaison(aujourdHui)), au: aujourdHui };
}

/** « Saison 2026 (depuis le 1er avril) » : la saison en cours, nommée comme dans la maquette. */
export function nomDeLaSaisonEnCours(aujourdHui: string): string {
  const annee = anneeDeLaSaison(aujourdHui);
  return `Saison ${annee} (depuis le ${ecrireJourDuMois(`${debutDeLaSaison(annee)}T00:00`)})`;
}
