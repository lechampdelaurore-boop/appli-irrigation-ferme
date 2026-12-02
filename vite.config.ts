import { defineConfig } from 'vite';

/**
 * Compilation de l'appli : Preact par le JSX automatique d'Oxc, sans greffon,
 * et une sortie statique dans dist/, servie telle quelle par Cloudflare
 * (wrangler.jsonc). Deux points d'entrée : la page de l'appli, et son service
 * worker (src/hors-reseau/sw.ts), servi à la racine sous un nom fixe, /sw.js,
 * pour couvrir toutes les adresses de l'appli. `pnpm build` y inscrit ensuite
 * les fichiers à garder dans l'appareil (scripts/reserve.ts).
 */
export default defineConfig({
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    // Aucune image ni police glissée dans le code en `data:` : la politique de
    // sécurité du site (public/_headers) n'accepte que des fichiers du site.
    assetsInlineLimit: 0,
    // Chrome sait précharger les modules : pas de rustine pour les vieux navigateurs.
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: { index: 'index.html', sw: 'src/hors-reseau/sw.ts' },
      output: { entryFileNames: (morceau) => (morceau.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
});
