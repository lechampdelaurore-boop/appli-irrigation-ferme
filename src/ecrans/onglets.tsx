/**
 * L'onglet Semaine (cahier des charges, § 6). Son contenu arrive avec son
 * étape (docs/ROADMAP.md) : en attendant, il dit en une phrase ce qu'il
 * montrera, sans rien inventer. Les onglets Météo et Compteurs ont leur
 * propre fichier (meteo.tsx, compteurs.tsx).
 */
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
