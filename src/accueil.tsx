import './accueil.css';
import logo from './logo.svg';

/** La page d'accueil du socle : le nom de l'appli et son état, aucune fonction encore. */
export function Accueil() {
  return (
    <>
      <header class="haut">
        <img class="haut-logo" src={logo} alt="" width={40} height={40} />
        <span class="haut-nom">Irrigation de la ferme</span>
      </header>
      <main class="page">
        <h1 class="titre-page">Bienvenue</h1>
        <section class="bloc">
          <p>{'L’application est en préparation\u00a0: ses fonctions arriveront étape par étape.'}</p>
        </section>
      </main>
    </>
  );
}
