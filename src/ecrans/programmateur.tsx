/**
 * Le soir au programmateur (cahier des charges, § 4.2 bis ; maquette
 * version 17 ; D-026) : pour l'aspersion des blocs B et BF, pas de minuteur
 * ni d'alarme. Chaque soir, « Ce soir, au programmateur » : les vannes à
 * ouvrir dans l'ordre des zones, la durée à régler pour chacune (mm ÷ mm/h)
 * et le total de la nuit, avec deux avertissements doux, qui ne bloquent
 * rien et ne changent rien : au-delà du repère de durée (6 h par défaut,
 * dans les réglages), et quand le nord et le sud d'un même bloc sont prévus
 * la même nuit. « Faire de jour cette fois » passe une ligne au minuteur.
 * Le lendemain matin, « Cette nuit : fait ? » : « Tout fait comme prévu »
 * en une touche, ou ligne par ligne ; « Pas fait » renvoie la ligne au soir.
 * Aucun lien avec le programmateur lui-même : l'appli dit quoi régler.
 */
import { useId } from 'preact/hooks';
import { lecteurDesReglages } from '../donnees/arrosages.ts';
import { cocher, faireDeJour, pasFaitCetteNuit, toutFaitCommePrevu } from '../donnees/cases.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import { ecrireMmDArrosage, lireDeuxLignes } from '../metier/arrosages.ts';
import { blocsNordEtSud, estReportee, mmADemarrer, totalDeLaNuit, type LigneEtEtat } from '../metier/cases.ts';
import { dureeEnMinutes, ecrireDuree } from '../metier/duree.ts';
import { ecrireNombre, INCONNU } from '../metier/nombres.ts';
import { mmParHeureDe, repereDeNuitHeures } from '../metier/reglages.ts';
import { MINUTES_PAR_HEURE } from '../metier/temps.ts';

const mm = (x: number | null) => (x === null ? INCONNU : ecrireMmDArrosage(x));

/** La durée à régler pour une ligne : ses mm (la part, ou le reste d'une ligne en partie) au mm/h des réglages ; « — » sans lui. */
function useDuree(): (l: LigneEtEtat) => number | null {
  const lire = lecteurDesReglages(useMagasin());
  return (l) => dureeEnMinutes(mmADemarrer(l), mmParHeureDe(l.ligne.zone, l.ligne.facon, lire));
}

/** Une vanne de la liste du soir : son rang, la durée à régler, ses mm, et « Faire de jour cette fois ». */
function VanneDuSoir({ l, rang, minutes, aujourdHui }: { l: LigneEtEtat; rang: number; minutes: number | null; aujourdHui: string }) {
  const magasin = useMagasin();
  const { zone } = l.ligne;
  return (
    <li class="ligne-a-cocher">
      <span class="numero-de-vanne" aria-hidden="true">
        {rang}
      </span>
      <div class="pile-serree">
        <b class="nom-de-ligne">{`Vanne ${zone.nom}`}</b>
        <span class="sous">
          Régler <b class="chiffre-de-ligne">{ecrireDuree(minutes)}</b>
          {` · ${mm(mmADemarrer(l))} mm`}
          {estReportee(l) && (
            <>
              {' · '}
              <b>reportée d’hier</b>
            </>
          )}
        </span>
      </div>
      <div class="actions-de-ligne">
        <button type="button" class="bouton contour" aria-label={`Faire de jour cette fois : ${zone.nom}`} onClick={() => void faireDeJour(magasin, l.ligne, aujourdHui)}>
          Faire de jour cette fois
        </button>
      </div>
    </li>
  );
}

/**
 * « Ce soir, au programmateur » (§ 4.2 bis) : la liste du soir, numérotée
 * dans l'ordre des zones, le total de la nuit et les avertissements doux.
 * Le rappel « Pensez au programmateur ce soir » est une notification : il
 * arrive avec l'étape 8 (D-022).
 */
