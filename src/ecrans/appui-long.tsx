/**
 * « Arrêter plus tôt » est un appui long (cahier des charges, § 4.2 point 4) :
 * pas d'arrêt par un frôlement dans la poche. Le doigt reste posé 0,8 seconde
 * (le bouton se remplit, comme dans la maquette), puis l'arrêt se fait en le
 * levant ; levé trop tôt, ou en dehors du bouton, rien ne se passe, et
 * l'écran dit comment faire. Au clavier : Entrée ou Espace, tenue de même.
 * L'arrêt au doigt levé est un geste reconnu par le navigateur : il pourra
 * ouvrir la passerelle (étape 6, alarme).
 */
import { useEffect, useId, useRef, useState } from 'preact/hooks';

/** Le temps d'appui, comme la maquette. */
const APPUI_LONG_MS = 800;
/** Le conseil reste lisible quelques secondes. */
const CONSEIL_MS = 5000;

type Etat = 'repos' | 'appui' | 'pret';
const TOUCHES = new Set(['Enter', ' ']);

export function BoutonAppuiLong({ libelle, quandTenu }: { libelle: string; quandTenu: () => void }) {
  const [etat, setEtat] = useState<Etat>('repos');
  const [conseil, setConseil] = useState(false);
  const appuye = useRef(false);
  const pret = useRef(false);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const minuterieConseil = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idConseil = useId();

  useEffect(
    () => () => {
      if (minuterie.current !== null) clearTimeout(minuterie.current);
      if (minuterieConseil.current !== null) clearTimeout(minuterieConseil.current);
    },
    [],
  );

  const annuler = () => {
    if (minuterie.current !== null) clearTimeout(minuterie.current);
    minuterie.current = null;
    appuye.current = false;
    pret.current = false;
    setEtat('repos');
  };

  const commencer = () => {
    annuler();
    appuye.current = true;
    setEtat('appui');
    minuterie.current = setTimeout(() => {
      pret.current = true;
      setEtat('pret');
    }, APPUI_LONG_MS);
  };

  const finir = (dedans: boolean) => {
    const tenu = pret.current;
    const commence = appuye.current;
    annuler();
    if (!commence || !dedans) return;
    if (tenu) {
      quandTenu();
      return;
    }
    setConseil(true);
    if (minuterieConseil.current !== null) clearTimeout(minuterieConseil.current);
    minuterieConseil.current = setTimeout(() => setConseil(false), CONSEIL_MS);
  };

  return (
    <div class="pile-serree">
      <button
        type="button"
        class={`bouton danger appui-long ${etat}`}
        aria-describedby={conseil ? idConseil : undefined}
        onPointerDown={(evenement) => {
          if (evenement.pointerType === 'mouse' && evenement.button !== 0) return;
          commencer();
        }}
        onPointerUp={(evenement) => {
          const boite = evenement.currentTarget.getBoundingClientRect();
          const dedans = evenement.clientX >= boite.left && evenement.clientX <= boite.right && evenement.clientY >= boite.top && evenement.clientY <= boite.bottom;
          finir(dedans);
        }}
        onPointerCancel={annuler}
        onPointerLeave={(evenement) => {
          // Au doigt, le bouton garde le pointeur jusqu'au bout : c'est le doigt levé qui décide.
          if (evenement.pointerType === 'mouse') annuler();
        }}
        onKeyDown={(evenement) => {
          if (!TOUCHES.has(evenement.key)) return;
          evenement.preventDefault();
          if (!evenement.repeat && !appuye.current) commencer();
        }}
        onKeyUp={(evenement) => {
          if (!TOUCHES.has(evenement.key)) return;
          evenement.preventDefault();
          finir(true);
        }}
        onBlur={annuler}
        onContextMenu={(evenement) => evenement.preventDefault()}
        onClick={(evenement) => evenement.preventDefault()}
      >
        <i class="appui-long-remplissage" aria-hidden="true" style={{ transitionDuration: `${APPUI_LONG_MS}ms` }} />
        <span>{etat === 'pret' ? 'Relâchez pour arrêter' : libelle}</span>
      </button>
      {conseil && (
        <p id={idConseil} class="conseil-appui" role="status">
          Gardez le doigt appuyé pour arrêter : un simple toucher ne coupe pas l’arrosage.
        </p>
      )}
    </div>
  );
}
