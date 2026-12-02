/**
 * La connexion par code courriel (Cloudflare Access ; cahier des charges,
 * § 7 quater). L'appli ne voit jamais l'adresse ni le code : elle connaît
 * seulement deux adresses, l'une pour revenir après la page de connexion,
 * l'autre pour fermer la session.
 */

/** Passe par la page de connexion, puis ramène à l'appli (le serveur répond par un renvoi vers « / », D-014). */
export const ADRESSE_DE_CONNEXION = '/api/connexion';

/** L'adresse de Cloudflare Access qui ferme la session (documentation de Cloudflare, « Session management »). */
const FERMETURE_DE_SESSION = '/cdn-cgi/access/logout';

/**
 * Ferme la session, puis montre la page de connexion, comme la maquette :
 * Cloudflare renvoie ensuite vers `returnTo`, une adresse de l'appli qui
 * passe toujours par le réseau, jamais par la réserve de l'appareil.
 */
export function adresseDeFermeture(origine: string): string {
  const retour = new URL(ADRESSE_DE_CONNEXION, origine).href;
  return `${FERMETURE_DE_SESSION}?returnTo=${encodeURIComponent(retour)}`;
}
