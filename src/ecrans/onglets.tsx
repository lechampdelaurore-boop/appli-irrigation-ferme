/**
 * Les trois onglets (cahier des charges, § 6). Leur contenu arrive étape par
 * étape (docs/ROADMAP.md) : en attendant, chaque onglet dit en une phrase ce
 * qu'il montrera, sans rien inventer.
 */
import { Icone } from '../icones.tsx';

export function EcranMeteo({ ouvrirReglages }: { ouvrirReglages: () => void }) {
  return (
    <>
      <h1 class="titre-page">Météo</h1>
      <section class="bloc">
        <p>Bientôt ici : la météo des 7 derniers jours et des 7 jours à venir, avec la pluie, le vent et l’ET0 (eau qui s’évapore).</p>
      </section>
      <section class="bloc">
        <h2>Déjà prêt : les réglages</h2>
        <p class="sous">Vos 31 zones et leurs surfaces, le matériel et ses mm/h, les doses habituelles. Ce que vous y notez est gardé dans cet appareil.</p>
        <button type="button" class="bouton contour plein" onClick={ouvrirReglages}>
          <Icone nom="reglages" />
          Ouvrir les réglages
        </button>
      </section>
    </>
  );
}

export function EcranSemaine() {
  return (
    <>
      <h1 class="titre-page">Semaine</h1>
      <section class="bloc">
        <p>Bientôt ici : le planning de la semaine, en deux listes (aspersion et goutte-à-goutte), avec les cases « fait ».</p>
      </section>
    </>
  );
}

export function EcranCompteurs() {
  return (
    <>
      <h1 class="titre-page">Compteurs</h1>
      <section class="bloc">
        <p>Bientôt ici : les relevés des compteurs d’eau potable et de forage.</p>
      </section>
    </>
  );
}
