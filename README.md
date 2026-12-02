# Appli irrigation de la ferme

Application web simplifiée pour piloter l'irrigation d'une seule ferme : météo avec évapotranspiration, minuteur « irriguer maintenant » avec alarme, planning de la semaine par zone, et relevés des compteurs d'eau.

Ce dépôt est séparé du module d'irrigation pour Ouvre ta ferme. Il contient le socle technique (outils, contrôles automatiques, charte) et le début du squelette de l'appli : trois onglets, les réglages des 31 zones et du matériel, les données gardées dans l'appareil et leur synchronisation avec un petit serveur (dossier `serveur/`), l'ouverture de l'appli sans réseau (dossier `src/hors-reseau/`), le fichier de sauvegarde (exporter, importer) et « Fermer la session ». L'onglet Compteurs est le premier rempli : relevés de l'eau potable et du forage, contrôles, historique, graphique de consommation et totaux. La page Météo suit : la commune choisie dans les réglages, la météo lue par l'appareil chez Open-Meteo (gratuit), aujourd'hui, les 7 prochains et les 7 derniers jours, avec l'ET0, la pluie, le vent et le déficit ; « Noter la pluie » (la pluie lue au pluviomètre remplace l'estimation du modèle dans le déficit) et l'historique des précipitations (prévue, estimée, mesurée). Puis le minuteur : « Irriguer maintenant », plusieurs minuteurs ensemble, « Arrêter plus tôt » par un appui long, l'arrosage noté fait à son heure de fin, et l'alarme : sur le téléphone, l'appli confie la fin à la passerelle Android, qui règle l'Horloge (ou sonne elle-même, au choix dans les réglages). Les fonctions arrivent étape par étape (`docs/ROADMAP.md`).

Le dossier `passerelle-android/` contient la petite application Android qui fait sonner la fin des minuteurs, écran verrouillé et sans réseau (prototype ; voir son README).

## Développer

Pile : Preact et TypeScript, compilés par Vite en un site statique, hébergé par Cloudflare (`wrangler.jsonc`) et déployé depuis `main` par `.github/workflows/ci.yml`. Il faut Node.js 22 (version exacte dans `.nvmrc`) et pnpm 11 (`packageManager` dans `package.json`).

| Commande | Rôle |
| --- | --- |
| `pnpm install` | installer les dépendances |
| `pnpm dev` | lancer l'appli en local |
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm knip` | contrôles du code |
| `pnpm build` | compiler l'appli dans `dist/` |
| `pnpm preview` | servir l'appli compilée comme en ligne (`wrangler dev`), après `pnpm build` |
| `pnpm size:check` | budget de poids du premier chargement, après `pnpm build` |
| `pnpm e2e` | parcours navigateur (Playwright) sur l'appli compilée, servie par `wrangler dev` |
| `pnpm lighthouse:check` | score Lighthouse mobile, après `pnpm build` |
| `pnpm deploy:check` | configuration Cloudflare vérifiée à blanc |

Licence : PolyForm Shield 1.0.0 (voir `LICENSE`).
