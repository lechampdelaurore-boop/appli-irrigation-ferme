# État du projet

Dernière mise à jour : 1er décembre 2026.

Point d'entrée d'une reprise de travail : l'état **constaté** du dépôt, pas
une intention. Le détail est dans `ROADMAP.md` et `DECISIONS.md`.

## Où on en est

Section courte à lire d'abord à la reprise. Toute PR qui change l'état du
projet la met à jour.

- **Le dépôt existe depuis le 1er décembre 2026** (public, PolyForm Shield,
  `main` protégée, D-002) ; il ne contient que le README, la licence et, avec
  cette PR, les cinq registres. **Aucun code, aucun service Cloudflare, aucun
  secret.**
- **Cahier des charges** : version 3 du 1er décembre 2026, plus aucune question
  ouverte ; **maquette version 17 validée par le porteur le 1er décembre à
  21 h 56** (D-003). Le contrat n'est pas encore rangé dans `docs/` : il vit
  pour l'instant dans les fichiers du projet de travail
  (`appli-simplifiee/contrat-appli-simplifiee.md`) ; le ranger dans le dépôt
  reste à faire, par une PR à part (le dépôt doit devenir sa source de
  vérité).
- **Étape en cours : 1, socle technique** (roadmap), menée dans un autre fil
  (« Préparer le dépôt de l'appli pour coder »), avec l'hébergement Cloudflare
  autorisé par le porteur (D-005). Cette PR de registres évite
  `package.json` et les fichiers de configuration, que ce fil touche.
- **Prochaine étape à lancer en parallèle, tôt : 2, la passerelle Android**
  (alarme, D-004), risque principal du projet. Le prototype se prouve sur le
  téléphone du porteur : non vérifié à ce jour.
- **Contrôles du dépôt : aucun n'existe encore** (pas de CI, pas de tests, pas
  de typage). Cette PR de registres ne rejoue aucun contrôle : « aucun contrôle
  rejoué ».
- **Non vérifié à ce jour** : tout ce qui est du ressort du code ; la vraie
  alarme (épreuve 0 : alarme dans la page et notification échouées écran
  verrouillé, Horloge depuis Chrome échouée) ; l'usage sur le Samsung Galaxy A16
  du porteur.
- **Ce qui attend un « vas-y » exprès du porteur** : reprise du matériel et des
  mm/h de la ferme réelle (lecture du module) ; Worker des alertes ; stockage
  des sauvegardes ; toute autre création sur Cloudflare.

## Ce qui existe

| Élément | État |
| --- | --- |
| Dépôt public `appli-irrigation-ferme` | ✅ créé le 1er décembre 2026 |
| Licence PolyForm Shield 1.0.0 | ✅ |
| Protection de `main` (jeu de règles : PR obligatoire, pas de suppression, pas de poussée forcée) | ✅ vérifiée via l'API GitHub le 1er décembre 2026 |
| Contrôles obligatoires de PR (CI) | ⬜ à définir par l'étape 1 |
| Registres (cinq fichiers) | 🟡 posés par cette PR |
| Code, tests, déploiement | ⬜ aucun |
| Maquette version 17 | ✅ validée ; hors dépôt (https://claude.ai/artifact/9s4avT6EHHVHarNNxuPwft) |
| Logo piste A | ✅ choisi (D-006) ; fichiers hors dépôt, à rapatrier au socle |

## Journal

- **1er décembre 2026** — création du dépôt par le porteur ; README, licence ;
  protection de `main` posée par le porteur sur GitHub ; registres initiaux.
