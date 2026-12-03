/**
 * La fin d'un arrosage, sur l'appareil qui l'a démarré (cahier des charges,
 * § 4.2 points 3, 5 et 6, étage B ; maquette version 17). Allé au bout,
 * l'arrosage est déjà noté fait à son heure de fin, même appli fermée : rien
 * à écrire (src/metier/arrosages.ts). Si l'appli est ouverte à ce moment-là
 * et que la passerelle ne sonne pas, elle sonne : écran rouge, bip en boucle
 * et vibration jusqu'à « Arrêt », jamais d'arrêt tout seul, ni par « retour ».
 * Une fin remarquée plus tard (appli rouverte) est dite sans sonner. Puis,
 * pour un arrosage hors planning d'une zone prévue un autre jour, l'appli
 * propose de cocher ce jour-là (§ 4.4) ; enfin, en une touche, la zone
 * suivante : l'autre moitié du bloc, ou la zone suivante du planning du jour
 * (D-022, D-025).
 */
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { arrosagesGardes, finsVues, lecteurDesReglages, marquerVues } from '../donnees/arrosages.ts';
import { cocherUnAutreJour } from '../donnees/cases.ts';
import { lignesDeLaSemaine } from '../donnees/semaines.ts';
import { useMagasin } from '../donnees/contexte.ts';
import type { Magasin } from '../donnees/magasin.ts';
import { Icone } from '../icones.tsx';
import {
  arrosagesEnCours,
  doitSonner,
  ecrireMmDArrosage,
  finDe,
  finsAMontrer,
  jourDeLArrosage,
  lireDeuxLignes,
  preparerDepart,
  zoneSuivante,
  type ArrosageRange,
} from '../metier/arrosages.ts';
import { ecrireJourEtDate, lundiDe } from '../metier/calendrier.ts';
import { ligneDUnAutreJour, zoneSuivanteDuPlanning, type Ligne, type Suivante } from '../metier/cases.ts';
import { ecrireHeure, jourEnChiffres } from '../metier/dates.ts';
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

/**
 * « B1 nord était prévue mercredi 2 décembre » : arrosée aujourd'hui hors
 * planning, la zone a une ligne un autre jour de la semaine ; l'appli
 * propose de la cocher, pour ne pas arroser deux fois (§ 4.4, maquette).
 */
function FeuilleAutreJour({ fini, ligne, fermer }: { fini: ArrosageRange; ligne: Ligne; fermer: () => void }) {
  const magasin = useMagasin();
  const jour = ecrireJourEtDate(ligne.jour);
  return (
    <Feuille titre={`${ligne.zone.nom} était prévue ${jour}`} fermer={fermer}>
      <p class="sous">{`Vous venez de l’arroser aujourd’hui (${ecrireMmDArrosage(fini.arrosage.mm)} mm, notés « hors planning »). Cocher la ligne de ${jour}, pour ne pas l’arroser deux fois ?`}</p>
      <button
        type="button"
        class="bouton principal grand"
        onClick={() => {
          fermer();
          void cocherUnAutreJour(magasin, ligne, jourDeLArrosage(fini.arrosage));
        }}
      >
        {`Cocher la ligne de ${jour}`}
      </button>
      <button type="button" class="bouton contour plein" onClick={fermer}>
        {`Non, garder ${jour}`}
      </button>
    </Feuille>
  );
}

/**
 * « Zone suivante » (§ 4.2 point 3) : l'autre moitié du bloc, avec la même
 * dose ; « Zone suivante du jour » : la zone suivante du planning du jour,
 * avec sa dose prévue. En une touche.
 */