export function CarteDuSoir({ lignes, aujourdHui }: { lignes: readonly LigneEtEtat[]; aujourdHui: string }) {
  const lire = lecteurDesReglages(useMagasin());
  const duree = useDuree();
  const id = useId();
  const total = totalDeLaNuit(lignes, duree);
  const repere = repereDeNuitHeures(lire);
  const blocs = blocsNordEtSud(lignes, lireDeuxLignes(lire));
  return (
    <section class="bloc" aria-labelledby={id}>
      <h3 id={id} class="titre-avec-icone">
        <Icone nom="lune" />
        Ce soir, au programmateur
      </h3>
      <p class="sous">En fin de journée, ouvrez ces vannes dans cet ordre et réglez le programmateur à l’heure de votre choix. Pas de minuteur ni d’alarme.</p>
      {lignes.length === 0 ? (
        <p class="sous">Rien à programmer ce soir.</p>
      ) : (
        <>
          <ol class="lignes-a-cocher">
            {lignes.map((l, i) => (
              <VanneDuSoir key={l.ligne.id} l={l} rang={i + 1} minutes={duree(l)} aujourdHui={aujourdHui} />
            ))}
          </ol>
          <p class="bandeau info">
            <Icone nom="lune" />
            <span>
              <b>{`Total de la nuit : ${ecrireDuree(total)}`}</b>
              {total === null ? ' : une durée manque (le mm/h des blocs, ou le total de la semaine d’une zone, n’est pas noté).' : ', les vannes passant l’une après l’autre.'}
            </span>
          </p>
          {total !== null && total > repere * MINUTES_PAR_HEURE && (
            <p class="bandeau attention">
              <Icone nom="info" />
              <span>{`C’est plus long que votre repère de ${ecrireNombre(repere, 1)} h. À vous de voir : l’appli ne change rien.`}</span>
            </p>
          )}
          {blocs.map((bloc) => (
            <p key={bloc} class="bandeau attention">
              <Icone nom="deplacer" />
              <span>
                <b>{`${bloc} nord et ${bloc} sud la même nuit.`}</b>
                {' Il n’y a qu’une ligne dans ce bloc : il faudrait la déplacer entre les deux. À vous de voir : l’appli ne change rien.'}
              </span>
            </p>
          ))}
          <p class="sous">Demain matin, l’appli vous demandera « Fait cette nuit ? ».</p>
        </>
      )}
    </section>
  );
}

/**
 * « Cette nuit : fait ? » (§ 4.2 bis) : le lendemain matin, la liste d'hier
 * soir, sans réponse. Cochée, une ligne est arrosée telle que prévue (une
 * ligne en partie se complète jusqu'au prévu) ; « Pas fait » la renvoie
 * dans la liste de ce soir ; « Tout fait comme prévu » coche tout d'une
 * touche. Sans réponse, elle reste à cocher sous son jour.
 */
export function CarteNuitDerniere({ lignes, aujourdHui }: { lignes: readonly LigneEtEtat[]; aujourdHui: string }) {
  const magasin = useMagasin();
  const duree = useDuree();
  const id = useId();
  return (
    <section class="bloc sur-deux-colonnes nuit-derniere" aria-labelledby={id}>
      <h3 id={id} class="titre-avec-icone">
        <Icone nom="lune" />
        Cette nuit : fait ?
      </h3>
      <p class="sous">Programmé hier soir. Cochez ce qui a été arrosé, ou « Tout fait comme prévu ». Si une zone n’a pas été arrosée, touchez « Pas fait » : elle revient ce soir.</p>
      <ul class="lignes-a-cocher">
        {lignes.map((l) => {
          const { zone } = l.ligne;
          const reportee = estReportee(l);
          const nom = `${zone.nom}${reportee ? ', reportée' : ''}`;
          return (
            <li key={l.ligne.id} class="ligne-a-cocher">
              <button type="button" class="case-fait" role="checkbox" aria-checked="false" aria-label={`Fait cette nuit : ${nom}`} onClick={() => void cocher(magasin, l)} />
              <div class="pile-serree">
                <b class="nom-de-ligne">{zone.nom}</b>
                <span class="sous">
                  <b class="chiffre-de-ligne">{`${mm(mmADemarrer(l))} mm · ${ecrireDuree(duree(l))}`}</b>
                  {` réglées${reportee ? ' · reportée' : ''}`}
                </span>
              </div>
              <button type="button" class="bouton contour" aria-label={`Pas fait : ${nom}`} onClick={() => void pasFaitCetteNuit(magasin, l.ligne, aujourdHui)}>
                Pas fait
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" class="bouton principal grand" onClick={() => void toutFaitCommePrevu(magasin, lignes)}>
        Tout fait comme prévu
      </button>
    </section>
  );
}
