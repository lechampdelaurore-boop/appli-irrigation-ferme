/**
 * La fin d'un arrosage, sur l'appareil qui l'a démarré (cahier des charges,
 * § 4.2 points 3, 5 et 6, étage B ; maquette version 17). Allé au bout,
 * l'arrosage est déjà noté fait à son heure de fin, même appli fermée : rien
 * à écrire (src/metier/arrosages.ts). Si l'appli est ouverte à ce moment-là
 * et que la passerelle ne sonne pas, elle sonne : écran rouge, bip en boucle
 * et vibration jusqu'à « Arrêt », jamais d'arrêt tout seul, ni par « retour ».
 * Une fin remarquée plus tard (appli rouverte) est dite sans sonner. Puis, en
 * une touche, la zone suivante : l'autre moitié du bloc, avec la même dose.
 */
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { arrosagesGardes, finsVues, lecteurDesReglages, marquerVues } from '../donnees/arrosages.ts';
import { useMagasin } from '../donnees/contexte.ts';
import { Icone } from '../icones.tsx';
import {
  arrosagesEnCours,
  doitSonner,
  ecrireMmDArrosage,
  finDe,
  finsAMontrer,
  lireDeuxLignes,
  preparerDepart,
  zoneSuivante,
  type ArrosageRange,
  type ZoneSuivante,
} from '../metier/arrosages.ts';
import { ecrireHeure } from '../metier/dates.ts';
import { zoneParId } from '../metier/zones.ts';
import { useDemarrer } from './arrosage.tsx';
import { Feuille } from './feuille.tsx';
import { sonnerie } from './sonnerie.ts';
import { useEcranAllume, useTicTac } from './temps-qui-passe.ts';

const nomDe = (r: ArrosageRange) => zoneParId(r.arrosage.zone)?.nom ?? r.arrosage.zone;

/**
 * L'écran rouge qui sonne (étage B). C'est un dialogue du navigateur : il
 * passe devant tout, même une feuille ouverte. « Retour » et Échap ne
 * l'arrêtent pas ; fermé quand même par le navigateur, il se rouvre.
 */
function AlarmeDeLAppli({ fins, arreter }: { fins: readonly ArrosageRange[]; arreter: (ids: readonly string[]) => void }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const affichee = useRef(true);
  const idTitre = useId();

  useLayoutEffect(() => {
    const element = dialogue.current;
    if (element && !element.open) element.showModal();
    sonnerie.sonner();
    return () => {
      affichee.current = false;
      sonnerie.arreter();
      element?.close();
    };
  }, []);

  const plusieurs = fins.length > 1;
  return (
    <dialog
      ref={dialogue}
      class="alarme"
      role="alertdialog"
      aria-labelledby={idTitre}
      onCancel={(evenement) => evenement.preventDefault()}
      onClose={() => {
        if (affichee.current && dialogue.current && !dialogue.current.open) dialogue.current.showModal();
      }}
    >
      <Icone nom="info" />
      <h2 id={idTitre}>{plusieurs ? 'Arrosages terminés' : 'Arrosage terminé'}</h2>
      <ul class="alarme-liste">
        {fins.map((f) => (
          <li key={f.id}>
            <span class="etire">{`${nomDe(f)} · ${ecrireMmDArrosage(f.arrosage.mm)} mm`}</span>
            {plusieurs && (
              <button type="button" class="bouton" aria-label={`Arrêt : ${nomDe(f)}`} onClick={() => arreter([f.id])}>
                Arrêt
              </button>
            )}
          </li>
        ))}
      </ul>
      <p>{`Ça sonne jusqu’à votre appui. ${plusieurs ? 'Les arrosages sont notés faits.' : 'L’arrosage est noté fait.'}`}</p>
      <button type="button" class="alarme-arret" onClick={() => arreter(fins.map((f) => f.id))}>
        {plusieurs ? 'Arrêter tout' : 'Arrêt'}
      </button>
    </dialog>
  );
}

