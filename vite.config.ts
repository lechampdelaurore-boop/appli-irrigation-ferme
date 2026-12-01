import { defineConfig } from 'vite';

/**
 * Compilation de l'appli : Preact par le JSX automatique d'Oxc, sans greffon,
 * et une sortie statique dans dist/, servie telle quelle par Cloudflare
 * (wrangler.jsonc).
 */
export default defineConfig({
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    // Aucune image ni police glissée dans le code en `data:` : la politique de
    // sécurité du site (public/_headers) n'accepte que des fichiers du site.
    assetsInlineLimit: 0,
    // Chrome sait précharger les modules : pas de rustine pour les vieux navigateurs.
    modulePreload: { polyfill: false },
  },
});
