# Consignes de travail du dépôt

Ce fichier s'applique à tout le dépôt. Il sert à reprendre le travail sans
rejouer des étapes déjà terminées, et fixe les règles que tout contributeur,
humain ou assistant, respecte. Il fait foi sur la roadmap pour la définition
de « terminé » et pour les interdits. Il est bâti sur celui du module
d'irrigation (`lechampdelaurore-boop/module-irrigation-otf-public`), en plus
court : l'application est petite, pour une seule ferme.

## Ce qu'est ce dépôt

Une application web **séparée** du module d'irrigation, pour la seule ferme du
porteur (D-001) : météo et évapotranspiration, minuteur « irriguer
maintenant » avec vraie alarme, planning de la semaine, cases « fait »,
relevés de compteurs d'eau. Le dossier `passerelle-android/` contient la
petite application Android qui fait sonner l'alarme (D-004, D-012). Le module
d'irrigation reste en l'état, en libre service sur son GitHub ; il n'est
jamais modifié depuis ici. Le cahier des
charges est `docs/contrat-appli-simplifiee.md` (version 3 du 1er décembre
2026, rangé dans le dépôt le 3 décembre 2026, D-034 ; les écarts constatés
depuis y sont listés).

## Reprise obligatoire

Avant toute modification :

1. lire d'abord la section courte « Où on en est » en tête de
   `docs/ETAT_DU_PROJET.md`, puis, pour ce que la tâche demande seulement, le
   reste de ce document, `docs/ROADMAP.md` et `docs/DECISIONS.md` ;
2. exécuter `git status --short --branch` et consulter les derniers commits ;
3. vérifier les contrôles déjà consignés dans `docs/ETAT_DU_PROJET.md` ;
4. poursuivre uniquement les points encore ouverts de la tâche courante.

Ne jamais recommencer une étape, une publication ou une recette déjà marquée
comme terminée sans élément nouveau qui le justifie.

## Git, PR et publication

- GitHub, dépôt public `lechampdelaurore-boop/appli-irrigation-ferme`, est
  l'unique source de vérité (D-002). L'archive privée
  `lechampdelaurore-boop/module-irrigation-otf` est en lecture seule : ne
  jamais y toucher, ne jamais la rendre publique.
- `main` est protégée (D-002) : pas de poussée directe, pas de suppression,
  pas de poussée forcée ; toute modification passe par une PR. Ne jamais
  chercher à contourner la protection. La CI a trois jobs (« Application »,
  « Parcours navigateur », « Vitesse (Lighthouse mobile) ») ; les rendre
  obligatoires dans le jeu de règles est une action du porteur, avec sa
  décision à consigner. La passerelle Android a ses propres jobs
  (`passerelle-android.yml`), qui ne tournent que si elle change : ils ne
  doivent pas être rendus obligatoires.
- L'assistant ouvre les PR et les fusionne lui-même quand elles sont prêtes :
  jobs verts, branche à jour sans conflit, contrôles réels collés ; une seule
  à la fois, la suivante après le déploiement vérifié de la précédente. Jamais
  une PR Dependabot seule, ni une PR qui attend une décision du porteur ;
  chaque fusion lui est annoncée en une ligne, avec le lien. 
- Une PR fusionnée ne reçoit plus de commit : repartir d'une branche neuve
  depuis `main`.
- Branche courte nommée `<type>/<sujet>` : `feat/`, `fix/`, `docs/`,
  `chore/`.
- Commits petits, explicites et réversibles. Ne jamais réécrire l'historique
  partagé ni forcer une publication.
- Une PR par point ouvert, sauf si le porteur demande de regrouper. Ne rien
  modifier que la tâche n'exige pas ; noter l'idée dans le compte rendu.

## Définition de « terminé »

Terminé veut dire testé. Une étape de la roadmap est terminée lorsque, dans
l'ordre :

1. les règles métier sont écrites dans le contrat avant le code ;
2. les tests qui encodent ces règles existent et passent ;
3. les contrôles du dépôt réussissent (les scripts de `package.json` et les
   jobs de `.github/workflows/ci.yml` font foi, et ceux de
   `.github/workflows/passerelle-android.yml` pour la passerelle ; la liste
   jouée est consignée dans `docs/ETAT_DU_PROJET.md`) ;
4. la recette prévue au contrat (§ 8) est faite sur la version déployée, sur le
   téléphone du porteur quand l'interface ou l'alarme sont concernées ;
5. `docs/ETAT_DU_PROJET.md`, `CHANGELOG.md` et, s'il y a lieu,
   `docs/DECISIONS.md` sont à jour ;
6. le compte rendu contient les sorties réelles des contrôles, ce qui n'a pas
   été fait et pourquoi, et les questions ouvertes.

Ce qui n'a pas été vérifié est écrit « non vérifié », jamais « fait ».

## Sécurité

- Ne jamais ajouter de clé, jeton, cookie, mot de passe, secret ou adresse
  électronique du porteur au dépôt, aux journaux, aux URL ou à la
  documentation. Le porteur les saisit lui-même.
- Le dépôt est public : aucune donnée personnelle, aucune capture montrant un
  compte, aucun identifiant de compte Cloudflare ni de requête.
- Les données réelles de la ferme (matériel, mm/h, surfaces à jour, relevés)
  n'entrent dans le dépôt que par décision du porteur ; le jeu de départ
  versionné est fictif ou limité à ce que `docs/contrat-appli-simplifiee.md`
  autorise.
- Connexion privée par code courriel, adresse unique autorisée, HTTPS
  uniquement (contrat § 7 quater).
- Ne jamais désactiver un antivirus ni une protection du poste ; ne pas
  explorer la machine ou les comptes du porteur au-delà de la tâche.

## Règles métier invariantes

