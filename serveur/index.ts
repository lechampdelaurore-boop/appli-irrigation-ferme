/**
 * Point d'entrée du Worker (wrangler.jsonc, « main ») : seules les adresses
 * /api/* y arrivent (« run_worker_first ») ; les pages de l'appli sont
 * servies directement par Cloudflare.
 */
import { creerServeur, type Contexte, type Env } from './api.ts';

export { Ferme } from './ferme.ts';

const serveur = creerServeur();

export default {
  fetch(requete: Request, env: Env, ctx: Contexte): Promise<Response> {
    return serveur.repondre(requete, env, ctx);
  },
};