function FeuilleZoneSuivante({ suivante, fermer }: { suivante: Suivante; fermer: () => void }) {
  const magasin = useMagasin();
  const demarrer = useDemarrer();
  const [refus, setRefus] = useState<string | null>(null);
  const { zone, mm, deplacer, duJour, jour } = suivante;
  const dose = `${ecrireMmDArrosage(mm)} mm ${duJour ? 'prévus' : '(même dose)'}`;
  const texte = deplacer ? `Déplacez le matériel, puis ${zone.nom}, ${dose}.` : `${zone.nom}, ${dose}.`;

  const lancer = async () => {
    const enCours = arrosagesEnCours(arrosagesGardes(magasin), Date.now()).map((r) => r.arrosage);
    const depart = preparerDepart(zone, 'aspersion', ecrireMmDArrosage(mm), lecteurDesReglages(magasin), enCours);
    if (!depart.ok) {
      setRefus(depart.message);
      return;
    }
    fermer();
    // La ligne d'un jour passé, renvoyée au soir puis passée de jour, compte pour son jour (D-025, D-026).
    await demarrer([{ ...depart, jour }]);
  };

  return (
    <Feuille titre={duJour ? 'Zone suivante du jour' : 'Zone suivante'} fermer={fermer}>
      <div class="bandeau info">
        <Icone nom={deplacer ? 'deplacer' : 'aspersion'} />
        <p>{texte}</p>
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

/** Ce que l'appli propose après les fins vues : cocher la ligne d'un autre jour, puis la zone suivante. */
type Apres = { autreJour: { fini: ArrosageRange; ligne: Ligne } | null; suivante: Suivante | null };

/**
 * Ce qui suit des fins vues (§ 4.2 point 3, § 4.4) : la première fin hors
 * planning d'une zone prévue un autre jour de sa semaine, et la zone
 * suivante, d'après la dernière fin.
 */
function apresLesFins(magasin: Magasin, vues: readonly ArrosageRange[], maintenant: number): Apres {
  const aujourdHui = jourEnChiffres(new Date(maintenant));
  const semaineDe = (f: ArrosageRange) => lignesDeLaSemaine(magasin, lundiDe(jourDeLArrosage(f.arrosage)), maintenant);
  const autreJour = vues.flatMap((fini) => {
    const ligne = ligneDUnAutreJour(fini.arrosage, semaineDe(fini));
    return ligne ? [{ fini, ligne }] : [];
  })[0];
  const tous = arrosagesGardes(magasin);
  const arrosages = tous.map((r) => r.arrosage);
  const enCours = arrosagesEnCours(tous, maintenant).map((r) => r.arrosage);
  const deuxLignes = lireDeuxLignes(lecteurDesReglages(magasin));
  const semaine = lignesDeLaSemaine(magasin, lundiDe(aujourdHui), maintenant);
  const proposees = vues.flatMap((f) => {
    const moitie = zoneSuivante(f.arrosage, arrosages, deuxLignes, maintenant);
    const suivante = zoneSuivanteDuPlanning(f.arrosage, moitie, semaine, enCours, aujourdHui, deuxLignes);
    return suivante ? [suivante] : [];
  });
  return { autreJour: autreJour ?? null, suivante: proposees.at(-1) ?? null };
}

/** Suit les minuteurs de cet appareil, sur tous les écrans : la fin, l'alarme, la zone suivante. */
export function SuiviDesFins() {
  const magasin = useMagasin();
  const [apres, setApres] = useState<Apres>({ autreJour: null, suivante: null });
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
    setApres(apresLesFins(magasin, vues, Date.now()));
  };

  if (quiSonnent.length > 0) {
    return <AlarmeDeLAppli fins={quiSonnent} arreter={(ids) => void voir(quiSonnent.filter((f) => ids.includes(f.id)))} />;
  }
  if (calmes.length > 0) return <FeuilleFin fins={calmes} voir={() => void voir(calmes)} />;
  if (apres.autreJour) return <FeuilleAutreJour fini={apres.autreJour.fini} ligne={apres.autreJour.ligne} fermer={() => setApres({ ...apres, autreJour: null })} />;
  if (apres.suivante) return <FeuilleZoneSuivante suivante={apres.suivante} fermer={() => setApres({ autreJour: null, suivante: null })} />;
  return null;
}