/** Une fin remarquée après coup : dite sans sonner. */
function FeuilleFin({ fins, voir }: { fins: readonly ArrosageRange[]; voir: () => void }) {
  const plusieurs = fins.length > 1;
  const [seule] = fins;
  const titre = !plusieurs && seule ? `${nomDe(seule)} : arrosage terminé` : 'Arrosages terminés';
  return (
    <Feuille titre={titre} fermer={voir}>
      <ul class="fins">
        {fins.map((f) => (
          <li key={f.id}>
            <b>{nomDe(f)}</b>
            {` · ${ecrireMmDArrosage(f.arrosage.mm)} mm notés, fini à ${ecrireHeure(new Date(finDe(f.arrosage)))}`}
          </li>
        ))}
      </ul>
      <p class="sous">{plusieurs ? 'Les arrosages sont notés faits.' : 'L’arrosage est noté fait.'}</p>
      <button type="button" class="bouton principal grand" onClick={voir}>
        Compris
      </button>
    </Feuille>
  );
}

/** « Zone suivante » : l'autre moitié du bloc, avec la même dose, en une touche (§ 4.2 point 3). */
function FeuilleZoneSuivante({ suivante, fermer }: { suivante: ZoneSuivante; fermer: () => void }) {
  const magasin = useMagasin();
  const demarrer = useDemarrer();
  const [refus, setRefus] = useState<string | null>(null);
  const { zone, mm, deplacer } = suivante;
  const dose = `${ecrireMmDArrosage(mm)} mm (même dose)`;

  const lancer = async () => {
    const enCours = arrosagesEnCours(arrosagesGardes(magasin), Date.now()).map((r) => r.arrosage);
    const depart = preparerDepart(zone, 'aspersion', ecrireMmDArrosage(mm), lecteurDesReglages(magasin), enCours);
    if (!depart.ok) {
      setRefus(depart.message);
      return;
    }
    fermer();
    await demarrer([depart]);
  };

  return (
    <Feuille titre="Zone suivante" fermer={fermer}>
      <div class="bandeau info">
        <Icone nom="deplacer" />
        <p>{deplacer ? `Déplacez le matériel, puis ${zone.nom}, ${dose}.` : `${zone.nom}, ${dose}.`}</p>
      </div>
      {refus && (
        <p class="refus" role="alert">
          {refus}
        </p>
      )}
      <button type="button" class="bouton principal grand" onClick={() => void lancer()}>
        {`Démarrer ${zone.nom}`}
      </button>
      <button type="button" class="bouton contour plein" onClick={fermer}>
        Plus tard
      </button>
    </Feuille>
  );
}

/** Suit les minuteurs de cet appareil, sur tous les écrans : la fin, l'alarme, la zone suivante. */
export function SuiviDesFins() {
  const magasin = useMagasin();
  const [suivante, setSuivante] = useState<ZoneSuivante | null>(null);
  const sonnees = useRef(new Set<string>());
  const maintenant = Date.now();
  const tous = arrosagesGardes(magasin);
  const fins = finsAMontrer(tous, magasin.appareil.id, finsVues(magasin), maintenant);
  const enCoursIci = arrosagesEnCours(tous, maintenant).filter((r) => r.appareil === magasin.appareil.id);
  // Une fin qui a commencé à sonner sonne jusqu'à « Arrêt », si longtemps que ce soit.
  for (const f of fins) if (doitSonner(f.arrosage, maintenant)) sonnees.current.add(f.id);
  const quiSonnent = fins.filter((f) => sonnees.current.has(f.id));
  const calmes = fins.filter((f) => !sonnees.current.has(f.id));

  useTicTac(enCoursIci.length > 0 || fins.length > 0);
  useEcranAllume(quiSonnent.length > 0 || enCoursIci.some((r) => r.arrosage.alarme === 'sans-passerelle'));

  const voir = async (vues: readonly ArrosageRange[]) => {
    const ids = vues.map((f) => f.id);
    for (const id of ids) sonnees.current.delete(id);
    await marquerVues(magasin, ids, Date.now());
    const tous = arrosagesGardes(magasin).map((r) => r.arrosage);
    const deuxLignes = lireDeuxLignes(lecteurDesReglages(magasin));
    const proposees = vues.map((f) => zoneSuivante(f.arrosage, tous, deuxLignes, Date.now())).filter((s) => s !== null);
    const derniere = proposees.at(-1);
    if (derniere) setSuivante(derniere);
  };

  if (quiSonnent.length > 0) {
    return <AlarmeDeLAppli fins={quiSonnent} arreter={(ids) => void voir(quiSonnent.filter((f) => ids.includes(f.id)))} />;
  }
  if (calmes.length > 0) return <FeuilleFin fins={calmes} voir={() => void voir(calmes)} />;
  if (suivante) return <FeuilleZoneSuivante suivante={suivante} fermer={() => setSuivante(null)} />;
  return null;
}
