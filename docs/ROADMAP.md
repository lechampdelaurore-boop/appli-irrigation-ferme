# Roadmap de l'application d'irrigation de la ferme

Dernière mise à jour : 3 décembre 2026. Construite d'après le cahier des
charges version 3 (§ 9, « Découpage proposé ») et la maquette version 17,
validée par le porteur le 1er décembre 2026 à 21 h 56 (D-003). Quand le contrat
et l'état réel divergent, l'état réel l'emporte et l'écart est signalé.

Légende des états : ✅ terminé et contrôlé · 🟡 en cours · ⛔ bloqué par une
dépendance externe · ⬜ à faire · 🔶 décision ou « vas-y » du porteur requis.

Colonne « Modèle · effort » (D-009) : le modèle Claude et l'effort à régler
dans la session avant de commencer. **Code : Opus 5.5 · Max. Travail sans code
(registres, contrats, recherche, recette en lecture) : Sonnet 5.5 · Moyen.**
Le modèle Fable est interdit. Aucun réglage inférieur sans accord écrit du
porteur ; tout écart se demande avant de commencer.

## 1. Où en est le projet

| Étape | Contenu | État | Modèle · effort |
| --- | --- | --- | --- |
| 1 · Socle technique | Outillage, CI, hébergement Cloudflare, PWA vide, connexion par code, polices, charte, logo | 🟡 socle fusionné (#2), journal du déploiement filtré (#3) ; premier déploiement réussi le 3 décembre 2026 à 20 h 42, identifiant du compte lu dans un secret (#26, D-033) ; protection par code posée par François et constatée à son essai du 3 décembre ; le serveur vérifie lui-même le jeton de la connexion par code (#29, D-036), avec deux secrets du Worker saisis par François le 4 décembre 2026 : l'appli échange avec le serveur, constaté le même matin ; secret de l'identifiant du compte posé par François (non vérifié par l'assistant) ; contrôles obligatoires de `main` à poser (François) | Opus 5.5 · Max |
| 2 · Passerelle Android (alarme) | Petite appli « pont » qui règle le minuteur de l'Horloge ; prototype puis version signée | 🟡 prototype (#4) construit, contrôlé, essayé sur un téléphone virtuel et publié par la CI ; outillage et signature décidés (D-012) ; essayé sur le téléphone de François le 3 décembre 2026 (les deux façons de sonner, verrouillé, muet, « Ne pas déranger », environ une minute), l'Horloge gardée (D-037) ; 🔶 essai de 10 minutes à faire au champ (François) ; version signée à faire | Opus 5.5 · Max |
| 3 · Squelette applicatif | Données serveur + copie dans le téléphone, hors réseau, synchronisation, réglages, 31 zones, reprise du matériel, sauvegarde automatique | 🟡 cadre, réglages, 31 zones et copie dans l'appareil (#5) ; serveur et synchronisation préparés, base non créée (#6) ; ouverture sans réseau (#7) ; export et import d'un fichier (#8) ; « Fermer la session » (#9) ; code de l'étape fini ; base du serveur déclarée (#25, D-032), créée par Cloudflare au premier déploiement, le 3 décembre 2026 (D-033) ; en ligne, le serveur refusait toute demande : il vérifie désormais lui-même le jeton de la connexion par code (#29, D-036, en ligne le 3 décembre 2026 à 22 h 23), avec deux secrets saisis par François le 4 décembre 2026 (l'appli échange avec le serveur, constaté le même matin) ; bouton des réglages redessiné, trois curseurs au lieu de la roue dentée (#30, D-038, en ligne à 22 h 41) ; sur le « vas-y » du porteur du 3 décembre 2026 (21 h 20) : sauvegarde automatique, une copie par semaine dans la base de la ferme, les 8 dernières gardées, « Sauvegarder maintenant » et « Restaurer cette copie », rien de créé sur Cloudflare (#32, D-040, en ligne le 4 décembre 2026 à 0 h 16, choix du stockage modifiable par François) ; reprise du matériel (même « vas-y ») : écran « Matériel » du module lu dans le Chrome de François le 4 décembre 2026, tableau de correspondance validé par lui chiffre par chiffre, mm/h saisis dans les réglages de l'appli en ligne et envoyés au serveur, données de la ferme gardées hors du dépôt (D-041) ; code de l'étape fini ; reste l'essai sur le téléphone de François | Opus 5.5 · Max |
| 4 · Compteurs | Relevés eau potable et forage, historique, graphique, contrôles, totaux | 🟡 relevés, contrôle dans les deux sens, compteur remplacé, historique, modification et suppression (#10) ; graphique de consommation, totaux par mois et par année (#11) ; « moins d'un jour » au lieu de « en 0 jour » entre deux relevés à quelques minutes, constat de la recette (#35) ; code de l'étape fini ; reste l'essai sur le téléphone de François, une fois l'appli en ligne | Opus 5.5 · Max |
| 5 · Météo, pluie, historique | Météo, ET0, vent, déficit, « Noter la pluie », historique des précipitations | 🟡 commune dans les réglages, lecture d'Open-Meteo par l'appareil, page Météo : aujourd'hui, 7 prochains et 7 derniers jours, ET0, vent, déficit (#12) ; « Noter la pluie », pluie prévue gardée la veille, historique des précipitations (#13) ; code de l'étape fini ; reste l'essai sur le téléphone de François et la comparaison avec le module, une fois l'appli en ligne | Opus 5.5 · Max |
| 6 · Minuteur et alarme | « Irriguer maintenant », minuteurs multiples, alarme via la passerelle (le soir au programmateur passe à l'étape 7, D-022) | 🟡 « Irriguer maintenant », minuteurs multiples, arrêt plus tôt, fin qui sonne dans l'appli ouverte, zone suivante (#14 ; départ des tunnels et des blocs fleurs à l'aspersion corrigé par #17) ; alarme par la passerelle : réglage de ce qui sonne (l'Horloge par défaut), appel au départ et à l'arrêt plus tôt, page de secours, essai depuis les réglages (#15) ; code de l'étape fini ; « Essayer l'alarme dans 1 minute » réussi sur le téléphone de François le 3 décembre 2026, l'Horloge gardée (D-037) ; reste un vrai départ d'arrosage, au premier arrosage | Opus 5.5 · Max |
| 7 · Planning de la semaine | Deux étapes, totaux et parts, cases, semaine suivante, reprise automatique, option météo, le soir au programmateur (D-022) | 🟡 les deux listes en deux étapes, totaux partagés entre les jours, parts à la main, « Régler d'un coup », « Toute la semaine », déficit de la semaine et option « Proposer les mm d'après la météo » (#16, D-024) ; cases « fait », cartes d'aujourd'hui, sept colonnes sur l'ordinateur et minuteur relié au planning (#18, D-025) ; « Ce soir, au programmateur » (vannes dans l'ordre, durées, total de la nuit, avertissements doux), « Cette nuit : fait ? », « Faire de jour cette fois », repère de la nuit dans les réglages et ligne du jour sur la page Météo (#19, D-026) ; semaine suivante (« Tout remettre », « Remplacer » ou « Ajouter », « Annuler », échange nord/sud des blocs, « Ligne au nord »), reprise automatique en aperçu puis enregistrée, « Reprendre la dernière semaine remplie », réglage « Nouvelle semaine » (#20, D-027) ; code de l'étape fini ; reste l'essai sur le téléphone de François, une fois l'appli en ligne | Opus 5.5 · Max |
| 8 · Alertes météo | Gel des cultures, purge, rafales, Worker de notification, rappel du programmateur (D-022), orage (D-042) | 🟡 dans l'appli, sans le Worker (« vas-y » du porteur du 3 décembre 2026) : bandeau rouge à 3 jours et jaune jusqu'à 7 sur la page Météo, gel des cultures cochées (51 cultures du module, microclimat), rappel de purge avec « Purgé » et « Circuit remis en eau », rafales au seuil confirmé, rubrique « Alertes météo » des réglages (#24, D-031) ; sur le « vas-y » du porteur du 3 décembre 2026 (20 h 16) : notifications même appli fermée, veille du serveur au réveil de la base toutes les 5 minutes (pas de tâche planifiée : 5 sur 5 sur le compte, avec le module), « Recevoir les notifications » appareil par appareil, notification d'essai, heures de silence (#28, D-035), en ligne le 3 décembre 2026 à 21 h 48, inopérantes tant que le serveur refusait toute demande (corrigé par #29, D-036) ; rappel du soir « Pensez au programmateur ce soir », une fois par soir à l'heure choisie quand des vannes sont à régler, et pastille « notification envoyée » des bandeaux (#31, D-039, en ligne le 3 décembre 2026 à 23 h 07) ; « Ne plus les recevoir ici » sûr même touché dès l'ouverture (#39, en ligne le 4 décembre 2026 à 20 h 48) ; à la demande du porteur du 8 décembre 2026, l'alerte orage : une ligne dans les bandeaux quand la prévision annonce un orage, qui dit de débrancher la pompe d'irrigation et de couper le disjoncteur de la pompe du forage, notifiée comme les autres, interrupteur allumé au départ (#41, D-042) ; code de l'étape fini ; reste l'essai sur le téléphone de François (ses deux secrets sont saisis depuis le 4 décembre 2026) | Opus 5.5 · Max |
| 9 · Exports et bilan | Exports CSV, bilan de saison, rappel d'export (une fois par mois, D-028) ; import fait à l'étape 3 (#8) | 🟡 exports en tableur des arrosages faits, des relevés de compteurs et des précipitations, sur une période au choix, la saison en cours au départ (#21, D-028) ; bilan de saison, mm et m³ estimés par zone et par façon, m³ lus aux compteurs, et son export (#22, D-029) ; rappel d'export une fois par mois sur la page Météo, « Plus tard » pour une semaine, commun aux deux appareils (#23, D-030) ; code de l'étape fini ; reste l'essai sur le téléphone de François, une fois l'appli en ligne | Opus 5.5 · Max |
| 10 · Recette finale | Les 18 points du contrat § 8, sur la version déployée et le téléphone du porteur | 🟡 commencée le 4 décembre 2026 sur l'ordinateur de François (constats de l'assistant, en partie) : synchronisation (la commune saisie sur le téléphone est arrivée sur le serveur et l'ordinateur), compteurs, partage des mm entre les jours, aperçu de la semaine suivante, sauvegarde automatique, « Sauvegarder maintenant » et restauration, durées d'après les mm/h du porteur, page Météo et bandeaux de gel, notification d'essai sur l'ordinateur, exports, « moins d'un jour » (#35) conformes ; sécurité et vitesse en partie ; le soir du 4 décembre 2026, le porteur dit avoir fait sur son téléphone les essais du minuteur, de l'alarme, des notifications et de la lisibilité au soleil : « rien n'a gêné » (sa parole, sans chiffre ni détail ; constats du porteur, § 8 points 4, 5, 17 et 18 en partie) ; reste : essai de 10 minutes de l'alarme au champ (point 1), sans réseau et double modification (point 11), comparaison avec le module (points 3 et 9), mesures chiffrées de lisibilité, de sécurité et de vitesse sur le téléphone (points 16 et 18), notification réelle de gel, rappel du soir, bilan, import | Sonnet 5.5 · Moyen (constats), jugement au porteur |

Registres, contrats et recherche entre les étapes : Sonnet 5.5 · Moyen.

## 2. Ordre d'exécution

1. **Étape 1** (socle) : fusionnée (#2), journal du déploiement filtré (#3) ;
   premier déploiement réussi le 3 décembre 2026 à 20 h 42, l'identifiant
   du compte lu dans un secret (#26, D-033) ; la protection par code est
   posée par François et constatée à son essai du 3 décembre ; le serveur
   vérifie lui-même son jeton (#29, D-036), avec deux secrets que François
   a saisis le 4 décembre 2026 ; le secret de l'identifiant du compte est
   posé par François (non vérifié par l'assistant) ; reste les contrôles
   obligatoires dans la protection de `main` (action de François).
2. **Étape 2** (passerelle Android), **en parallèle** de l'étape 1 : elle est
   indépendante du site et porte le principal risque (l'alarme). Prototype
   fusionné (#4), APK publié en pré-version GitHub ; essayé sur le
   téléphone de François le 3 décembre 2026 au soir : les deux façons de
   sonner ont marché, et François garde l'Horloge (D-037). Restent l'essai
   de 10 minutes, au champ, puis la version signée par une clé stable
   (D-012). L'étape 6 avait été codée avant cet essai en gardant les deux
   façons de sonner (D-022, D-023).
3. **Étape 3**, après l'étape 1 (elle en dépend) : en cours, par petites PR
   fusionnées une à une (#5 : cadre, réglages, 31 zones, copie dans
   l'appareil ; #6 : serveur et synchronisation ; #7 : ouverture sans
   réseau ; #8 : export et import d'un fichier ; #9 : « Fermer la
   session »). Son code est fini. La base du serveur est déclarée, sur le
   « vas-y » du porteur du 3 décembre 2026 (#25, D-032), et créée au
   premier déploiement, le même soir (D-033). En ligne, le serveur
   refusait toute demande : il vérifie désormais lui-même le jeton de la
   connexion par code (#29, D-036), avec deux secrets que François a
   saisis le 4 décembre 2026.
   Le bouton des réglages a trois curseurs au lieu de la roue dentée,
   choix de François après son essai (#30, D-038). Sur le « vas-y » du
   porteur du 3 décembre 2026 (21 h 20) pour la reprise du matériel et la
   sauvegarde automatique : la sauvegarde automatique est faite, dans la
   base de la ferme, sans rien créer sur Cloudflare (#32, D-040 ; choix
   de l'assistant, le porteur dormant, modifiable par lui), en ligne le
   4 décembre 2026 à 0 h 16. La reprise du matériel est faite le
   4 décembre 2026 (D-041) : l'écran « Matériel » du module lu dans le
   Chrome du porteur, sans rien y changer ; le tableau de correspondance
   validé par lui, chiffre par chiffre ; les mm/h saisis dans les réglages
   de l'appli en ligne, données de la ferme gardées hors du dépôt. Le code
   de l'étape est fini ; reste l'essai sur le téléphone du porteur.
4. **Étapes 4 et 5**, dans cet ordre (compteurs, puis météo), sur le squelette ;
   une seule étape de code à la fois. Le code de l'étape 4 est fini, en deux
   PR fusionnées l'une après l'autre (#10 : relevés, contrôles, historique ;
   #11 : graphique de consommation et totaux), plus une petite correction
   issue de la recette (#35 : « moins d'un jour » au lieu de « en 0 jour »).
   Le code de l'étape 5 est fini, en deux PR fusionnées l'une après l'autre
   (#12 : commune, lecture et page Météo ; #13 : « Noter la pluie » et
   l'historique des précipitations).
5. **Étape 6** (minuteur et alarme), qui exige la passerelle de l'étape 2 :
   son code est fini, en deux PR fusionnées l'une après l'autre (#14 :
   « Irriguer maintenant », minuteurs multiples, arrêt plus tôt, fin dans
   l'appli ; #15 : l'alarme par la passerelle). « Essayer l'alarme dans
   1 minute » a marché sur le téléphone de François le 3 décembre 2026,
   l'Horloge gardée (D-037) ; reste un vrai départ d'arrosage. Le soir au
   programmateur passe à l'étape 7, son rappel à l'étape 8 (D-022).
6. **Étape 7** (planning), qui consomme le minuteur, la météo et les zones,
   avec le soir au programmateur (D-022) : son code est fini, en quatre PR
   fusionnées l'une après l'autre (D-024) : #16, le planning à remplir ;
   #18, les cases « fait » et le minuteur relié au planning ; #19, le soir
   au programmateur ; #20, la semaine suivante et la reprise automatique.
   Mise en pause le 2 décembre 2026 à la demande de François (garder du
   forfait), reprise le 3 décembre sur son « vas-y ». Reste l'essai sur le
   téléphone de François.
7. **Étape 8** (alertes), prévue en deux PR (D-031), faite en trois. Le
   « vas-y » du porteur du 3 décembre 2026 (14 h 41) couvre les alertes
   dans l'appli, sans le Worker : #24, les réglages, le calcul sur la
   prévision de l'appareil, les bandeaux de la page Météo, « Purgé » et
   « Circuit remis en eau ». La suite a le « vas-y » du porteur du
   3 décembre 2026 (20 h 16), donné avec celui de la base (#25, D-032) :
   #28, les notifications même appli fermée et les heures de silence
   (D-035) ; puis, après le correctif du serveur (#29, D-036), sans lequel
   aucune notification ne s'allume en ligne, et le nouveau dessin du
   bouton des réglages (#30, D-038), demandé par François après son
   essai, #31, le rappel du soir (D-022) et la pastille « notification
   envoyée » (D-039), en ligne le 3 décembre 2026 à 23 h 07. Puis une
   correction (#39) : « Ne plus les recevoir ici », touché dès
   l'ouverture, n'est plus défait par le rappel de l'abonnement, en ligne
   le 4 décembre 2026 à 20 h 48. Puis, à la demande du porteur du
   8 décembre 2026, l'alerte orage (#41, D-042). Code de
   l'étape fini ; reste l'essai sur le téléphone de François : ses deux
   secrets sont saisis depuis le 4 décembre 2026 (D-036).
8. **Étape 9** (exports et bilan), commencée le 3 décembre 2026 sans
   attendre l'étape 8, dont le Worker attend le « vas-y » du porteur : en
   trois PR fusionnées l'une après l'autre (D-028) : #21, les exports en
   tableur ; #22, le bilan de saison et son export ; #23, le rappel
   d'export, une fois par mois (D-030). Code de l'étape fini ; reste
   l'essai sur le téléphone de François, une fois l'appli en ligne.
9. **Étape 10** (recette finale) : commencée le 4 décembre 2026 sur
   l'ordinateur de François, par l'assistant, dans un fil à part (constats
   en partie, voir le bloc de l'étape) ; le reste se joue sur le téléphone.

Règle générale : le code se fait dans un seul fil à la fois ; la documentation
et les contrats peuvent avancer à côté, sans code et sans conflit de fichiers.

## 3. Détail des étapes

### Étape 1 — Socle technique 🟡 fusionné (#2), déployé le 3 décembre 2026

- **Contenu** : outillage (gestionnaire de paquets, TypeScript, lint, tests),
  CI GitHub Actions gratuite, hébergement sur le compte Cloudflare du porteur
  (D-005, autorisé pour cette étape), PWA installable vide, connexion privée
  par code courriel à adresse unique, polices hébergées, charte du module et
  écarts déclarés (contrat § 7 bis), logo piste A (D-006), en-têtes de
  sécurité, budgets de vitesse mesurés (§ 7 quinquies).
- **Sortie attendue** : une PR de socle fusionnée, des jobs de CI nommés, puis
  ajout de ces jobs comme contrôles obligatoires de `main` et décision
  correspondante dans `DECISIONS.md` ; liste des contrôles consignée dans
  `ETAT_DU_PROJET.md`.
- **État** : PR #2 fusionnée le 1er décembre 2026 (`9afb14c`) ; trois jobs :
  « Application », « Parcours navigateur », « Vitesse (Lighthouse mobile) ».
  Journal du déploiement filtré, erreur en annotation (#3, D-011). Premier
  déploiement réussi le 3 décembre 2026 à 20 h 42, à la fusion de #25, avec
  le jeton du porteur ; l'identifiant du compte, montré en clair par GitHub
  en tête du journal public, est désormais lu dans un secret (#26, D-033).
  Fait par François le 3 décembre 2026 vers 21 h : protection par code
  (Cloudflare Access sur l'adresse workers.dev), constatée à son essai du
  soir (en navigation privée, l'adresse demande le code ; connecté,
  l'appli s'ouvre, et s'installe sur l'écran d'accueil du téléphone) ;
  secret `CLOUDFLARE_ACCOUNT_ID` créé, variable du même nom supprimée (non
  vérifié par l'assistant). En ligne, Cloudflare ne transmet pas la parole
  d'Access au serveur, qui refusait donc toute demande : il vérifie
  désormais lui-même le jeton d'Access (#29, D-036), avec deux secrets du
  Worker (`TEAM_DOMAIN`, `POLICY_AUD`) que François a saisis le
  4 décembre 2026 : l'appli échange avec le serveur, constaté le même
  matin dans son Chrome. Reste (François) : essayer qu'une autre adresse
  électronique est refusée ; jobs obligatoires dans la protection de
  `main`, décision correspondante à consigner.
- **Hors périmètre** : toute fonction métier. Le fil du socle touche
  `package.json` et les fichiers de configuration ; les PR de registres les
  évitent.
- **Attend le porteur** : ses secrets et ses réglages Cloudflare (il les saisit
  lui-même).

### Étape 2 — Passerelle Android 🟡 prototype (#4), essayé sur le téléphone (l'Horloge gardée) ; essai de 10 minutes et version signée à faire

- **Contrat** : § 4.2 étage D et § 7 quater. Application Android sans écran,
  installée à la main (APK signé), qui reçoit le lien de l'appli et règle le
  minuteur de l'Horloge ; sans accès au réseau ni aux données.
- **Prototype d'abord** : preuve que l'Horloge sonne **écran verrouillé, appli
  fermée, téléphone en silencieux, en « Ne pas déranger » et en économie de
  batterie**, sans s'arrêter seule (10 minutes au moins), sur le Samsung Galaxy
  A16 du porteur (recette § 8 point 1).
- **Fait (#4, D-012)** : `passerelle-android/`, appli Kotlin sans bibliothèque
  tierce (Android 10 au minimum). Lien versionné `irrigation-ferme://minuteur`
  et `irrigation-ferme://arreter`, plusieurs minuteurs par lien, refus
  expliqués (contrat dans `passerelle-android/README.md`). Deux façons de
  sonner : `horloge`, par défaut (D-004), et `passerelle`, secours mis à
  l'essai (alarme exacte, son en boucle, écran d'arrêt par-dessus l'écran
  verrouillé, « Arrêt » par ligne et « Arrêter tout », jamais d'arrêt tout
  seul). Aucune permission réseau. Écran de l'icône pour les réglages du
  téléphone et les essais. CI `passerelle-android.yml` : construction et
  tests, essai sur un téléphone virtuel Android 16, publication de l'APK en
  pré-version GitHub depuis `main`.
- **Essayé sur le Samsung de François le 3 décembre 2026 au soir (D-037)**
  (guide `appli-simplifiee/passerelle/essai-du-matin.md` des fichiers du
  projet de travail) : installée, ses trois autorisations données ; les
  essais A (l'Horloge) et B (la passerelle) ont sonné à chaque fois,
  téléphone verrouillé, muet et en « Ne pas déranger », sans s'arrêter
  seuls pendant environ une minute d'écoute. François garde l'Horloge, le
  réglage par défaut.
- **Reste** : l'essai de 10 minutes sans arrêt seul, au champ (recette
  § 8, point 1) ; la version signée par une clé stable (D-012). Le lien
  depuis l'appli web est fait à l'étape 6 (#15, D-023).
- **Repli** tant qu'elle n'existe pas : durée en très gros et « Réglez votre
  Horloge sur 43 min ».
- **Risque** : l'installation d'un APK et les réglages du téléphone sont des
  gestes du porteur ; l'assistant ne les fait pas à sa place.

### Étape 3 — Squelette applicatif 🟡 code fini, reprise du matériel faite (D-041), essai sur le téléphone à faire

- Contrat § 7 et § 3 : données sur le serveur (base gratuite) copiées dans le
  téléphone, ouverture sans réseau, trois règles de synchronisation, réglages
  (engrenage), 31 zones et surfaces du plan 2026 (`surfaces-zones.md`),
  reprise **unique** du matériel et des mm/h par lecture du module avec le
  tableau de correspondance (🔶 « vas-y » exprès, ferme réelle), sauvegarde
  automatique hebdomadaire sur Cloudflare (🔶 « vas-y » exprès pour le
  stockage), export et import de fichier.
- **Fait (#5, D-013)** : le cadre de la maquette (trois onglets, encore vides
  avec un « Bientôt ici » ; réglages derrière l'engrenage), les 31 zones
  (`src/metier/zones.ts`) et leurs surfaces du plan 2026, les réglages du
  matériel (mm/h et doses habituelles par matériel, inconnus « — » au
  départ), « Deux lignes dans un bloc » ; règles de validation communes à
  l'appli et au futur serveur (`src/metier/reglages.ts`,
  `src/donnees/lignes.ts`) ; copie dans l'appareil (IndexedDB) et saisies
  mises en attente d'envoi (`src/donnees/magasin.ts`).
- **Fait (#6, D-014)** : le serveur des adresses `/api/*` et la base de la
  ferme (Durable Object SQLite), essayés en local ; la synchronisation en
  arrière-plan, avec les règles a et b du § 7 (la règle c, l'alarme, ne
  dépend d'aucun réseau) ; « Hors réseau », « Connexion expirée » et « Se
  reconnecter », « modifié sur l'ordinateur à 18 h 12 ». La base n'est pas
  créée sur Cloudflare : sans elle, l'appli dit « Le serveur n'est pas encore
  en service » et garde tout dans l'appareil.
- **Fait (#7, D-015)** : l'ouverture sans réseau. Un service worker
  (`src/hors-reseau/`) garde dans l'appareil la page et les fichiers de
  l'appli ; toute adresse de l'appli s'ouvre ensuite sans attendre le
  réseau, et sans réseau ; le serveur et la connexion par code passent
  toujours par le réseau ; une nouvelle version sert dès l'ouverture
  suivante.
- **Fait (#8, D-016)** : le fichier de sauvegarde. « Exporter toutes mes
  données (fichier) » range toutes les données dans un fichier daté ;
  « Importer un fichier de données » les remplace toutes, après
  confirmation, sur les deux appareils (après un échange abouti avec le
  serveur) ; un fichier abîmé ou étranger est refusé sans rien changer.
- **Fait (#9, D-017)** : « Fermer la session », dans la carte « Compte » des
  réglages : les saisies en attente partent d'abord, puis Cloudflare Access
  ferme la session et montre la page de connexion ; les données restent dans
  l'appareil. À vérifier une fois la connexion par code posée.
- **Fait (#30, D-038)** : le bouton des réglages, sur le téléphone, dans le
  menu de l'ordinateur et dans « Choisir la commune », a trois curseurs au
  lieu de la roue dentée de la maquette, choix de François après son
  essai (« ok piste 2 »).
- **Fait (#25, D-032)**, sur le « vas-y » du porteur du 3 décembre 2026
  (20 h 16) : la liaison `FERME` et sa migration passent au niveau principal
  de `wrangler.jsonc` ; Cloudflare a créé la base au premier déploiement,
  le 3 décembre 2026 à 20 h 42 (D-033). Sans la connexion par code, le
  serveur refuse toute demande.
- **Corrigé (#29, D-036)** : en ligne, le serveur refusait toute demande,
  même passée par la connexion par code : Cloudflare ne transmet pas la
  parole d'Access (`ctx.access`) à un Worker qui sert aussi les pages.
  Le serveur vérifie désormais lui-même le jeton d'Access
  (`serveur/acces.ts`), avec deux secrets que François saisit dans les
  réglages du Worker (`TEAM_DOMAIN`, `POLICY_AUD`) ; d'ici là, il répond
  « accès à régler » et l'appli dit « Le serveur n'est pas encore en
  service ». **Vérifié en ligne le 4 décembre 2026**, les deux secrets
  saisis par François : le serveur répond, l'appli de l'ordinateur dit
  « À jour avec le serveur », et une saisie y arrive en quelques secondes.
- **Fait (#32, D-040)**, sur le « vas-y » du porteur du 3 décembre 2026
  (21 h 20) : la sauvegarde automatique. Une copie de toutes les données
  par semaine, au premier échange d'un appareil qui la trouve due, dans la
  base de la ferme (rien de créé sur Cloudflare ; choix modifiable par le
  porteur) ; les 8 dernières gardées ; carte « Sauvegarde automatique »
  des réglages : « Dernière copie », « Sauvegarder maintenant », « Les N
  copies gardées » et « Restaurer cette copie », après confirmation, qui
  remplace tout comme l'import d'un fichier (D-016). Une copie n'écrit que
  ce qui a changé depuis la précédente, pour ménager le forfait gratuit.
  En ligne le 4 décembre 2026 à 0 h 16 ; vérifié en ligne le 4 décembre,
  sur l'ordinateur de François : une copie à la première ouverture, une
  autre par « Sauvegarder maintenant », « Les 2 copies gardées » ;
  « Restaurer cette copie » non joué.
- **Fait (D-041), ferme réelle** : la reprise du matériel et des mm/h
  depuis le module (« vas-y » du 3 décembre 2026, 21 h 20), le 4 décembre.
  L'écran « Matériel » du module lu dans le Chrome du porteur, sans rien
  y changer ; le tableau de correspondance (six lignes : l'aspersion des
  blocs B et BF, celle de chaque tunnel, le goutte-à-goutte) validé par
  lui, chiffre par chiffre ; les mm/h saisis par l'assistant dans les
  réglages de l'appli en ligne et envoyés au serveur. Ce sont des
  données de la ferme : aucun chiffre dans le dépôt. Le module n'ayant
  pas de planche de référence fixe, le porteur a choisi pour les blocs la
  moyenne des planches d'une moitié de bloc, en réglage minimal, arrondie
  au mm/h entier ; pour le goutte-à-goutte, il a préféré au chiffre du
  module celui calculé d'après les gaines posées. Non vérifié : un
  arrosage réel en réglage minimal (le module n'en a aucun pour 2026),
  l'arrivée des chiffres sur le téléphone.
- **Arrivent avec leur étape** : le bouton « Irriguer maintenant » (étape 6)
  et les rubriques des réglages propres aux autres étapes (météo, semaine,
  alertes, programmateur, alarme, exports).

### Étape 4 — Compteurs 🟡 code fini, essai sur le téléphone à faire

- Contrat § 4.6 : deux onglets, relevés à trois décimales, contrôle dans les
  deux sens, compteur remplacé, historique et graphique repliés (bâtons
  simples, un an par défaut), totaux par mois et par année.
- **Fait (#10, D-018)** : l'onglet Compteurs de la maquette (« Eau potable »
  et « Forage ») ; « Nouveau relevé » (date et heure préremplies, index lu à
  trois décimales, virgule acceptée, compteur remplacé et dernier index de
  l'ancien, note) ; volume depuis le relevé précédent, jours et moyenne par
  jour, calculés à partir des relevés (`src/metier/compteurs.ts`) ; index
  incohérent refusé dans les deux sens ; historique replié au départ,
  modification et suppression qui recalculent les volumes ; une ligne par
  relevé, synchronisée comme les réglages.
- **Fait (#11, D-019)** : le graphique de consommation, replié au départ :
  bâtons par semaine (jusqu'à 100 jours) ou par mois, période réglable
  (« 1 mois », « 3 mois », « 1 an » par défaut, « Tout », « De… à… »), le
  volume entre deux relevés réparti sur le temps écoulé, le chiffre d'une
  barre au toucher et au clavier, « Voir en tableau », « — » sous deux
  relevés ou pour un volume inconnu ; les totaux par année sous le
  graphique (`src/metier/consommation.ts`).
- **Corrigé (#35)**, d'après la recette du 4 décembre 2026 sur l'ordinateur
  (étape 10) : entre deux relevés à quelques minutes, le détail du relevé
  et la carte du compteur disaient « en 0 jour » ; ils disent « en moins
  d'un jour ». Les autres durées ne changent pas (« 0,5 jour », « 2 jours ») ;
  la moyenne reste « — » sous un jour d'écart.
- **Reste** : l'essai sur le téléphone de François, une fois l'appli en
  ligne. L'export tableur des relevés arrive à l'étape 9, avec les mêmes
  chiffres.

### Étape 5 — Météo, pluie, historique 🟡 code fini, essai sur le téléphone à faire

- Contrat § 4.1 et § 4.8 : Open-Meteo lu par le téléphone (modèle
  « Automatique »), ET0, pluie, vent, déficit (D-007), « Noter la pluie »,
  historique prévue / estimée / mesurée (la prévision de la veille est gardée
  jour par jour).
- **Fait (#12, D-020)** : la commune de la météo, un réglage (cherchée par
  son nom chez Open-Meteo, choisie d'un toucher, aucune au départ) ; la
  lecture d'Open-Meteo par l'appareil, en arrière-plan (à l'ouverture, au
  retour sur l'appli et du réseau, au changement de commune, sur
  « Actualiser »), gardée dans l'appareil et visible sans réseau avec son
  heure ; la page Météo de la maquette : aujourd'hui, les 7 prochains et
  les 7 derniers jours, avec le temps du jour, les températures, le vent
  moyen et les rafales, la pluie, l'ET0 et le déficit, par jour et en
  cumul, plein champ et sous tunnel (`src/metier/meteo.ts`) ; « Dernière
  lecture », le nom du modèle, « Actualiser ».
- **Fait (#13, D-021)** : « Noter la pluie » (aujourd'hui, hier ou un autre
  jour passé ; mm lus au pluviomètre, virgule acceptée ; note facultative) ;
  la pluie mesurée remplace l'estimation du modèle pour ce jour dans le
  déficit (« pluie mesurée ») ; elle se modifie, change de jour ou se
  supprime ; chaque lecture garde la pluie prévue pour le lendemain
  (collection `previsions`) ; la lecture remonte à 90 jours passés pour la
  pluie estimée ; l'historique des précipitations, replié au départ :
  7, 30 (par défaut) ou 90 jours, aujourd'hui compris, prévue, estimée et
  mesurée séparées, totaux des seuls jours connus, graphique en bâtons
  (prévue et mesurée côte à côte, par jour ou par semaine), « Voir en
  tableau » (`src/metier/pluie.ts`).
- **Reste** : l'essai sur le téléphone de François et la comparaison des
  chiffres avec le module (recette, point 9), une fois l'appli en ligne.
  La première ligne « Aujourd'hui : 3 zones à arroser » arrive avec la
  Semaine (étape 7), le bandeau des alertes avec l'étape 8, l'export en
  tableur des pluies avec l'étape 9.

### Étape 6 — Minuteur et alarme 🟡 code fini (#14, #15), essai de l'alarme réussi ; vrai départ à essayer

- Contrat § 4.2 et § 4.2 ter : « Irriguer maintenant », durée = mm ÷
  mm/h, plusieurs minuteurs ensemble, goutte-à-goutte cochés, règle nord/sud
  en aspersion (D-008), alarme par la passerelle (D-004). Dépend de
  l'étape 2. La liste du soir au programmateur (§ 4.2 bis) passe à
  l'étape 7, qui la calcule à partir du planning ; son rappel de fin de
  journée, une notification, à l'étape 8 (D-022).
- **Fait (#14, D-022)** : « Irriguer maintenant », un gros bouton au-dessus
  des onglets sur le téléphone, dans le menu sur l'ordinateur : aspersion
  (une zone) ou goutte-à-goutte (plusieurs zones cochées, « Tout
  sélectionner », la même dose ou zone par zone, un minuteur par zone
  démarrés ensemble) ; la dose proposée dit d'où elle vient (la dose
  habituelle, en attendant le planning) ; la durée et la fin avant le
  départ ; rien ne démarre sans mm, sans mm/h ou au-delà de 24 heures, ni,
  à l'aspersion, quand l'autre moitié du bloc tourne (sauf « Deux lignes
  dans un bloc »). Une ligne par arrosage (collection `arrosages`), la fin
  calculée, jamais écrite : noté fait à l'heure de fin, même appli fermée
  (`src/metier/arrosages.ts`). Les minuteurs en cours sous la barre du haut,
  sur les deux appareils ; « Arrêter plus tôt » par un appui long, les mm
  du temps écoulé notés au dixième et le rappel d'arrêter aussi l'Horloge.
  Sans passerelle reliée : « Réglez votre Horloge sur 1 h 40 » à chaque
  départ. La fin sur l'appareil qui a démarré : l'appli ouverte sonne
  (écran rouge, bip en boucle, vibration) jusqu'à « Arrêt » (« Arrêter
  tout » quand plusieurs finissent ensemble), l'écran reste allumé ; une
  fin remarquée plus tard est dite sans sonner ; puis la zone suivante en
  une touche (l'autre moitié du bloc, même dose). Dans la Semaine, les
  arrosages d'aujourd'hui, hors planning.
- **Fait (#15, D-023)** : l'alarme par la passerelle. Dans les réglages,
  « Alarme de fin d'arrosage » : l'Horloge du téléphone réglée par la
  passerelle (par défaut, D-004), la passerelle elle-même (secours à
  l'essai), ou sans passerelle (l'Horloge réglée à la main). Sur un
  téléphone Android, le départ confie tous ses minuteurs à la passerelle en
  un seul lien « intent: » de Chrome, et « Arrêter plus tôt » la prévient
  (elle annule sa propre alarme, ou ouvre l'Horloge pour qu'on y arrête le
  minuteur) ; le lien suit exactement le contrat de la passerelle
  (`src/metier/passerelle.ts`). Si elle n'est pas installée, Chrome rouvre
  l'appli à sa page de secours : les arrosages passent « sans passerelle »
  et l'appli dit de régler l'Horloge, avec le bouton « Télécharger la
  passerelle ». Depuis l'ordinateur, l'Horloge se règle à la main.
  « Essayer l'alarme dans 1 minute » dans les réglages.
- **Corrigé (#17)** : l'aspersion d'un tunnel ou d'un bloc fleurs ne
  démarrait pas depuis « Irriguer maintenant » (l'appli lisait « Deux
  lignes dans un bloc », réglage propre aux blocs B) ; la règle nord/sud ne
  regarde plus que les blocs à deux moitiés.
- **Essayé le 3 décembre 2026 (D-037)** : sur le téléphone de François,
  depuis l'appli en ligne, « Essayer l'alarme dans 1 minute », réglage
  Horloge, a marché ; Chrome a ouvert la passerelle sans rien bloquer.
  François garde l'Horloge.
- **Reste** : un vrai départ d'arrosage depuis l'appli, et un arrêt plus
  tôt, au premier arrosage (pour ne pas noter de faux arrosage dans les
  données de la ferme) ; l'essai de 10 minutes (étape 2) ; la recette du
  contrat § 8.

### Étape 7 — Planning de la semaine 🟡 code fini (#16, #18, #19, #20), essai sur le téléphone à faire

- Contrat § 4.3 à § 4.5 bis : deux étapes (cocher, puis jours et mm), totaux
  partagés entre les jours, cases « fait », semaine suivante avec échange
  nord/sud, reprise automatique (D-010), option « Proposer les mm » d'après la
  météo.
- Contrat § 4.2 bis, venu de l'étape 6 (D-022) : « Ce soir, au
  programmateur » (vannes dans l'ordre des zones, durées, total de la nuit,
  avertissement doux au-delà d'une durée réglable, 6 h par défaut, B1 nord
  puis B1 sud en deux passages), « Fait cette nuit ? » le lendemain matin,
  « Faire de jour cette fois ». Avec le planning arrivent aussi, dans le
  minuteur, la part du jour proposée, le « Démarrer » de la ligne du jour,
  la coche de la ligne à la fin et la zone suivante du planning.
- **Découpage (D-024)** : quatre PR, fusionnées l'une après l'autre : le
  planning à remplir ; les cases « fait » et le minuteur relié ; « Ce
  soir, au programmateur » ; la semaine suivante et la reprise
  automatique.
- **Fait (#16, D-024)** : l'onglet Semaine, ouvert sur aujourd'hui, les
  flèches d'une semaine à l'autre, et ses trois listes. « Aspersion » et
  « Goutte-à-goutte », en deux étapes : cocher les zones (31 cases, « Tout
  cocher », « Tout décocher », « Annuler »), puis toucher leurs jours et
  régler le total de mm de la semaine, partagé entre les jours touchés à
  parts égales au dixième, le reste au dernier jour ; la part et la durée
  de chaque jour ; la part d'un jour changée à la main (le total se
  recalcule) ; changer le total remet les parts à égalité ; « Régler les mm
  de la semaine d'un coup » (toutes les zones cochées, une famille, un
  bloc nord et sud). Une ligne par zone, par façon et par semaine
  (collection `planning`, `src/metier/planning.ts`). Le déficit de la
  semaine en tête de l'étape 2 et l'option « Proposer les mm d'après la
  météo » (éteinte par défaut, dans la liste et dans les réglages), qui
  écrit son total à côté de celui de François, avec « Prendre ce chiffre ».
  « Toute la semaine » : aujourd'hui, les jours suivants, les jours passés,
  les zones cochées sans jour signalées, et les arrosages du jour au
  minuteur, hors planning.
- **Fait (#18, D-025)** : les cases « fait ». Chaque ligne dit son prévu
  et son arrosé ; l'arrosé se calcule à partir des minuteurs (allé au bout,
  le minuteur coche sa ligne tout seul ; arrêté plus tôt, « en partie :
  3 mm sur 6 mm », « Démarrer le reste » ou cocher si cela suffit) ;
  cocher = arrosé tel que prévu (collection `coches`) ; décocher une ligne
  remplie par un minuteur efface ses mm, après confirmation.
  « 14 faites sur 22 cette semaine » et « 2 zones d'hier restent à
  faire ». « Toute la semaine » s'ouvre sur les cartes d'aujourd'hui : les
  zones d'hier, « Ce soir, au programmateur » (cochées à la main en
  attendant la PR 3), l'aspersion de jour avec son « Démarrer », le
  goutte-à-goutte du jour branché ensemble (« Démarrer les 2 ensemble »,
  « Fait à la main ») et les arrosages hors planning ; sur l'ordinateur,
  les sept jours en colonnes. « Irriguer maintenant » propose la part du
  jour et dit ce que l'arrosage fera au planning ; arrosée hors planning,
  une zone prévue un autre jour peut cocher ce jour-là ; la zone suivante
  du planning du jour. Une ligne d'hier démarrée aujourd'hui compte pour
  son jour (`jour` noté sur l'arrosage).
- **Fait (#19, D-026)** : le soir au programmateur. « Ce soir, au
  programmateur » : les vannes dans l'ordre des zones, la durée à régler
  et les mm de chacune, le total de la nuit, un avertissement jaune
  au-delà du repère (« Me prévenir si la nuit dépasse », 6 h par défaut,
  dans les réglages) et un autre quand le nord et le sud d'un bloc
  passent la même nuit. Le lendemain matin, « Cette nuit : fait ? » :
  chaque ligne cochée, ou « Pas fait », qui la renvoie au soir même
  (« reportée d'hier ») ; « Tout fait comme prévu » d'une touche.
  « Faire de jour cette fois » passe une ligne à l'aspersion de jour,
  avec « Démarrer », pour ce jour seulement ; « Remettre de nuit » l'y
  ramène. La ligne du jour en tête de la page Météo mène à la Semaine.
  Version des règles 6. Le rappel du soir reste à l'étape 8 (D-022).
- **Pause** : du 2 au 3 décembre 2026, à la demande de François, pour
  garder du forfait ; reprise sur son « vas-y » le 3 décembre.
- **Fait (#20, D-027)** : la semaine suivante et la reprise automatique.
  Réglage « Reprendre la semaine passée automatiquement » allumé (par
  défaut, carte « Nouvelle semaine »), une semaine à venir encore vierge
  montre en aperçu la reprise de la dernière semaine remplie, recalculée
  tant qu'on n'y touche pas, avec « Vider cette semaine » ; elle est
  enregistrée au premier geste ou le lundi à 0 h, une fois l'échange avec
  le serveur abouti (jamais d'écrasement). Une semaine décidée porte une
  marque (collection `semaines`). « Tout remettre pour la semaine
  suivante » : le détail des blocs, « Garder exactement les mêmes
  jours », « Recopier », ou « Remplacer » et « Ajouter », puis
  « Annuler » ; « Reprendre la dernière semaine remplie » sur une semaine
  vide. L'échange nord/sud des blocs arrosés des deux côtés (la semaine
  suivante commence là où est restée la ligne, chaque moitié garde ses
  mm), « Ligne au nord » et « Votre ligne est au nord : commencez par
  B2 nord ? ». Version des règles 7.
- **Reste** : l'essai sur le téléphone de François, une fois l'appli en
  ligne.

### Étape 8 — Alertes météo 🟡 code fini (#24, #28, #31, #41), essai sur le téléphone à faire

- Contrat § 4.7 : gel des cultures cochées, rappel de purge dès 5 °C, rafales
  (éteintes tant que le seuil n'est pas réglé), notification dès que le seuil
  entre dans l'horizon de 3 jours, bandeau à 7 jours. Le rappel facultatif
  « Pensez au programmateur ce soir » (§ 4.2 bis, éteint par défaut) passe
  par le même Worker (D-022). Petit Worker Cloudflare
  gratuit : **sa création demande le « vas-y » exprès du porteur** (donné
  le 3 décembre 2026 à 20 h 16, D-032 ; la veille tourne finalement dans
  le Worker de l'appli, lancée par le réveil de la base, D-035). Les seuils
  de gel sont ceux du module (`seuils-gel-cultures.md`) ; toute correction
  relève du porteur.
- **Découpage (D-031)** : deux PR. La première, les alertes dans l'appli,
  sur le « vas-y » du porteur du 3 décembre 2026 (14 h 41), qui exclut le
  Worker ; la seconde, le Worker de notification, à son « vas-y » exprès,
  donné le 3 décembre 2026 à 20 h 16 : elle se fait en deux PR (D-035),
  les notifications et les heures de silence (#28), puis le rappel du soir
  et la pastille « notification envoyée » (#31, D-039).
- **Fait (#24, D-031)** : les alertes dans l'appli, calculées sur la
  prévision que lit l'appareil. Bandeau rouge « Alerte météo » en haut de
  la page Météo pour aujourd'hui et les 3 jours suivants, bandeau jaune
  « À surveiller » du 4e au 7e jour, « Alerte aujourd'hui » dans la carte
  du jour ; chaque ligne ouvre son réglage. Rubrique « Alertes météo » des
  réglages : le gel des cultures (interrupteur allumé, « Mes cultures en
  place » : les 51 cultures à seuil du jeu commun du module, aucune
  cochée au départ, seuils affichés ; curseur de microclimat de −5 à
  +5 °C), la purge du circuit d'eau (allumée, seuil de 5 °C réglable ;
  « Purgé », commun aux deux appareils, l'éteint pour l'épisode de froid,
  « Circuit remis en eau » la rallume), les rafales (éteintes tant qu'un
  seuil n'est pas confirmé). Patate douce, artichaut et arroche, dans le
  module mais pas sur la fiche, sont reprises telles quelles (D-031). Les
  règles sont dans `src/metier/alertes.ts`.
- **Fait (#28, D-035)** : les notifications, même appli fermée. Dans la
  rubrique « Alertes météo », « Notifications sur ce téléphone » (ou « sur
  cet ordinateur ») : « Recevoir les notifications » (l'accord du
  navigateur, puis l'abonnement de l'appareil au serveur), « Envoyer une
  notification d'essai », « Ne plus les recevoir ici ». Le serveur veille
  toutes les 5 minutes, au réveil de la base de la ferme (une « alarme »
  gratuite ; pas de tâche planifiée, le compte en a déjà 5, le plafond
  gratuit, avec le module), tant qu'un appareil est abonné : prévision
  relue au plus une fois par heure, chaque alerte des 3 jours à venir
  envoyée une fois par jour visé, renvoyée si elle se dégrade de 2 °C ou
  de 10 km/h, avec le texte du bandeau. Messages chiffrés pour l'appareil
  seul, signés par une clé que le serveur tire lui-même : rien à saisir.
  Heures de silence facultatives, éteintes au départ, communes aux deux
  appareils. Les règles sont dans `serveur/veille.ts`, `serveur/web-push.ts`
  et `src/metier/notifications.ts`.
- **En ligne le 3 décembre 2026 à 21 h 48** (#28), mais inopérantes tant
  que le serveur refusait toute demande : corrigé par #29 (D-036), avec
  deux secrets du Worker que François a saisis le 4 décembre 2026.
- **Fait (#31, D-039)** : le rappel du soir « Pensez au programmateur ce
  soir » (§ 4.2 bis), facultatif, éteint par défaut : dans les réglages,
  carte « Programmateur du soir », son interrupteur et son heure (18 h 30
  proposé) ; le même interrupteur dans « Ce soir, au programmateur ». La
  veille du serveur l'envoie une fois par soir, dans l'heure qui suit
  l'heure choisie, seulement si la liste du soir a au moins une vanne, hors
  heures de silence : « Pensez au programmateur ce soir : 3 vannes, 4 h 10
  en tout. » ; un toucher ouvre la Semaine. Le serveur calcule la liste
  par les mêmes fonctions que l'appareil. Et la pastille « notification
  envoyée » du bandeau rouge, quand le serveur dit avoir notifié toutes
  ses alertes. Les règles sont dans `serveur/veille.ts` et
  `src/metier/rappel-du-soir.ts`. Version des règles 10. En ligne le
  3 décembre 2026 à 23 h 07.
- **Corrigé (#39)**, trouvé par un parcours navigateur qui échouait
  parfois : à l'ouverture, l'appli rappelle l'abonnement de l'appareil au
  serveur ; si « Ne plus les recevoir ici » partait avant la fin de ce
  rappel, le serveur pouvait réabonner l'appareil juste après l'avoir
  oublié. « Ne plus les recevoir ici » attend désormais la fin du rappel
  (`src/donnees/notifications.ts`). En ligne le 4 décembre 2026 à
  20 h 48.
- **Fait (#41, D-042)**, à la demande du porteur du 8 décembre 2026
  (écart voulu au contrat § 4.7, « rien d'autre en version 1 ») :
  l'alerte orage. Quand le temps annoncé d'un jour est un orage (codes
  95, 96 et 99 d'Open-Meteo, « Orage » ou « Orage avec grêle » sur la
  page Météo), une ligne, la première de son jour : « Orage annoncé
  demain. Débranchez la pompe d’irrigation et coupez le disjoncteur de
  la pompe du forage au tableau électrique. » En rouge et notifiée une
  fois par jour visé dans les 3 jours, en jaune du 4e au 7e jour, comme
  les autres alertes. Dans la rubrique « Alertes météo » des réglages,
  sous-rubrique « Orage » : un interrupteur, allumé au départ. Les
  règles sont dans `src/metier/alertes.ts`. Version des règles 11.
- **Code de l'étape fini.** **Reste** : l'essai sur le téléphone de
  François, ses deux secrets saisis depuis le 4 décembre 2026 (D-036) :
  allumer les notifications, l'essai, une vraie alerte (dont un orage
  annoncé, D-042), puis le rappel du soir s'il le veut.

### Étape 9 — Exports et bilan 🟡 code fini (#21, #22, #23), essai sur le téléphone à faire

- Contrat § 4.9 : exports CSV (arrosages, compteurs, bilan, et les pluies
  de l'historique des précipitations, § 4.8), bilan de saison
  par zone et par façon d'arroser, mm et m³, rappel d'export (une fois par
  mois au contrat, chaque semaine sur la maquette : une fois par mois
  retenu, sur la recommandation du coordinateur, que le porteur peut
  changer, D-028). L'export et l'import de toutes les données sont faits à
  l'étape 3 (#8).
- **Découpage (D-028)** : trois PR, fusionnées l'une après l'autre : les
  exports en tableur ; le bilan de saison et son export ; le rappel
  d'export. Commencée le 3 décembre 2026 sans attendre l'étape 8, dont le
  Worker attend le « vas-y » du porteur.
- **Fait (#21, D-028)** : les exports en tableur. Un fichier `.csv` par
  sorte de données, prêt pour le tableur français (point-virgule, virgule
  pour les décimales, dates « 06/07/2026 », UTF-8 avec sa marque), sur
  une période au choix (au départ, la saison en cours, du 1er avril à
  aujourd'hui), avec la feuille « Exporter : … » de la maquette (début du
  fichier, ce qu'il compte, « Télécharger le fichier »). Les arrosages
  faits (minuteurs allés au bout ou arrêtés, lignes cochées à la main, au
  programmateur ou en complément, durée d'une ligne cochée d'après le
  mm/h), les relevés des deux compteurs (volume depuis le précédent,
  compteur remplacé, note) et les précipitations jour par jour (prévue,
  estimée, mesurée, note) ; depuis les réglages (« Fichiers et
  tableurs »), l'onglet Compteurs et l'historique des précipitations. Une
  note qui commence comme une formule est précédée d'une apostrophe. Les
  règles sont dans `src/metier/tableur.ts`, `src/metier/exports.ts` et
  `src/metier/arrosages-faits.ts`.
- **Fait (#22, D-029)** : le bilan de saison et son export. Une page
  ouverte depuis la Semaine, en pleine page, sur trois périodes (la
  saison en cours au départ, l'année précédente, les 12 derniers mois) :
  les m³ estimés des arrosages (mm × surface de la zone, au m³ près,
  « — » quand aucune surface n'est connue) et, à côté, jamais rapprochés,
  les m³ lus aux deux compteurs, comptés comme le graphique de l'onglet
  Compteurs (D-019), avec les relevés qui bornent le total ou pourquoi
  « — » ; puis une ligne par zone et par façon (aspersion d'abord) :
  surface, mm des arrosages faits comptés comme le tableur des arrosages,
  m³ estimés, arrosages aux mm inconnus signalés. Son tableur, sur la
  période de la page : les zones, puis les compteurs. Les règles sont
  dans `src/metier/bilan.ts`.
- **Fait (#23, D-030)** : le rappel d'export, une fois par mois. Un
  mois après le dernier fichier de toutes les données (le même jour du
  mois suivant ; sans fichier, un mois après la plus ancienne donnée
  notée), un bandeau sur la page Météo : le dernier fichier, « Exporter le
  fichier », tout de suite, ou « Plus tard », une semaine. Le dernier
  export et le report sont des données de la ferme, communes aux deux
  appareils, et le fichier contient son propre export. Pas de
  notification. La carte « Fichiers et tableurs » des réglages dit le
  dernier fichier. Les règles sont dans `src/metier/rappel-export.ts`.
- **Reste** : l'essai sur le téléphone de François, une fois l'appli en
  ligne.

### Étape 10 — Recette finale 🟡 commencée sur l'ordinateur (4 décembre 2026)

- Contrat § 8 (18 points), sur la version déployée seulement, sur le téléphone
  de référence (Samsung Galaxy A16) et à 1440 px ; sécurité et vitesse
  chiffrées. L'assistant fait les constats, le porteur juge ce que lui seul
  peut juger (alarme, lisibilité au soleil).
- **Fait en partie, le 4 décembre 2026 de 9 h 14 à 9 h 20**, par l'assistant,
  dans le Chrome de l'ordinateur de François, sur son accord du matin, dans
  un fil à part (Sonnet 5.5 · Moyen) ; les données d'essai ont été
  supprimées. **Conformes** : la synchronisation (une saisie, une
  suppression, un planning et un décochage arrivent sur le serveur en
  quelques secondes) ; les compteurs (deux onglets, historique et graphique
  repliés, un an par défaut, volumes justes, index incohérents refusés,
  totaux par mois et par année) ; le partage des mm entre les jours
  (10 mm sur 3 jours = 3,3 + 3,3 + 3,4 ; 30 mm = 10 + 10 + 10 ; un jour
  décoché repartage le reste) ; la semaine suivante en aperçu ; la
  sauvegarde automatique et « Sauvegarder maintenant » ; en partie, la
  sécurité (sans connexion, le serveur renvoie à la page de connexion ; un
  faux jeton est refusé ; en-têtes de protection présents) et la vitesse
  (page d'accueil chargée en 72 ms sur l'ordinateur, cache chaud).
  **Écarts** : le détail d'un relevé dit « en 0 jour » quand deux relevés
  sont à quelques minutes d'intervalle ; reformulé par #35 (« en moins
  d'un jour »). Sans commune, la page Météo ne montre que « Choisissez d'abord
  votre commune » : conforme au contrat, mais « Noter la pluie » n'est
  alors pas joignable. Une ligne de semaine sans contenu reste sur le
  serveur après les essais, sans effet visible. **Non joués** : la météo,
  la pluie et les alertes (aucune commune sur le serveur), les durées, le
  minuteur et l'alarme (aucun mm/h ce matin-là, saisis ensuite par la
  reprise du matériel, D-041), les notifications, les exports, l'import et
  la restauration, le bilan, le rappel d'export, le travail sans réseau et
  la double modification, la lisibilité, l'essai de 10 minutes.
- **Suite, le 4 décembre 2026 de 9 h 47 à 10 h 00**, mêmes conditions (lecture
  seule, sauf mention) : **la commune saisie sur le téléphone est arrivée**
  sur le serveur et sur l'ordinateur dès que le téléphone a renvoyé ses
  saisies (le constat de 9 h 14, « aucune commune sur le serveur », datait
  d'avant ce renvoi). **Durées conformes au calcul** avec les mm/h du
  porteur : 10 mm sur un bloc à 9 mm/h = 1 h 07 ; 5 mm sur un tunnel à
  10 mm/h = 30 min (comparaison avec le module non faite). **Page Météo** :
  sommes de pluie, d'ET0 et de déficit recalculées justes, pluie dite
  « estimée par le modèle, pas mesurée », bandeau rouge jusqu'à 3 jours et
  jaune du 4e au 7e jour, seules les cultures cochées citées.
  **Notifications sur l'ordinateur** : autorisation donnée dans Chrome par
  le porteur, notification d'essai affichée. **Exports et restauration**
  (sur l'accord exprès du porteur) : les trois exports téléchargés et
  relus (en-têtes, accents, JSON valide) ; une copie fraîche, puis
  restauration de la plus récente : mm/h, commune et cultures cochées
  intacts, « À jour avec le serveur ». **« Moins d'un jour »** (#35)
  vérifié en ligne ; à la première ouverture après un déploiement,
  l'ancienne version est encore servie, la nouvelle apparaît après un
  rechargement. Données d'essai supprimées. **Non joués** : notification
  réelle de gel, rappel du soir, heures de silence, import d'un fichier,
  restauration sur le téléphone, bilan, minuteur, alarme et arrêt anticipé
  (il faut un vrai départ d'arrosage), goutte-à-goutte, sans réseau, double
  modification, comparaison avec le module, lisibilité, essai de 10 minutes.
- **Sur le téléphone, le soir du 4 décembre 2026** : le porteur répond qu'il a
  fait les essais du minuteur, de l'alarme, des notifications et de la
  lisibilité au soleil et que « rien n'a gêné », que « ça a l'air de marcher
  pas trop mal ». C'est sa parole, sans chiffre ni capture : le minuteur
  d'un vrai arrosage, la durée de l'alarme (essai de 10 minutes, point 1), le
  travail sans réseau, la double modification, la comparaison avec le module,
  les contrastes et tailles mesurés, la vitesse sur le téléphone ne sont pas
  mesurés. À reprendre à la recette finale ou à relever par le porteur s'il
  le souhaite.

## 4. Points ouverts

- Contrat rangé dans `docs/contrat-appli-simplifiee.md` (D-034) ; reste à
  trancher, par François, s'il veut corriger le texte (version 4) pour les
  écarts listés dans D-034, ou le garder tel quel jusqu'à la recette.
- Jobs verts obligatoires dans la protection de `main` : action de François
  (la CI existe depuis #2, elle ne bloque pas encore la fusion).
- Jeton d'API Cloudflare : posé par François, premier déploiement fait le 3
  décembre 2026 (D-033).
- Passerelle Android : outillage et signature tranchés (D-012), appel depuis
  l'appli fait (#15, D-023), essayée sur le téléphone de François le
  3 décembre 2026, l'Horloge gardée (D-037). Restent l'essai de
  10 minutes, au champ, et la clé stable de la version signée.
- Connexion par code vue du serveur (D-036) : les deux secrets du Worker
  sont saisis par François le 4 décembre 2026. La commune choisie sur le
  téléphone est arrivée sur le serveur et sur l'ordinateur dès que le
  téléphone a ouvert l'appli (constaté le 4 décembre 2026 à 9 h 47) : vérifié.
- Les jobs de la passerelle ne tournent que si elle change : ne pas les
  ajouter aux contrôles obligatoires de `main`.
- Le compte Cloudflare est au plafond gratuit des tâches planifiées (5 sur
  5, toutes au module, lu dans son dépôt le 3 décembre 2026) : l'appli
  n'en a pas et n'en ajoute pas ; un travail régulier passe par le réveil
  de sa base (D-035). En ajouter une demanderait d'en retirer une au
  module (réglage Cloudflare, au porteur).