Issues du contrat ; une règle ne change que par une nouvelle décision dans
`docs/DECISIONS.md`.

- Une donnée inconnue reste « — » ; elle ne devient jamais silencieusement
  zéro. Rien n'est inventé (météo, surfaces, seuils).
- Les semaines vont du lundi au dimanche ; dates métier en `Europe/Paris`.
- Prévu, estimé et mesuré sont trois natures distinctes (pluie prévue,
  estimée par le modèle, mesurée au pluviomètre).
- Les mm saisis pour une zone sont **le total de la semaine**, partagés à
  parts égales entre les jours cochés (arrondi à 0,1 mm, le reste au dernier
  jour). Durée = mm ÷ mm/h, en minutes entières, minimum 1 minute.
- Le déficit climatique est ET0 − pluie, jamais sous 0 ; cumul de la semaine =
  total ET0 − total pluie (D-007). C'est une information, jamais une consigne.
- En aspersion, nord et sud d'un même bloc ne tournent jamais en même temps
  (sauf réglage « Deux lignes dans ce bloc ») ; en goutte-à-goutte, ils le
  peuvent (D-008).
- L'alarme de fin de minuteur ne s'arrête jamais toute seule et ne dépend
  jamais du réseau (D-004).
- Rien ne bouge tout seul : l'appli ne change jamais les chiffres du porteur,
  sauf la coche d'un minuteur allé au bout et la reprise automatique de la
  semaine passée (annoncée, d'abord en aperçu).
- Une saisie n'est jamais perdue ; en cas de double modification, la plus
  récente gagne ligne par ligne, et l'appli le dit.
- Unités explicites dans les noms et libellés : mm, m², m³, mm/h, minutes.

## Interdits

- Nombre magique d'unité (`1000`, `60`, `3600`…) dans le code métier : toute
  conversion passe par une fonction ou une constante nommée.
- Dupliquer une règle métier : une règle vit en un seul endroit et y est
  testée.
- Changement opportuniste ; refactor mêlé à une fonctionnalité.
- Annoncer testé, vérifié ou terminé ce qui ne l'a pas été.
- Toute création sur Cloudflare autre que celles que le porteur a déjà
  autorisées (le socle, D-005 ; la base et le Worker des alertes, D-032)
  sans son « vas-y » exprès : stockage des sauvegardes, etc.
- Toucher aux données réelles de la ferme, ou copier le matériel du module,
  sans le « vas-y » exprès du porteur.
- Trancher seul une question agronomique (seuils de gel, coefficients) : elle
  revient au porteur.
- Employer le modèle Fable, pour toute tâche (coordination, fils, code,
  documents) : interdit (D-009). Tout ce qui était prévu en Fable passe en
  Opus 5.5 · Max.

## Registres

Cinq registres disent l'état du projet : `AGENTS.md`,
`docs/ETAT_DU_PROJET.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md` et
`CHANGELOG.md`. Aucun outil ne les vérifie : seule la discipline les tient.

**Toute PR qui change l'état du projet met les registres à jour dans la même
PR.** Le déclencheur est « ce que les registres affirment n'est plus vrai ».

Dans `docs/ROADMAP.md`, c'est **trois endroits** à chaque fois : le tableau
d'état de la section 1, l'ordre d'exécution de la section 2, le bloc détaillé
de l'étape concernée. Un registre qui ment est pire qu'un registre absent.

Une PR n'est pas ouverte rien que pour consigner un déploiement : il est
consigné dans la PR suivante qui a un vrai contenu. Une PR de registres seule
consigne « aucun contrôle rejoué » dans `docs/ETAT_DU_PROJET.md`.

## Consignes du porteur

- **À qui l'on parle.** Le porteur n'est pas technicien, dicte souvent à la
  voix et ne relit pas le code : lui écrire en français, en le vouvoyant, en
  phrases simples, sans jargon non expliqué. Un mot bizarre est sans doute une
  erreur de dictée : demander plutôt que deviner. Commencer par l'essentiel.
- **Quand il pose une question,** répondre et s'arrêter : l'évaluation est le
  livrable. Un choix qui lui appartient lui est présenté avec une
  recommandation et ses raisons. Plusieurs questions : une par message,
  numérotées sur le total annoncé (« 1 sur 5 »).
- **Modèle et effort** (D-009). Avant toute tâche, lire dans `docs/ROADMAP.md`
  la colonne « Modèle · effort » de l'étape visée, jamais de mémoire, et régler
  la session exactement dessus. Jamais un réglage inférieur ; tout écart se
  demande au porteur avant de commencer. Une conversation qui reprend vérifie
  son réglage et s'arrête s'il ne respecte pas la roadmap. Seul le porteur
  change le modèle ou l'effort. Grille : code = Opus 5.5 · Max ; travail sans
  code (registres, contrats, recherche) = Sonnet 5.5 · Moyen.
- **Suivre chaque PR jusqu'à sa fusion** : jobs, commentaires, conflits ; un
  job rouge se corrige tout de suite ; surveiller soi-même les contrôles, au
  plus toutes les cinq minutes, sans se fier au seul avis de GitHub.
- **Après chaque fusion,** attendre la fin du déploiement et le vérifier job
  par job avant de dire que c'est en ligne ; une recette ne se fait que sur la
  version déployée.
- **Recette : le constat à l'assistant, le jugement au porteur.** La vraie
  alarme et le téléphone de référence (Samsung Galaxy A16) se jugent sur son
  téléphone. Son navigateur n'est utilisé que sur son autorisation, jamais pour
  changer un réglage Cloudflare ni se déconnecter ; fermer les onglets ouverts.
- **Fin de PR.** Le compte rendu dit où en est la roadmap, d'après son tableau
  de la section 1, jamais de mémoire.
