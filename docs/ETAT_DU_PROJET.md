# État du projet

Dernière mise à jour : 1er décembre 2026.

Point d'entrée d'une reprise de travail : l'état **constaté** du dépôt, pas
une intention. Le détail est dans `ROADMAP.md` et `DECISIONS.md`.

## Où on en est

Section courte à lire d'abord à la reprise. Toute PR qui change l'état du
projet la met à jour.

- **Le dépôt existe depuis le 1er décembre 2026** (public, PolyForm Shield,
  `main` protégée, D-002) ; il contient le README, la licence, le socle (#2) et
  les cinq registres (#1). **Aucun code métier, aucun secret.**
- **Cahier des charges** : version 3 du 1er décembre 2026, plus aucune question
  ouverte ; **maquette version 17 validée par le porteur le 1er décembre à
  21 h 56** (D-003). Le contrat n'est pas encore rangé dans `docs/` : il vit
  pour l'instant dans les fichiers du projet de travail
  (`appli-simplifiee/contrat-appli-simplifiee.md`) ; le ranger dans le dépôt
  reste à faire, par une PR à part (le dépôt doit devenir sa source de
  vérité).
- **Socle technique fusionné le 1er décembre 2026 (PR #2, commit `9afb14c`)** :
  outils, contrôles de PR, page d'accueil vide, polices, charte, logo, hébergement
  Cloudflare préparé (étape 1 de la roadmap, D-005). **Le déploiement attend
  le jeton d'API Cloudflare** : tant que le porteur ne l'a pas posé dans les
  secrets GitHub (avec les variables de dépôt `CLOUDFLARE_ACCOUNT_ID` et
  `CLOUDFLARE_DEPLOY` à `true`), le job « Déploiement Cloudflare » ne tourne
  pas ; **aucun site n'est en ligne**. Le porteur saisit lui-même ce jeton ;
  l'assistant ne le voit jamais.
- **Journal du déploiement filtré (#3, D-011)** : le job passe par
  `scripts/deployer.sh`, qui masque l'identifiant du compte et toute adresse
  électronique dans le journal, public sur ce dépôt, et recopie une erreur de
  déploiement dans une annotation lisible par l'API des contrôles. Le jeton est
  un jeton personnalisé à droits minimaux (Workers Scripts en édition, Account
  Settings en lecture).
- **Trois jobs de CI existent depuis le socle** : « Application », « Parcours
  navigateur » et « Vitesse (Lighthouse mobile) » (`.github/workflows/ci.yml`).
- **Prochaine étape à lancer en parallèle, tôt : 2, la passerelle Android**
  (alarme, D-004), risque principal du projet. Le prototype se prouve sur le
  téléphone du porteur : non vérifié à ce jour.
- **Contrôles du dépôt** : ceux du socle (lint, typage, tests, code mort,
  compilation, poids du premier chargement, vérification Cloudflare à blanc,
  parcours navigateur, Lighthouse mobile), joués par la CI. La PR #3 rejoue
  en local lint, typage, tests (30), code mort, compilation, poids et
  vérification Cloudflare à blanc ; parcours navigateur et Lighthouse, sans
  changement d'interface, sont joués par la CI.
- **Non vérifié à ce jour** : tout ce qui est du ressort du code ; la vraie
  alarme (épreuve 0 : alarme dans la page et notification échouées écran
  verrouillé, Horloge depuis Chrome échouée) ; l'usage sur le Samsung Galaxy A16
  du porteur.
- **Actions de François**, détaillées pas à pas dans le guide
  `appli-simplifiee/socle/actions-du-matin.md` des fichiers du projet de
  travail : (1) créer un jeton d'API Cloudflare personnalisé (Workers Scripts
  en édition, Account Settings en lecture, son seul compte ; pas le modèle
  « Edit Cloudflare Workers », D-011), le poser dans le secret GitHub
  `CLOUDFLARE_API_TOKEN`, puis poser les variables `CLOUDFLARE_ACCOUNT_ID`
  (même valeur que pour le module) et `CLOUDFLARE_DEPLOY` à `true`, et lancer
  le premier déploiement (« Run workflow ») ; (2) **protéger l'adresse par
  code courriel** : Cloudflare Access sur l'adresse workers.dev du Worker, sa
  seule adresse, code à usage unique, session d'un mois (contrat § 7 quater,
  D-005 : il le fait lui-même) ; (3) **rendre obligatoires les trois jobs
  verts dans la protection de `main`** (Settings, Rules, jeu de règles
  `protection-main` : « Require status checks to pass », avec
  « Application », « Parcours navigateur » et « Vitesse (Lighthouse
  mobile) ») : mon accès GitHub ne peut pas modifier la protection. Tant que
  ce n'est pas fait, la CI tourne mais ne bloque pas la fusion ; (4) essayer
  l'appli sur son téléphone : connexion par code, installation, icône
  « Arrosage ».
- **Ce qui attend un « vas-y » exprès du porteur** : reprise du matériel et des
  mm/h de la ferme réelle (lecture du module) ; Worker des alertes ; stockage
  des sauvegardes ; toute autre création sur Cloudflare.

## Ce qui existe

| Élément | État |
| --- | --- |
| Dépôt public `appli-irrigation-ferme` | ✅ créé le 1er décembre 2026 |
| Licence PolyForm Shield 1.0.0 | ✅ |
| Protection de `main` (jeu de règles : PR obligatoire, pas de suppression, pas de poussée forcée) | ✅ vérifiée via l'API GitHub le 1er décembre 2026 |
| Contrôles de PR (CI : Application, Parcours navigateur, Vitesse) | ✅ posés par le socle (#2) ; 🔶 rendre obligatoires dans la protection de `main` : action de François |
| Socle technique (PR #2) | ✅ fusionné ; déploiement ⛔ en attente du jeton Cloudflare |
| Registres (cinq fichiers) | ✅ posés (#1) |
| Code métier | ⬜ aucun (page d'accueil vide seulement) |
| Déploiement | ⛔ en attente du jeton Cloudflare ; journal public filtré, erreur en annotation (#3, D-011) |
| Maquette version 17 | ✅ validée ; hors dépôt (https://claude.ai/artifact/9s4avT6EHHVHarNNxuPwft) |
| Logo piste A | ✅ choisi (D-006) et intégré par le socle |

## Journal

- **1er décembre 2026** — création du dépôt par le porteur ; README, licence ;
  protection de `main` posée par le porteur sur GitHub ; registres initiaux
  (#1) ; socle technique fusionné (#2) ; journal du déploiement filtré (#3).
