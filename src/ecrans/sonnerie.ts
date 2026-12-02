/**
 * La sonnerie de l'appli (cahier des charges, § 4.2, étage B) : un bip en
 * boucle et la vibration, jusqu'à « Arrêt », jamais d'arrêt tout seul. Ce
 * n'est pas l'alarme : écran verrouillé, Chrome endort la page (épreuve 0 du
 * 1er décembre). C'est un confort quand l'appli est ouverte et que la
 * passerelle ne sonne pas. Le navigateur ne laisse jouer un son qu'après un
 * geste : « Démarrer » le permet d'avance.
 */

/** Un bip toutes les 0,8 seconde, comme la maquette. */
const PERIODE_MS = 800;
const BIP_S = 0.22;
const FREQUENCE_HZ = 880;
const VOLUME = 0.2;
/** Deux secousses par bip ; 0 arrête la vibration. */
const VIBRATION_MS = [250, 120, 250];
const SANS_VIBRATION = 0;

class Sonnerie {
  #contexte: AudioContext | null = null;
  #minuterie: ReturnType<typeof setInterval> | null = null;

  /** À appeler pendant un geste : le son pourra jouer plus tard, sans geste. */
  deverrouiller(): void {
    try {
      this.#contexte ??= new AudioContext();
      if (this.#contexte.state === 'suspended') void this.#contexte.resume().catch(() => undefined);
    } catch {
      // Sans son possible, l'écran rouge de la fin reste.
    }
  }

  sonner(): void {
    if (this.#minuterie !== null) return;
    this.deverrouiller();
    this.#bip();
    this.#minuterie = setInterval(() => this.#bip(), PERIODE_MS);
  }

  arreter(): void {
    if (this.#minuterie !== null) clearInterval(this.#minuterie);
    this.#minuterie = null;
    try {
      navigator.vibrate?.(SANS_VIBRATION);
    } catch {
      // Rien à arrêter.
    }
  }

  #bip(): void {
    try {
      navigator.vibrate?.(VIBRATION_MS);
    } catch {
      // Pas de vibration sur cet appareil.
    }
    const contexte = this.#contexte;
    if (!contexte || contexte.state !== 'running') return;
    try {
      const oscillateur = contexte.createOscillator();
      const volume = contexte.createGain();
      oscillateur.type = 'square';
      oscillateur.frequency.value = FREQUENCE_HZ;
      volume.gain.value = VOLUME;
      oscillateur.connect(volume);
      volume.connect(contexte.destination);
      oscillateur.start();
      oscillateur.stop(contexte.currentTime + BIP_S);
    } catch {
      // Un bip manqué : le suivant viendra.
    }
  }
}

/** La sonnerie de cette page. */
export const sonnerie = new Sonnerie();
