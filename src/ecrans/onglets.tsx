/**
 * L'onglet Semaine (cahier des charges, § 6). Le planning arrive avec son
 * étape (docs/ROADMAP.md, étape 7) : en attendant, l'onglet dit en une
 * phrase ce qu'il montrera, sans rien inventer, et liste les arrosages au
 * minuteur du jour, notés hors planning (§ 4.2 point 5). Les onglets Météo
 * et Compteurs ont leur propre fichier (meteo.tsx, compteurs.tsx).
 */
import { arrosagesGardes } from '../donnees/arrosages.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { arrosagesDuJour, ecrireMmDArrosage, etatDe, finDe, mmArroses, nomDeLaFacon, type ArrosageRange } from '../metier/arrosages.ts';
import { ecrireHeure, jourEnChiffres } from '../metier/dates.ts';
import { zoneParId } from '../metier/zones.ts';
import { useTicTac } from './temps-qui-passe.ts';

/** « 10 mm · en cours, fin vers 15 h 42 », « 10 mm notés · fini à 15 h 42 », « 3,4 mm notés sur 10 · arrêté à 15 h 10 » */
function ceQuiEstNote(r: ArrosageRange, maintenant: number): string {
  const { arrosage } = r;
  const heure = (ms: number) => ecrireHeure(new Date(ms));
  const etat = etatDe(arrosage, maintenant);
  if (etat === 'en-cours') return `${ecrireMmDArrosage(arrosage.mm)} mm · en cours, fin vers ${heure(finDe(arrosage))}`;
  const notes = ecrireMmDArrosage(mmArroses(arrosage, maintenant) ?? 0);
  if (etat === 'fini') return `${notes} mm notés · fini à ${heure(finDe(arrosage))}`;
  return `${notes} mm notés sur ${ecrireMmDArrosage(arrosage.mm)} · arrêté à ${heure(arrosage.arreteLe ?? maintenant)}`;
}

function ArrosagesDuJour() {
  const magasin = useMagasin();
  const maintenant = Date.now();
  const duJour = arrosagesDuJour(arrosagesGardes(magasin), jourEnChiffres(new Date(maintenant)));
  useTicTac(duJour.some((r) => etatDe(r.arrosage, maintenant) === 'en-cours'));
  return (
    <section class="bloc">
      <h2>Arrosages d’aujourd’hui</h2>
      {duJour.length === 0 ? (
        <p class="sous">Aucun pour l’instant. Les arrosages lancés par « Irriguer maintenant » sont notés ici, hors planning.</p>
      ) : (
        <ul class="arrosages-du-jour">
          {duJour.map((r) => (
            <li key={r.id}>
              <b>{zoneParId(r.arrosage.zone)?.nom ?? r.arrosage.zone}</b>
              {` · ${nomDeLaFacon(r.arrosage.facon)} · ${ceQuiEstNote(r, maintenant)}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EcranSemaine() {
  return (
    <>
      <h1 class="titre-page">Semaine</h1>
      <section class="bloc">
        <p>Bientôt ici : le planning de la semaine, en deux listes (aspersion et goutte-à-goutte), avec les cases « fait ».</p>
      </section>
      <ArrosagesDuJour />
    </>
  );
}
