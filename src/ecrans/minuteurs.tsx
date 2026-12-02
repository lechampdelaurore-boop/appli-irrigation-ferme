/**
 * Les minuteurs en cours, sous la barre du haut des onglets (cahier des
 * charges, § 4.2 points 3 et 4 ; maquette version 17) : pour chaque zone, les
 * mm, l'heure de fin, le temps qui reste à la seconde et la barre
 * d'avancement, et « Arrêter plus tôt » par un appui long, qui prévient aussi
 * la passerelle (D-023). À partir de deux minuteurs, la liste se réduit à une
 * ligne par zone ; « Arrêter un minuteur… » la déplie. Les minuteurs démarrés
 * sur l'autre appareil y sont aussi : les deux appareils voient les mêmes
 * arrosages (§ 7).
 */
import { useContext, useState } from 'preact/hooks';
import { arreterPlusTot, arrosagesGardes } from '../donnees/arrosages.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import { arrosagesEnCours, avancement, ecrireMmDArrosage, ecrireReste, finDe, resteMs, type Alarme, type ArrosageRange } from '../metier/arrosages.ts';
import { ecrireHeure } from '../metier/dates.ts';
import { pluriel } from '../metier/nombres.ts';
import { lienArreter } from '../metier/passerelle.ts';
import { zoneParId } from '../metier/zones.ts';
import { BoutonAppuiLong } from './appui-long.tsx';
import { MontrerFeuilleContexte } from './arrosage.tsx';
import { appelerLaPasserelle, surAndroid } from './passerelle.ts';
import { useTicTac } from './temps-qui-passe.ts';

const nomDe = (r: ArrosageRange) => zoneParId(r.arrosage.zone)?.nom ?? r.arrosage.zone;
const finVers = (r: ArrosageRange) => ecrireHeure(new Date(finDe(r.arrosage)));

/** Ce qui sonnera à la fin, en quelques mots, quand tous les minuteurs en cours sonnent de la même façon (maquette). */
function quiSonne(enCours: readonly ArrosageRange[]): string {
  const alarmes = new Set(enCours.map((r) => r.arrosage.alarme));
  const [seule] = alarmes;
  if (alarmes.size !== 1 || !seule) return '';
  const quand = enCours.length > 1 ? 'à chaque fin' : 'à la fin';
  const textes: Readonly<Record<Alarme, string>> = {
    'sans-passerelle': ' · réglez vous-même l’Horloge du téléphone',
    horloge: ` · l’Horloge du téléphone sonnera ${quand}`,
    passerelle: ` · la passerelle sonnera ${quand}`,
  };
  return textes[seule];
}

function Reste({ r, maintenant }: { r: ArrosageRange; maintenant: number }) {
  return (
    <>
      <span class="pour-lecteur">Il reste </span>
      {ecrireReste(resteMs(r.arrosage, maintenant))}
    </>
  );
}

function Minuteur({ r, maintenant }: { r: ArrosageRange; maintenant: number }) {
  const magasin = useMagasin();
  const montrer = useContext(MontrerFeuilleContexte);
  const nom = nomDe(r);
  const arreter = async () => {
    const arrete = await arreterPlusTot(magasin, r.id, Date.now());
    if (!arrete) return;
    // La passerelle de ce téléphone annule son alarme, ou ouvre l'Horloge pour qu'on y arrête le minuteur.
    const lien = arrete.alarme !== 'sans-passerelle' && surAndroid() ? lienArreter([r.id]) : null;
    montrer({ quoi: 'arrete', arrete: { ...r, arrosage: arrete }, passerelleAppelee: lien !== null });
    if (lien) appelerLaPasserelle(lien);
  };
  return (
    <li class="minuteur">
      <div class="pile-serree">
        <b class="minuteur-nom">{nom}</b>
        <span class="minuteur-detail">{`${ecrireMmDArrosage(r.arrosage.mm)} mm · fin vers ${finVers(r)}`}</span>
      </div>
      <span class="minuteur-reste">
        <Reste r={r} maintenant={maintenant} />
      </span>
      <progress class="minuteur-avancement" max={1} value={avancement(r.arrosage, maintenant)} aria-label={`Avancement de ${nom}`} />
      <div class="minuteur-arret">
        <BoutonAppuiLong libelle="Arrêter plus tôt (appui long)" quandTenu={() => void arreter()} />
      </div>
    </li>
  );
}

export function BandeauDesMinuteurs() {
  const magasin = useMagasin();
  const [deplie, setDeplie] = useState(false);
  const maintenant = Date.now();
  const enCours = arrosagesEnCours(arrosagesGardes(magasin), maintenant);
  useTicTac(enCours.length > 0);
  if (enCours.length === 0) return null;

  const plusieurs = enCours.length > 1;
  const reduit = plusieurs && !deplie;
  return (
    <section class="minuteurs" aria-label="Minuteurs en cours">
      <p class="minuteurs-titre">
        <Icone nom="horloge" petite />
        <span>{`${pluriel(enCours.length, 'minuteur', 'minuteurs')} en cours${quiSonne(enCours)}`}</span>
      </p>
      {reduit ? (
        <>
          <ul class="minuteurs-liste">
            {enCours.map((r) => (
              <li key={r.id} class="minuteur-court">
                <b>{nomDe(r)}</b>
                <span class="minuteur-detail">{`fin ${finVers(r)}`}</span>
                <span class="minuteur-reste">
                  <Reste r={r} maintenant={maintenant} />
                </span>
              </li>
            ))}
          </ul>
          <button type="button" class="bouton contour plein" onClick={() => setDeplie(true)}>
            Arrêter un minuteur…
          </button>
        </>
      ) : (
        <>
          {plusieurs && (
            <button type="button" class="bouton contour plein" onClick={() => setDeplie(false)}>
              Réduire la liste
            </button>
          )}
          <ul class="minuteurs-liste">
            {enCours.map((r) => (
              <Minuteur key={r.id} r={r} maintenant={maintenant} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
