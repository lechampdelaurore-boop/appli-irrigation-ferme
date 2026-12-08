# État du projet

Dernière mise à jour : 8 décembre 2026.

Point d'entrée d'une reprise de travail : l'état **constaté** du dépôt, pas
une intention. Le détail est dans `ROADMAP.md` et `DECISIONS.md`.

## Où on en est

Section courte à lire d'abord à la reprise. Toute PR qui change l'état du
projet la met à jour.

- **Le dépôt existe depuis le 1er décembre 2026** (public, PolyForm Shield,
  `main` protégée, D-002) ; il contient le README, la licence, le socle (#2),
  les cinq registres (#1), le prototype de la passerelle Android (#4), le
  squelette de l'appli (#5 à #9), l'onglet Compteurs (#10 et #11), la
  page Météo (#12 et #13), le minuteur (#14, corrigé par #17), l'alarme
  par la passerelle (#15), le planning de la semaine (#16, #18, #19
  et #20), les exports en tableur (#21), le bilan de saison (#22), le
  rappel d'export (#23), les alertes météo dans l'appli (#24), la
  base du serveur déclarée pour le premier déploiement (#25) et
  l'identifiant du compte Cloudflare lu dans un secret (#26), puis le
  contrat de l'appli rangé dans `docs/` (D-034), puis les notifications
  des alertes météo, même appli fermée, avec les heures de silence (#28),
  puis la vérification par le serveur lui-même du jeton de la connexion
  par code (#29, D-036), puis le bouton des réglages redessiné, trois
  curseurs au lieu de la roue dentée (#30, D-038), puis le rappel du soir
  « Pensez au programmateur ce soir » et la pastille « notification
  envoyée » (#31, D-039), puis la sauvegarde automatique (#32, D-040),
  puis deux parcours navigateur des minuteurs qui échouaient s'ils
  partaient juste avant minuit, corrigés (#33) ; puis, sans code, la
  reprise du matériel, consignée (#34, D-041) ; puis « moins d'un jour »
  au lieu de « en 0 jour » entre deux relevés proches (#35) ; puis
  « Ne plus les recevoir ici » qui n'est plus défait par le rappel de
  l'abonnement parti à l'ouverture (#39) ; puis le parcours navigateur de
  l'import sans réseau, qui perdait parfois son clic, corrigé avec ceux
  des exports (#40) ; puis l'alerte orage, demandée par le porteur le
  8 décembre (#41, D-042).
  **Aucun secret.**
- **L'alerte orage (8 décembre 2026, #41, D-042)**, à la demande du
  porteur (18 h 09) : quand la prévision annonce un orage pour un jour,
  une ligne dans le bandeau de la page Météo, la première de son jour :
  « Orage annoncé demain. Débranchez la pompe d’irrigation et coupez le
  disjoncteur de la pompe du forage au tableau électrique. » Comme les
  autres alertes : rouge et notifiée dans les 3 jours, jaune du 4e au
  7e jour ; interrupteur « Orage » dans « Alertes météo », allumé au
  départ. Codée en Opus 5.5 · Max, réglage accepté par le porteur.
  **Non vérifié** : un vrai orage annoncé, en ligne, sur son téléphone.
- **Développement repris le 3 décembre 2026**, sur le « vas-y » du
  porteur, après un jour de pause (le 2 décembre, pour garder du
  forfait) : le code de l'étape 7 est fini avec la semaine suivante et
  la reprise automatique (#20). En attendant le « vas-y » de l'étape 8,
  l'étape 9 (exports et bilan) a été faite en trois PR (D-028) : les
  exports en tableur (#21), le bilan de saison et son export (#22), et
  le rappel d'export une fois par mois (#23, D-030). **Le code de
  l'étape 9 est fini** ; reste son essai sur le téléphone du porteur.
  Puis, sur le « vas-y » du porteur du 3 décembre à 14 h 41 pour les
  alertes **sans le Worker**, la première PR de l'étape 8 (#24, D-031) :
  les alertes météo dans l'appli. Puis, sur le « vas-y » du porteur du
  3 décembre à 20 h 16 pour **la base de données et le Worker des
  alertes** : la base du serveur, déclarée pour être créée au premier
  déploiement (#25, D-032) ; puis les notifications des alertes, même
  appli fermée, et les heures de silence (#28, D-035), sans second Worker
  ni tâche planifiée : la base de la ferme lance elle-même la veille, à
  son réveil, toutes les 5 minutes. Puis, après le correctif du serveur
  (#29, D-036) et le nouveau dessin du bouton des réglages (#30, D-038),
  demandé par le porteur après son essai, le rappel du soir et la
  pastille « notification envoyée » (#31, D-039). **Le code de l'étape 8
  est fini** ; reste son essai sur le téléphone du porteur, ses deux
  secrets saisis depuis le 4 décembre (D-036). Puis, sur le « vas-y » du
  porteur du
  3 décembre à 21 h 20 pour la reprise du matériel et la sauvegarde
  automatique, et sa demande de travailler la nuit en autonomie : la
  sauvegarde automatique (#32, D-040), dans la base de la ferme, sans rien
  créer sur Cloudflare (choix de l'assistant, modifiable par le porteur).
  **La reprise du matériel est faite le 4 décembre** (D-041) : l'écran
  « Matériel » du module lu dans le Chrome du porteur, sans rien y
  changer ; le tableau de correspondance validé par lui, chiffre par
  chiffre (pour le goutte-à-goutte, il a préféré au chiffre du module
  celui calculé d'après les gaines posées) ; les mm/h saisis par
  l'assistant dans les réglages de l'appli en ligne, envoyés au serveur
  et relus sur lui. Ce sont des données de la ferme : aucun
  chiffre n'entre dans le dépôt, et le code ne change pas. **Le code de
  l'étape 3 est fini** ; reste son essai sur le téléphone du porteur.
- **La recette sur l'ordinateur a commencé le 4 décembre 2026** (étape
  10, constats de l'assistant dans le Chrome du porteur, en partie) :
  synchronisation, compteurs, partage des mm entre les jours, aperçu de la
  semaine suivante, sauvegarde automatique et « Sauvegarder maintenant »
  conformes ; sécurité et vitesse en partie ; deux petits écarts : « en
  0 jour » entre deux relevés proches, corrigé (#35, « en moins d'un
  jour »), et, sans commune, « Noter la pluie » n'est pas joignable. La
  suite du matin (commune arrivée du téléphone, durées, page Météo,
  notification d'essai sur l'ordinateur, exports et restauration, « moins
  d'un jour » vérifié en ligne) est conforme ; le minuteur, l'alarme et
  le reste du téléphone restent à jouer ; le détail est dans
  `ROADMAP.md`, étape 10. **Le soir du 4 décembre, le porteur dit avoir fait
  sur son téléphone les essais du minuteur, de l'alarme, des notifications et
  de la lisibilité au soleil : « rien n'a gêné »** (sa parole, sans chiffre) ;
  restent l'essai de 10 minutes au champ, le travail sans réseau, la
  double modification, la comparaison avec le module et les mesures chiffrées.
- **L'appli est en ligne depuis le 3 décembre 2026 à 20 h 42** : le
  porteur a posé son jeton et les variables de dépôt, et le premier
  déploiement a réussi à la fusion de #25 (D-033). Cloudflare a créé la
  base de la ferme. **La connexion par code (Cloudflare Access) est posée
  par le porteur** (le 3 décembre vers 21 h, heure de Paris) **et
  constatée à son essai du soir** : en navigation privée, l'adresse
  demande le code ; connecté, l'appli s'ouvre. Le secret
  `CLOUDFLARE_ACCOUNT_ID` est posé aussi, la variable du même nom
  supprimée : **non vérifié par l'assistant**, qui n'a pas accès à l'API
  des secrets et ne peut pas joindre le site. Le journal du premier déploiement
  montrait l'identifiant du compte (variable de dépôt, que GitHub ne
  masque pas) ; il a été effacé avec l'accord du porteur (ses journaux
  répondent « introuvable » à l'API), et le déploiement qui suit #26 est
  vert (3 décembre, 21 h 13 heure de Paris, job « Déploiement Cloudflare »).
  Son journal a été relu par l'assistant (API des journaux de GitHub, le
  3 décembre, sans l'afficher) : l'identifiant du compte y est masqué
  (« *** »). Le déploiement qui suit le rangement du contrat (#27) est vert
  aussi (3 décembre, 21 h 24 heure de Paris), comme ceux qui suivent les
  notifications (#28 ; 3 décembre, 21 h 48 heure de Paris), le correctif
  du serveur (#29 ; 22 h 23), le bouton des réglages (#30 ; 22 h 41) et
  le rappel du soir (#31 ; 23 h 07), la sauvegarde automatique (#32 ;
  le 4 décembre à 0 h 16), les deux parcours des minuteurs corrigés
  (#33 ; 0 h 41), la reprise du matériel consignée (#34 ; 9 h 38),
  « en moins d'un jour » (#35 ; 9 h 56) et la suite de la recette sur
  l'ordinateur consignée (#36 ; 10 h 08), vérifiés job par job. Après la
  fusion de #38 (registres seuls, le 4 décembre à 20 h 30), le parcours
  navigateur « sans réseau, l'import attend le retour du réseau » a
  échoué sur `main`, une fois sur l'ordinateur (le bouton « Importer un
  fichier de données » n'a pas ouvert le choix du fichier), et le
  déploiement a été sauté, #38 ne changeant aucun fichier de l'appli.
  Cause trouvée : au retour du réseau, la carte des copies, juste
  au-dessus du bouton, grandit pendant le clic ; le parcours est corrigé
  (#40), l'appli ne change pas. La correction de « Ne plus les recevoir
  ici » (#39) est en ligne depuis le 4 décembre à 20 h 48, vérifiée job
  par job ; le déploiement qui suit #40 est vert aussi (4 décembre,
  21 h 15, vérifié job par job le 8 décembre), sans changer l'appli :
  l'appli en ligne est celle de #39.
- **En ligne, le serveur refusait toute demande de l'appli** (constaté à
  l'essai du porteur, le 3 décembre vers 21 h 55, dans le Chrome de son
  ordinateur : « acces-absent ») : la commune choisie sur le téléphone
  n'arrivait pas sur l'ordinateur, les notifications ne pouvaient pas
  s'allumer, et les réglages disaient « Le serveur n'est pas encore en
  service ». Cloudflare ne transmet pas la parole d'Access (`ctx.access`)
  à un Worker qui sert aussi les pages de l'appli. **Corrigé par #29
  (D-036)** : le serveur vérifie lui-même le jeton d'Access, avec deux
  secrets que **le porteur saisit lui-même** dans les réglages du Worker,
  `TEAM_DOMAIN` et `POLICY_AUD` (type « Secret ») ; tant qu'ils manquent,
  il répond « accès à régler » et l'appli dit toujours « pas encore en
  service ». **Les deux secrets sont saisis par le porteur le 4 décembre
  2026** (vers 9 h) : **vérifié en ligne le même matin**, dans son Chrome,
  l'appli de l'ordinateur dit « À jour avec le serveur » (9 h 18 et
  9 h 22) et une saisie arrive sur le serveur en quelques secondes. La
  commune choisie sur le téléphone le 3 décembre n'est pas encore arrivée
  sur le serveur : à revoir quand le téléphone aura ouvert l'appli.
- **Cahier des charges** : version 3 du 1er décembre 2026, plus aucune question
  ouverte ; **maquette version 17 validée par le porteur le 1er décembre à
  21 h 56** (D-003). **Le contrat est rangé dans le dépôt** :
  `docs/contrat-appli-simplifiee.md`, texte de la version 3 inchangé (D-034).
  La même décision liste huit écarts constatés entre ce texte et les
  décisions D-012 à D-033 (sonnerie, rappel du soir, notifications,
  51 cultures, reprise du matériel et sauvegarde automatique, ordre des
  étapes, connexion par code, mentions datées) ; le contrat n'est pas
  réécrit, le porteur tranche s'il veut une version 4.
- **Socle technique fusionné le 1er décembre 2026 (PR #2, commit `9afb14c`)** :
  outils, contrôles de PR, page d'accueil vide, polices, charte, logo, hébergement
  Cloudflare préparé (étape 1 de la roadmap, D-005). **Premier déploiement
  réussi le 3 décembre 2026 à 20 h 42** (D-033), avec le jeton que le
  porteur a saisi lui-même dans les secrets GitHub (l'assistant ne le voit
  jamais) et la variable de dépôt `CLOUDFLARE_DEPLOY` à `true` ; chaque
  fusion dans `main` redéploie l'appli, contrôles verts.
- **Journal du déploiement filtré (#3, D-011)** : le job passe par
  `scripts/deployer.sh`, qui masque l'identifiant du compte et toute adresse
  électronique dans le journal, public sur ce dépôt, et recopie une erreur de
  déploiement dans une annotation lisible par l'API des contrôles. Le jeton est
  un jeton personnalisé à droits minimaux (Workers Scripts en édition, Account
  Settings en lecture). GitHub écrit aussi l'environnement de chaque pas en
  tête du journal, sans masquer une variable de dépôt : l'identifiant du
  compte est donc lu dans un secret (#26, D-033).
- **Trois jobs de CI existent depuis le socle** : « Application », « Parcours
  navigateur » et « Vitesse (Lighthouse mobile) » (`.github/workflows/ci.yml`).
  La passerelle a les siens (`.github/workflows/passerelle-android.yml`) :
  « Passerelle · construction et tests », « Passerelle · essai sur téléphone
  virtuel » et « Passerelle · publication de l'APK » ; ils ne tournent que si
  elle change et ne doivent pas être rendus obligatoires.
- **Passerelle Android, prototype (#4, D-012)** : étape 2, l'alarme (D-004),
  risque principal du projet. Petite appli dans `passerelle-android/`, sans
  accès au réseau, construite, contrôlée et essayée sur un téléphone virtuel
  Android 16 par la CI, publiée depuis `main` en pré-version GitHub
  (`passerelle-v0.1.0`, APK téléchargeable depuis le téléphone). Deux façons
  de sonner : l'Horloge (D-004, par défaut) et la passerelle elle-même
  (secours mis à l'essai). L'appli l'appelle depuis #15 (D-023).
  **Essayée sur le téléphone du porteur le 3 décembre 2026 au soir** :
  installée, ses trois autorisations données ; les deux façons de sonner
  ont marché à chaque fois, téléphone verrouillé, muet et en « Ne pas
  déranger », sans arrêt seul pendant environ une minute d'écoute ;
  « Essayer l'alarme dans 1 minute », depuis l'appli en ligne, a marché
  aussi. **Le porteur garde l'Horloge** (D-037), le réglage par défaut.
  **L'essai de 10 minutes reste à faire, au champ : non vérifié.**
- **Squelette applicatif, première partie (#5, étape 3, D-013)** : le cadre
  de la maquette (trois onglets, Météo, Semaine et Compteurs, vides au
  départ avec un « Bientôt ici », Compteurs rempli depuis #10, Météo depuis
  #12 ; les réglages
  derrière l'engrenage, trois curseurs depuis #30, D-038), les 31 zones
  et leurs surfaces du plan 2026, les mm/h et doses habituelles par matériel
  (inconnus, écrits « — », tant que la reprise du module n'est pas faite),
  « Deux lignes dans un bloc ». Les saisies sont vérifiées, gardées dans
  l'appareil (IndexedDB) et mises en attente d'envoi au serveur.
- **Serveur et synchronisation, préparés (#6, étape 3, D-014)** : un petit
  serveur pour les seules adresses `/api/*` (`serveur/`) et la base de la
  ferme (Durable Object SQLite), essayés en local avec une vraie base ; la
  synchronisation en arrière-plan (saisie jamais perdue ; la plus récente
  gagne, ligne par ligne, et l'appli le dit) ; « Hors réseau », « Connexion
  expirée » et « Se reconnecter ». **La base est déclarée pour le premier
  déploiement (#25, D-032)**, sur le « vas-y » du porteur du 3 décembre :
  Cloudflare l'a créée au premier déploiement, le 3 décembre à 20 h 42
  (D-033). Tant que
  la connexion par code n'est pas posée, le serveur refuse toute demande
  (personne ne lit ni n'écrit la base) et l'appli dit « Le serveur n'est
  pas encore en service », en gardant tout dans l'appareil.
- **Ouverture sans réseau (#7, étape 3, D-015)** : un service worker
  (`src/hors-reseau/`) garde dans l'appareil la page et les fichiers de
  l'appli (9 fichiers, environ 155 Ko avec #8) ; après une première visite,
  l'appli s'ouvre sans réseau, à toutes ses adresses, en moins d'une seconde
  dans les parcours navigateur ; le serveur et la connexion par code passent
  toujours par le réseau ; une nouvelle version sert dès l'ouverture
  suivante.
- **Fichier de sauvegarde (#8, étape 3, D-016)** : dans les réglages,
  « Fichiers et tableurs » : « Exporter toutes mes données (fichier) »
  range toutes les données dans un fichier daté, avec les téléchargements ;
  « Importer un fichier de données » les remplace toutes par celles d'un tel
  fichier, après confirmation, sur les deux appareils (l'import attend un
  échange abouti avec le serveur ; tant que le serveur n'est pas en
  service, il ne vaut que pour l'appareil, et le dit). Un fichier abîmé ou étranger est
  refusé sans rien changer. Le rappel d'export, **une fois par mois**
  (D-028, recommandation retenue, que le porteur peut changer), est venu
  avec la troisième PR de l'étape 9 (#23, D-030, plus bas).
- **« Fermer la session » (#9, étape 3, D-017)** : dans les réglages, carte
  « Compte » ; les saisies en attente partent d'abord, puis Cloudflare
  Access ferme la session et montre la page de connexion ; les données
  restent dans l'appareil. **Le code de l'étape 3 est fini** ; la base du
  serveur a son « vas-y » depuis le 3 décembre (#25, D-032) ; la reprise
  du matériel et la sauvegarde automatique ont le leur depuis le
  3 décembre à 21 h 20 : la sauvegarde automatique est faite (#32, plus
  bas), la reprise du matériel et des mm/h depuis le module aussi, le
  4 décembre, sans code (D-041).
- **Compteurs (#10 et #11, étape 4, D-018 et D-019)** : l'onglet Compteurs
  de la maquette, « Eau potable » et « Forage ». « Nouveau relevé » : date et
  heure préremplies, index lu en m³ à trois décimales (virgule acceptée),
  « Compteur remplacé » et le dernier index de l'ancien compteur
  (facultatif), note. L'appli calcule le volume depuis le relevé précédent,
  les jours et la moyenne par jour (« — » sous un jour) ; un index
  incohérent est refusé dans les deux sens, avec un message ; l'historique,
  replié au départ, permet de modifier et de supprimer un relevé, et les
  volumes se recalculent. Les relevés sont gardés dans l'appareil et
  synchronisés comme les réglages. Le graphique de consommation (#11),
  replié au départ : un an par défaut, une barre par mois ou par semaine, le
  volume réparti sur le temps écoulé entre deux relevés, le chiffre d'une
  barre au toucher, « Voir en tableau », « — » pour ce qui n'est pas connu ;
  les totaux par année dessous. **Le code de l'étape 4 est fini.**
- **Météo (#12 et #13, étape 5, D-020 et D-021)** : la commune de la
  météo est un réglage (carte « Météo », en tête des réglages) : cherchée
  par son nom chez Open-Meteo, choisie d'un toucher ; aucune au départ, et
  rien n'est demandé à personne tant qu'elle n'est pas choisie. L'appareil
  lit lui-même Open-Meteo, en arrière-plan (modèle « Automatique », 90 jours
  passés depuis #13, aujourd'hui et 7 à venir) et garde la dernière lecture,
  visible sans réseau avec son heure. La page Météo de la maquette :
  aujourd'hui, les 7 prochains et les 7 derniers jours, avec le temps du
  jour, les températures, le vent moyen et les rafales, la pluie, l'ET0 et
  le déficit (ET0 − pluie), par jour et en cumul, plein champ et sous
  tunnel (D-007) ; « Dernière lecture », le nom du modèle, « Actualiser ».
  La politique de sécurité du site permet les deux seules adresses
  d'Open-Meteo. « Noter la pluie » (#13) : les mm lus au pluviomètre,
  aujourd'hui, hier ou un autre jour passé, avec une note ; la pluie notée
  remplace l'estimation du modèle pour ce jour dans le déficit (« pluie
  mesurée ») ; elle se modifie, change de jour ou se supprime. Chaque
  lecture garde la pluie prévue pour le lendemain. L'historique des
  précipitations, replié au départ : 7, 30 (par défaut) ou 90 jours,
  aujourd'hui compris ; prévue, estimée et mesurée, jamais mélangées ; les
  totaux des seuls jours connus ; un graphique en bâtons (prévue et mesurée
  côte à côte, par jour ou par semaine) et son tableau. **Le code de
  l'étape 5 est fini** ; l'export en tableur des pluies est venu avec
  l'étape 9 (#21).
- **Minuteur (#14, étape 6, 1re partie, D-022)** : « Irriguer
  maintenant », un gros bouton au-dessus des onglets sur le téléphone,
  dans le menu sur l'ordinateur. À l'aspersion, une zone ; au
  goutte-à-goutte, plusieurs zones cochées, la même dose ou zone par
  zone, un minuteur par zone démarrés ensemble. La dose proposée dit d'où
  elle vient (la dose habituelle, en attendant le planning) ; durée =
  mm ÷ mm/h ; rien ne démarre sans mm, sans mm/h, au-delà de 24 heures,
  ni, à l'aspersion, quand l'autre moitié du bloc tourne (D-008, sauf
  « Deux lignes dans un bloc » ; un tunnel ou un bloc fleurs, sans autre
  moitié, n'est pas concerné : #17 corrige leur départ à l'aspersion, qui
  cassait l'écran). Une ligne par arrosage (collection
  `arrosages`), la fin calculée : allé au bout, l'arrosage est noté fait à
  son heure de fin, même appli fermée. Les minuteurs en cours sous la
  barre du haut, sur les deux appareils ; « Arrêter plus tôt » par un appui
  long, les mm du temps écoulé notés au dixième, avec le rappel d'arrêter
  aussi l'Horloge. Sans passerelle, chaque départ dit « Réglez votre
  Horloge sur 1 h 40 » ; l'appli ouverte sonne aussi à la fin (écran
  rouge, bip, vibration, jusqu'à « Arrêt »), mais ce n'est pas l'alarme :
  elle ne sonne pas écran verrouillé. Puis la zone suivante en une touche
  (l'autre moitié du bloc, même dose) ; dans la Semaine, les arrosages
  d'aujourd'hui. Le soir au programmateur passe à l'étape 7, son rappel à
  l'étape 8.
- **Alarme par la passerelle (#15, étape 6, 2e partie, D-023)** : dans les
  réglages, « Alarme de fin d'arrosage » : l'Horloge du téléphone réglée
  par la passerelle (par défaut, D-004), la passerelle elle-même (secours à
  l'essai) ou sans passerelle. Sur un téléphone Android, le départ confie
  tous ses minuteurs à la passerelle en un seul lien « intent: » de Chrome,
  et « Arrêter plus tôt » la prévient (elle annule sa propre alarme, ou
  ouvre l'Horloge pour qu'on y arrête le minuteur) ; le lien suit
  exactement le contrat de la passerelle. Si elle n'est pas installée,
  Chrome rouvre l'appli à sa page de secours : les arrosages passent « sans
  passerelle » et l'appli dit de régler l'Horloge, avec le bouton
  « Télécharger la passerelle ». Depuis l'ordinateur, l'Horloge se règle à
  la main. « Essayer l'alarme dans 1 minute » dans les réglages. Le choix
  final entre l'Horloge et la passerelle revient au porteur après son
  essai. **Le code de l'étape 6 est fini.**
- **Planning de la semaine, 1re partie (#16, étape 7, D-024)** : l'onglet
  Semaine, du lundi au dimanche, ouvert sur aujourd'hui, avec des flèches
  pour changer de semaine et trois listes, « Aspersion »,
  « Goutte-à-goutte » et « Toute la semaine ». Dans chacune des deux
  premières, deux étapes : 1) cocher les zones arrosées de cette façon
  cette semaine (« Tout cocher », « Tout décocher », « Annuler ») ; 2)
  toucher leurs jours (sept pastilles) et régler le total de mm de la
  semaine, que l'appli partage entre les jours touchés, à parts égales au
  dixième, le reste au dernier jour ; chaque jour montre sa part, la ligne
  sa durée. La part d'un jour se change à la main (le total se recalcule,
  ce jour ne bouge plus) ; changer le total remet les parts à égalité ;
  « Régler les mm de la semaine d'un coup » pour toutes les zones cochées,
  une famille ou un bloc. Une ligne par zone, par façon et par semaine
  (collection `planning`). En tête de l'étape 2, le déficit de la semaine
  (plein champ et sous tunnel, jours passés lus puis prévision, « — » tant
  que la prévision ne couvre pas la semaine) ; l'option « Proposer les mm
  d'après la météo », éteinte par défaut, écrit son chiffre à côté de
  celui du porteur, avec « Prendre ce chiffre ». « Toute la semaine » :
  aujourd'hui, les jours suivants, les jours passés, avec les zones, leurs
  parts et leurs durées, et les zones cochées sans jour signalées.
- **Planning de la semaine, 2e partie (#18, étape 7, D-025)** : les
  cases « fait ». Chaque ligne du planning dit son prévu et son arrosé ;
  l'arrosé se calcule à partir des minuteurs, jamais écrit : allé au bout,
  le minuteur coche sa ligne tout seul, même appli fermée ; arrêté plus
  tôt, la ligne est « en partie : 3 mm sur 6 mm », avec « Démarrer le
  reste », ou se coche si cela suffit. Cocher = arrosé tel que prévu (une
  ligne de la collection `coches`) ; décocher une ligne remplie par un
  minuteur efface ses mm, après confirmation ; « 14 faites sur 22 cette
  semaine » et « 2 zones d'hier restent à faire ». « Toute la semaine »
  s'ouvre sur les cartes d'aujourd'hui : les zones d'hier à faire, « Ce
  soir, au programmateur » (pas de minuteur, chaque ligne cochée à la
  main en attendant la carte complète de la PR 3), l'aspersion de jour
  (les tunnels, avec « Démarrer »), le goutte-à-goutte du jour (cocher
  ceux qu'on branche ensemble, « Démarrer les 2 ensemble », un minuteur et
  une alarme pour chacun, « Fait à la main ») et les arrosages hors
  planning ; puis les jours suivants et les jours passés ; sur
  l'ordinateur, les sept jours en colonnes, une tuile par ligne.
  « Irriguer maintenant » propose la part du jour et dit ce que
  l'arrosage fera au planning ; arrosée hors planning, une zone prévue un
  autre jour de la semaine peut cocher ce jour-là ; à la fin d'un tunnel,
  la zone suivante du planning du jour. Une ligne d'hier démarrée
  aujourd'hui compte pour son jour (`jour` noté sur l'arrosage ; version
  des règles 5).
- **Planning de la semaine, 3e partie (#19, étape 7, D-026)** : le soir
  au programmateur. « Ce soir, au programmateur » donne les vannes à
  ouvrir dans l'ordre des zones (« Vanne B1 nord »), la durée à régler et
  les mm de chacune, et le total de la nuit, les vannes passant l'une
  après l'autre ; deux avertissements jaunes qui ne bloquent rien : la
  nuit plus longue que le repère (« Me prévenir si la nuit dépasse », 6 h
  par défaut, dans les réglages, carte « Programmateur du soir ») et le
  nord et le sud d'un bloc la même nuit (sauf « Deux lignes dans un
  bloc »). Le lendemain matin, « Cette nuit : fait ? » : chaque ligne se
  coche, ou « Pas fait », qui la renvoie au soir même (« reportée
  d'hier ») ; « Tout fait comme prévu » d'une touche. « Faire de jour
  cette fois » passe une ligne de la liste du soir à l'aspersion de jour,
  avec « Démarrer », pour ce jour seulement, et « Remettre de nuit » l'y
  ramène. En tête de la page Météo, la ligne du jour (« Aujourd'hui :
  3 zones à arroser, dont 2 ce soir au programmateur ») mène à la
  Semaine. Version des règles 6.
- **Planning de la semaine, 4e partie (#20, étape 7, D-027)** : la
  semaine suivante et la reprise automatique. Réglage allumé (par défaut,
  carte « Nouvelle semaine » des réglages), une semaine à venir encore
  vierge montre en aperçu la reprise de la dernière semaine remplie
  (mêmes zones, mêmes jours, mêmes totaux, cases décochées), recalculée
  tant qu'on n'y touche pas, avec « Vider cette semaine » ; elle est
  enregistrée au premier geste (planning, case, départ d'un minuteur) ou
  quand la semaine commence, le lundi à 0 h, une fois l'échange avec le
  serveur abouti, pour ne jamais écraser ce que l'autre appareil a déjà
  enregistré (« Reprise de la semaine passée, enregistrée »). Une semaine
  décidée porte une marque (collection `semaines`) : elle n'est plus
  jamais reprise. « Tout remettre pour la semaine suivante » : le détail,
  « Garder exactement les mêmes jours », « Recopier », ou « Remplacer »
  et « Ajouter » sur une semaine déjà remplie, puis « Annuler » ; sur une
  semaine vide, « Reprendre la dernière semaine remplie ». Pour chaque
  bloc arrosé des deux côtés, la semaine suivante commence là où est
  restée la ligne : le nord et le sud échangent leurs jours, chacun
  garde ses mm. « Ligne au nord » sur les blocs de la semaine en cours,
  et « Votre ligne est au nord : commencez par B2 nord ? » quand on
  démarre l'autre moitié en premier. Version des règles 7. **Le code de
  l'étape 7 est fini.**
- **Exports en tableur (#21, étape 9, 1re partie, D-028)** : un fichier
  `.csv` par sorte de données, qui s'ouvre tel quel dans un tableur
  français (point-virgule, virgule pour les décimales, dates
  « 06/07/2026 », accents gardés), sur une période au choix : au départ,
  la saison en cours, du 1er avril à aujourd'hui. Les arrosages faits
  (zone, façon, date, heure, mm, durée et comment : minuteur, minuteur
  arrêté plus tôt, programmateur, à la main, complément), depuis la carte
  « Fichiers et tableurs » des réglages ; les relevés des deux compteurs
  (index, volume depuis le précédent, compteur remplacé, note), depuis les
  réglages et l'onglet Compteurs ; les précipitations, jour par jour
  (prévue, estimée, mesurée, note), depuis l'historique de la page Météo.
  La feuille « Exporter : … » montre le début du fichier et ce qu'il
  compte avant « Télécharger le fichier » ; les chiffres sont ceux des
  écrans. Une note qui commence comme une formule est précédée d'une
  apostrophe. Le bilan de saison (#22) et le rappel d'export (#23) ont
  suivi.
- **Bilan de saison (#22, étape 9, 2e partie, D-029)** : la page « Bilan
  de saison », ouverte depuis la Semaine (« Bilan de la saison : mm et m³
  par zone »), en pleine page avec « Retour ». Trois périodes : la saison
  en cours (au départ), l'année précédente, les 12 derniers mois. Les m³
  estimés des arrosages (mm × surface de la zone, au m³ près, « 3 lignes
  sur 4 » quand une surface manque) et, à côté, les m³ lus aux deux
  compteurs, comptés comme le graphique de l'onglet Compteurs, avec les
  relevés qui bornent le total ou pourquoi « — » : deux suivis séparés,
  jamais rapprochés. Puis une ligne par zone et par façon : surface, mm
  des arrosages faits (comptés comme le tableur des arrosages), m³
  estimés, « — » sans surface, et les arrosages aux mm inconnus signalés.
  « Exporter le bilan en tableur » ouvre la feuille d'export sur la
  période de la page : le tableau des zones, puis celui des compteurs.
  Les totaux par année de l'onglet Compteurs se calculent désormais avec
  la même règle que le bilan (totaux inchangés).
- **Rappel d'export (#23, étape 9, 3e partie, D-030)** : un mois après le
  dernier fichier de toutes les données (le même jour du mois suivant ;
  sans fichier, un mois après la plus ancienne donnée notée ; sans donnée,
  jamais), un bandeau « Pensez à exporter vos données » sur la page Météo,
  sous la ligne du jour : le dernier fichier, « Exporter le fichier »,
  qui le fait tout de suite et éteint le rappel pour un mois, ou « Plus
  tard », qui le repousse d'une semaine. Pas de notification. Le dernier
  export et le report sont des données de la ferme (collection
  `rappel-export`), communes au téléphone et à l'ordinateur, que l'appli
  note seule (elles ne comptent pas dans « saisies en attente ») ; le
  fichier contient son propre export, et la confirmation d'un import le
  compte parmi ses données. La carte « Fichiers et tableurs » des
  réglages dit le dernier fichier et « Rappel une fois par mois, sur la
  page Météo. ». **Le code de l'étape 9 est fini.**
- **Alertes météo dans l'appli (#24, étape 8, 1re partie, D-031)** :
  calculées sur la prévision que lit l'appareil, sans serveur à part.
  En haut de la page Météo, un bandeau rouge « Alerte météo » pour
  aujourd'hui et les 3 jours suivants, un bandeau jaune « À surveiller »
  du 4e au 7e jour ; les alertes du jour aussi dans la carte
  d'aujourd'hui. Le gel des cultures cochées dans « Mes cultures en
  place » (rubrique « Alertes météo » des réglages : les 51 cultures à
  seuil du jeu commun du module, aucune cochée au départ, seuils affichés
  et non modifiables, curseur de microclimat de −5 à +5 °C) : « Gel
  jeudi 3 : −1 °C. Aubergine et tomate à protéger. » ; sans culture
  cochée, la page le dit, avec « Cocher mes cultures en place ». Le
  rappel de purge du circuit d'eau, allumé au départ, dès une minimale
  prévue ≤ 5 °C (réglable) : « Purgé » l'éteint pour tout l'épisode de
  froid, sur les deux appareils (collection `purge`) ; « Circuit remis
  en eau », dans les réglages, le rallume. Les rafales, éteintes tant
  qu'un seuil n'est pas confirmé (60 km/h écrit d'exemple). Chaque ligne
  d'alerte ouvre son réglage. Version des règles 8. Pas encore de
  notification : elles viendront avec le Worker, qui attend le « vas-y »
  du porteur. Trois cultures du module manquaient à la fiche des seuils
  (patate douce, artichaut, arroche) : reprises telles quelles.
- **Notifications des alertes météo (#28, étape 8, 2e partie, D-035)** :
  même appli fermée. Dans les réglages, rubrique « Alertes météo », en
  tête, « Notifications sur ce téléphone » (ou « sur cet ordinateur ») :
  « Recevoir les notifications sur ce téléphone » (le navigateur demande
  l'accord), « Envoyer une notification d'essai », « Ne plus les
  recevoir ici » ; chaque appareil s'abonne de son côté. Le serveur
  veille toutes les 5 minutes, au réveil de la base de la ferme (une
  « alarme », gratuite ; pas de tâche planifiée : le compte en a déjà 5,
  le plafond gratuit, avec le module) tant qu'un appareil est abonné : il
  relit la prévision au plus une fois par heure et envoie à chaque
  appareil chaque alerte des 3 jours à venir, une fois par jour visé,
  renvoyée si la prévision se dégrade de 2 °C (gel, purge) ou de
  10 km/h (rafales) ; le texte est celui du bandeau. Les messages sont
  chiffrés pour l'appareil seul et signés par une clé que le serveur
  tire lui-même : rien à saisir. Heures de silence facultatives, éteintes
  au départ (de 21 h à 6 h proposé), communes aux deux appareils : rien
  ne part pendant, tout part à la fin. Un toucher ouvre la page Météo.
  Version des règles 9. Le rappel du soir et la pastille « notification
  envoyée » sont venus ensuite (#31, D-039).
- **Connexion par code vérifiée par le serveur (#29, D-036)** : le serveur
  vérifie lui-même le jeton que Cloudflare Access joint à chaque demande
  admise (signé par une clé de l'équipe Access, pour l'application de
  l'appli, pas périmé), Cloudflare ne lui transmettant pas sa parole en
  ligne. Deux secrets du Worker, saisis par le porteur : `TEAM_DOMAIN` et
  `POLICY_AUD`. Sans eux : « accès à régler » ; sans jeton : « accès
  absent » ; jeton refusé : « accès refusé » ; l'appli dit dans les trois
  cas « Le serveur n'est pas encore en service ».
- **Rappel du soir et pastille « notification envoyée » (#31, étape 8,
  3e partie, D-039)** : le rappel facultatif « Pensez au programmateur ce
  soir » (§ 4.2 bis), éteint par défaut. Dans les réglages, carte
  « Programmateur du soir », son interrupteur et, allumé, « Heure du
  rappel » (18 h 30 proposé) ; le même interrupteur dans « Ce soir, au
  programmateur », avec l'heure choisie. La veille du serveur l'envoie à
  chaque appareil abonné une fois par soir, dans l'heure qui suit l'heure
  choisie, seulement si la liste du soir a au moins une vanne, jamais
  pendant les heures de silence : « Pensez au programmateur ce soir :
  3 vannes, 4 h 10 en tout. » ; un toucher ouvre la Semaine. Le serveur
  calcule la liste par les mêmes fonctions que l'appareil, sur les lignes
  de sa base. Sur le bandeau rouge de la page Météo, la pastille
  « notification envoyée » quand le serveur dit avoir notifié toutes ses
  alertes (nouvelle adresse `GET /api/notifications/envoyees`). Version
  des règles 10. **Le code de l'étape 8 est fini.**
- **Sauvegarde automatique (#32, étape 3, D-040)** : une copie de toutes
  les données par semaine, faite par le serveur au premier échange d'un
  appareil qui la trouve due, dans la base de la ferme (deux tables à
  côté des lignes ; rien de créé sur Cloudflare, choix modifiable par le
  porteur) ; les 8 dernières gardées. Une copie n'écrit que ce qui a
  changé depuis la précédente (forfait gratuit : 100 000 lignes écrites
  par jour). Dans les réglages, carte « Sauvegarde automatique »
  (maquette) : « Dernière copie », « Sauvegarder maintenant » (d'abord
  un échange, pour que la copie contienne les saisies en attente ; rien
  de neuf, pas de nouvelle copie), « Les N copies gardées » et
  « Restaurer cette copie », après confirmation : l'appli lit toute la
  copie, la vérifie comme un fichier importé, puis remplace tout comme
  l'import (D-016). La carte « Fichiers et tableurs » dit la phrase de la
  maquette qui l'attendait : « La copie automatique protège déjà d'un
  téléphone perdu ». Nouvelles adresses `GET /api/sauvegardes`,
  `POST /api/sauvegardes/maintenant` et `GET /api/sauvegardes/copie`.
  En ligne depuis le 4 décembre 2026 à 0 h 16.
- **Contrôles du dépôt** : ceux du socle (lint, typage, tests, code mort,
  compilation, poids du premier chargement, vérification Cloudflare à blanc,
  parcours navigateur, Lighthouse mobile), joués par la CI. La PR #3 rejoue
  en local lint, typage, tests (30), code mort, compilation, poids et
  vérification Cloudflare à blanc ; parcours navigateur et Lighthouse, sans
  changement d'interface, sont joués par la CI. La PR #4 rejoue en local les
  mêmes contrôles (tests : 30) et, pour la passerelle, ses tests de logique
  (19), shellcheck et actionlint ; la construction Android, son lint et
  l'essai sur téléphone virtuel ne tournent que dans sa CI (pas de SDK
  Android sur la machine de l'assistant), sorties collées dans la PR. La
  PR #5 rejoue en local lint, typage, tests (74), code mort, compilation,
  poids (19,1 Ko hors polices), vérification Cloudflare à blanc et parcours
  navigateur (36, téléphone et ordinateur) ; Lighthouse est joué par la CI.
  La PR #6 rejoue en local les mêmes contrôles (tests : 120, dont le serveur
  sur une vraie base SQLite en mémoire ; poids : 21,8 Ko hors polices ;
  parcours navigateur : 48, avec le serveur et sa base locale, et deux
  appareils simulés) et Lighthouse mobile (performance 100, accessibilité
  100). La PR #7 rejoue en local les mêmes contrôles (tests : 134 ;
  parcours navigateur : 52, dont l'ouverture sans réseau avec le vrai
  service worker ; poids : service worker compris) et Lighthouse mobile.
  La PR #8 rejoue en local les mêmes contrôles (tests : 150 ; parcours
  navigateur : 58 réussis, 2 propres à l'ordinateur sautés sur le
  téléphone ; poids : 24,2 Ko hors polices) et Lighthouse mobile
  (performance 100, accessibilité 100). Elle rend sûrs quatre parcours des
  réglages qui rechargeaient la page avant que la saisie soit écrite dans
  l'appareil (2 à 3 échecs sur 50 essais, avant comme après #8), et compte
  le plafond de demandes du serveur par ferme (D-016) : les parcours, une
  ferme d'essai chacun, ne se freinent plus entre eux. La PR #9 rejoue en
  local les mêmes contrôles (tests : 153 ; parcours navigateur : 62
  réussis, 2 sautés ; poids : 24,5 Ko hors polices) et Lighthouse mobile
  (performance 100, accessibilité 100) ; la page de Cloudflare y est
  simulée. La PR #10 rejoue en local les mêmes contrôles (tests : 186 ;
  parcours navigateur : 79 réussis, 3 sautés, dont 17 nouveaux pour les
  compteurs ; poids : 28,8 Ko hors polices) et Lighthouse mobile
  (performance 100, accessibilité 100, sur la page d’accueil). La PR #11
  rejoue en local les mêmes contrôles (tests : 205 ; parcours navigateur :
  89 réussis, 3 sautés, dont 10 nouveaux pour le graphique ; poids : 32,0 Ko
  hors polices) et Lighthouse mobile
  (performance 100, accessibilité 100, sur la page d’accueil). La PR #12
  rejoue en local les mêmes contrôles (tests : 246 ; parcours navigateur :
  99 réussis, 3 sautés, dont 10 nouveaux pour la météo ; poids : 37,3 Ko
  hors polices) et Lighthouse mobile (performance 100, accessibilité 100,
  sur la page d’accueil, sans commune choisie). Après sa fusion, les trois
  jobs de `main` sont verts (déploiement ignoré, faute de jeton). La PR #13
  rejoue en local les mêmes contrôles (tests : 281 ; parcours navigateur :
  113 réussis, 3 sautés, dont 14 nouveaux pour la pluie ; poids : 40,7 Ko
  hors polices) et Lighthouse mobile (performance 100, accessibilité 100,
  sur la page d’accueil, sans commune choisie). Après sa fusion, les trois
  jobs de `main` sont verts (déploiement ignoré, faute de jeton). La
  PR #14 rejoue en local les mêmes contrôles (tests : 314 ; parcours
  navigateur : 129 réussis, 5 sautés, dont 16 nouveaux pour le minuteur,
  avec une horloge simulée, et 2 propres à l'ordinateur sautés sur le
  téléphone ; poids : 48,7 Ko hors polices) et Lighthouse mobile
  (performance 100, accessibilité 100, sur la page d’accueil). Après sa
  fusion, les trois jobs de `main` sont verts (déploiement ignoré, faute de
  jeton). La PR #15 rejoue en local les mêmes contrôles (tests : 325 ;
  parcours navigateur : 136 réussis, 12 sautés, dont 7 nouveaux pour la
  passerelle, joués chacun sur le seul téléphone ou le seul ordinateur ;
  poids : 50,9 Ko hors polices) et Lighthouse mobile (performance 100,
  accessibilité 100, sur la page d’accueil) ; la passerelle y est simulée : le lien
  « intent: » est relevé tel que la page le donne à Chrome, et la page de
  secours ouverte comme Chrome l'ouvrirait. La PR #16 rejoue en local les
  mêmes contrôles (tests : 359 ; parcours navigateur : 150 réussis,
  12 sautés, dont 14 nouveaux pour le planning ; poids : 58,3 Ko hors
  polices) et Lighthouse mobile (performance 100, accessibilité 100, sur
  la page d’accueil). La PR #17 rejoue en local lint, typage, tests (360,
  dont un nouveau qui échouait avant la correction), code mort,
  compilation, poids (58,3 Ko hors polices), vérification Cloudflare à
  blanc et parcours navigateur (152 réussis, 12 sautés, dont 2 nouveaux) ;
  Lighthouse, sans changement de la page d’accueil, est joué par la CI.
  La PR #18 rejoue en local les mêmes contrôles (tests : 387 ; parcours
  navigateur : 164 réussis, 12 sautés, dont 12 nouveaux pour les cases
  « fait » ; poids : 63,6 Ko hors polices) et Lighthouse mobile
  (performance 100, accessibilité 100, sur la page d’accueil). La PR #19
  rejoue en local les mêmes contrôles (tests : 406 ; parcours navigateur :
  168 réussis, 12 sautés, dont 4 nouveaux pour le soir au programmateur ;
  poids : 66,1 Ko hors polices) et Lighthouse mobile (performance 100,
  accessibilité 100, sur la page d’accueil). La PR #20 rejoue en local
  les mêmes contrôles (tests : 426 ; parcours navigateur : 176 réussis,
  12 sautés, dont 8 nouveaux pour la semaine suivante et la reprise
  automatique, le lundi à 0 h compris, avec une horloge simulée ; poids :
  70,3 Ko hors polices) et Lighthouse mobile (performance 100,
  accessibilité 100, sur la page d’accueil). La PR #21 rejoue en local
  les mêmes contrôles (tests : 446 ; parcours navigateur : 184 réussis,
  12 sautés, dont 8 nouveaux pour les exports, le fichier téléchargé lu
  octet par octet ; poids : 72,8 Ko hors polices) et Lighthouse mobile
  (performance 100, accessibilité 100, sur la page d’accueil) ; les trois
  fichiers, écrits par l'appli, ont été ouverts dans LibreOffice Calc
  (import en français) : dates, heures et nombres lus comme tels, accents
  intacts, une note à formule restée du texte. La PR #22 rejoue en local
  les mêmes contrôles (tests : 458 ; parcours navigateur : 188 réussis,
  12 sautés, dont 4 nouveaux pour le bilan de saison et son fichier ;
  poids : 74,5 Ko hors polices) et Lighthouse mobile (performance 100,
  accessibilité 100, sur la page d’accueil) ; un fichier du bilan écrit
  par l'appli a été ouvert dans LibreOffice Calc : mm, surfaces et m³ lus
  comme des nombres, « — » et les notes restés du texte, la ligne vide
  entre les deux tableaux gardée. La PR #23 rejoue en local les mêmes
  contrôles (tests : 469 ; parcours navigateur : 192 réussis,
  12 sautés, dont 4 nouveaux pour le rappel d'export, un mois et une
  semaine qui passent joués avec une horloge simulée, et l'autre appareil
  avec le serveur local ; poids : 75,1 Ko hors polices) et Lighthouse
  mobile (performance 100, accessibilité 100, sur la page d’accueil).
  La PR #24 rejoue en local les mêmes contrôles (tests : 507, dont les
  48 seuils de la fiche repris ligne à ligne ; parcours navigateur :
  200 réussis, 12 sautés, dont 8 nouveaux pour les alertes, « Purgé »
  vu sur l'autre appareil avec le serveur local ; poids : 79,8 Ko hors
  polices) et Lighthouse mobile (performance 100, accessibilité 100,
  sur la page d’accueil).
  La PR #25 rejoue en local les mêmes contrôles, sauf Lighthouse (aucune
  page ne change ; le job « Vitesse » le rejoue) ; l'essai à blanc du
  déploiement montre la liaison de la base, « env.FERME (Ferme) Durable
  Object ». La PR #26 ne change que le job de déploiement (et un
  commentaire du script) : elle rejoue en local les mêmes contrôles, sauf
  les parcours navigateur et Lighthouse (aucune page ne change ; leurs
  jobs les rejouent).
  La PR de registres qui range le contrat (D-034) ne change aucun code :
  **aucun contrôle rejoué** en local ; les trois jobs de la CI tournent.
  La PR #28 rejoue en local les mêmes contrôles (tests : 570, dont la
  veille du serveur et le réveil de la base sur une base SQLite en
  mémoire, chaque message déchiffré comme l'appareil ; parcours
  navigateur : 208 réussis, 12 sautés, dont 8 nouveaux : l'abonnement,
  l'essai, les heures de silence, le réveil de la base qui sonne sur le
  moteur local de Cloudflare et envoie les alertes au faux service de
  notification, « Ne plus les recevoir ici », les refus, et l'affichage
  des notifications par le vrai service worker dans Chromium ; poids :
  82,8 Ko hors polices) et Lighthouse mobile (performance 100,
  accessibilité 100, sur la page d’accueil).
  La PR #29 rejoue en local les mêmes contrôles (tests : 581, dont 11
  nouveaux pour la vérification du jeton de la connexion par code, avec
  de vraies clés RSA et un faux Access ; parcours navigateur : 208
  réussis, 12 sautés ; poids : 82,8 Ko hors polices ; l'essai à blanc du
  déploiement montre toujours la seule liaison de la base) et Lighthouse
  mobile (performance 100, accessibilité 100, sur la page d’accueil).
  La PR #31 rejoue en local les mêmes contrôles (tests : 602, dont 21
  nouveaux : le rappel du soir dans la veille du serveur, sur une base
  SQLite en mémoire, chaque message déchiffré comme l'appareil, la liste
  du soir du serveur comparée à celle de l'appareil, et les alertes déjà
  notifiées ; parcours navigateur : 210 réussis, 12 sautés, dont le
  rappel du soir de bout en bout et la pastille ; poids : 83,6 Ko hors
  polices) et Lighthouse mobile (performance 100, accessibilité 100, sur
  la page d’accueil).
  La PR #32 rejoue en local les mêmes contrôles (tests : 619, dont 17
  nouveaux : les copies sur une base SQLite en mémoire, les adresses, la
  lecture et la restauration par l'appli branchée sur le serveur de test ;
  parcours navigateur : 212 réussis, 12 sautés et 2 échoués, lancés vers
  23 h 27, dont 4 nouveaux, réussis : la copie de la semaine,
  « Sauvegarder maintenant » et « Restaurer cette copie » de bout en bout
  avec le serveur local et sa vraie base, et sans réseau. Les 2 échecs
  sont un parcours plus ancien, « Arrêter plus tôt », sur les deux
  appareils : son horloge simulée part de l'heure réelle et avance de
  34 minutes, si bien que, lancé entre 23 h 26 et minuit, il cherche
  l'arrosage sous le lendemain ; relancé à 0 h 01, il réussit sur les deux.
  Poids : 85,4 Ko hors polices ; l'essai à blanc du déploiement montre
  toujours la seule liaison de la base) et Lighthouse mobile
  (performance 100, accessibilité 100, sur la page d’accueil).
  La PR #33 ne change que deux parcours navigateur des minuteurs et leur
  outil commun : elle rejoue en local les mêmes contrôles (tests : 619 ;
  parcours navigateur : 214 réussis, 12 sautés ; poids : 85,4 Ko hors
  polices) et Lighthouse mobile (performance 100, accessibilité 100, sur
  la page d’accueil). Lancés comme s'ils partaient à 23 h 52, les deux
  parcours échouent sur `main` (4 échecs, sur les deux appareils) et
  réussissent avec la correction (4 réussites).
  La PR #34 (registres seuls : la reprise du matériel, D-041, et les
  constats du 4 décembre) ne change aucun code : **aucun contrôle
  rejoué** en local ; les trois jobs de la CI tournent.
  La PR #35 ne change qu'une phrase de l'onglet Compteurs : elle rejoue
  en local les mêmes contrôles (tests : 620, dont 1 nouveau, et celui des
  jours étendu aux écarts qui s'arrondissent à zéro ; parcours navigateur :
  214 réussis, 12 sautés ; poids : 85,4 Ko hors polices), sauf Lighthouse
  (aucune page ne change de poids ; le job « Vitesse » le rejoue).
  La PR #39 corrige l'appli et le parcours des notifications : elle
  rejoue en local les mêmes contrôles (tests : 621, dont 1 nouveau, qui
  échoue sans la correction ; parcours navigateur : 214 réussis, 12
  sautés ; poids : 85,4 Ko hors polices), sauf Lighthouse (aucune page ne
  change de poids ; le job « Vitesse » le rejoue). Le parcours
  « recevoir les notifications ici » retient exprès le rappel de
  l'abonnement jusqu'après « Ne plus les recevoir ici » : sans la
  correction, il échoue comme en CI (`{ envoyee: true }`) ; avec, il
  réussit sur les deux appareils.
  La PR #40 ne change que trois fichiers de parcours navigateur : elle
  rejoue en local les mêmes contrôles (tests : 621 ; parcours navigateur :
  214 réussis, 12 sautés ; poids : 85,4 Ko hors polices), sauf Lighthouse
  (l'appli ne change pas). Pour élargir la fenêtre de la course, les
  parcours concernés sont relancés avec un clic dont l'appui et le
  relâchement sont écartés de 300 ms : sur `main`, l'import sans réseau
  perd son clic 3 fois sur 20 (comme en CI, « waiting for event
  "filechooser" ») et 5 fois sur 16 à un premier essai, les exports
  2 fois sur 12 à un premier essai ; corrigés, 0 échec sur 60.
  La PR #41 (l'alerte orage, D-042) rejoue en local les mêmes contrôles :
  lint, typage et knip sans erreur ; tests : 628, dont 7 nouveaux (les
  codes de l'orage, l'horizon, l'interrupteur, le texte, la lecture
  gardée, une seule notification par jour visé, et la veille du serveur
  qui l'envoie, chiffrée pour l'appareil, sur une base SQLite en
  mémoire) ; trois retouches volontaires de l'appli (sans la garde
  d'une seule notification, sans le temps du jour lu, sans
  l'interrupteur) font chacune échouer des tests nouveaux ; parcours
  navigateur : 214 réussis,
  12 sautés et 2 échoués, dont 2 nouveaux pour l'orage, réussis sur les
  deux appareils. Les 2 échecs, l'affichage des notifications par le
  service worker, échouent pareil sur `main` dans le conteneur de
  l'assistant, dont le Chromium préinstallé n'est pas celui de la
  version de Playwright du dépôt ; avec son autre Chromium, ils
  réussissent (et ce sont alors les 6 parcours de la passerelle qui
  échouent, pareil sur `main`) ; le job « Parcours navigateur » de la CI
  les joue avec le bon navigateur. Poids : 85,7 Ko hors polices ; l'essai
  à blanc du déploiement montre toujours la seule liaison de la base ;
  Lighthouse mobile : performance 100, accessibilité 100, sur la page
  d’accueil.
- **Non vérifié à ce jour** : le site en ligne ailleurs que dans le Chrome
  de l'ordinateur du porteur (son adresse est injoignable depuis la
  machine de l'assistant ; constats du 4 décembre dans `ROADMAP.md`,
  étape 10 ; « en moins d'un jour », #35, pas encore revu en ligne) ; le
  squelette sur le
  téléphone du porteur, dont l'ouverture sans réseau, l'arrivée
  d'une nouvelle version, et l'export et l'import d'un fichier
  (téléchargement et choix du fichier sous Android) ; « Fermer la session »
  avec la vraie connexion par code (page de Cloudflare, retour à la page de
  connexion, effet sur le module et sur l'autre appareil) ; la vraie
  alarme sur le téléphone
  du porteur pendant 10 minutes (essayée le 3 décembre environ une
  minute, verrouillé, muet, « Ne pas déranger », D-037) et les économies
  d'énergie du Samsung au long cours ; la
  reprise des alarmes après un redémarrage (règle testée, non essayée sur un
  téléphone) ; l'usage sur le Samsung Galaxy A16 du porteur, dont la saisie
  d'un relevé (clavier numérique, choix de la date et de l'heure, feuille
  qui monte du bas, geste « retour ») et le graphique au doigt ; la lecture
  réelle d'Open-Meteo (injoignable depuis la machine de l'assistant : les
  parcours navigateur la simulent ; le nom du vent moyen,
  `wind_speed_10m_mean`, n'a pas été essayé en vrai, D-020 ; ni les
  90 jours passés, D-021) ; les chiffres de la météo comparés à ceux du
  module (recette, point 9) ; la page Météo sur le téléphone du porteur,
  dont « Noter la pluie » (clavier numérique, choix du jour) et
  l'historique des précipitations au doigt ; le minuteur sur le téléphone
  du porteur : l'appui long au doigt, le son, la vibration et l'écran
  maintenu allumé sur le Samsung (les parcours navigateur les simulent),
  l'Horloge réglée à la main, et deux appareils avec le vrai serveur ;
  l'alarme par la passerelle depuis l'appli (D-023) : sa page de secours
  quand elle manque, et l'Horloge du Samsung réglée par la passerelle pour
  plusieurs minuteurs ensemble, au premier vrai départ (l'essai des
  réglages a marché le 3 décembre, Chrome ouvrant la passerelle, D-037) ;
  le planning de la semaine sur le téléphone du porteur (les pastilles des
  jours et les « − » « + » au doigt, le clavier des mm, la feuille des
  parts), et le déficit de la semaine calculé sur une vraie lecture
  d'Open-Meteo (les parcours navigateur la simulent) ; les cases « fait »
  au doigt sur le téléphone, et une ligne cochée seule par un minuteur
  fini appli fermée, vue sur les deux appareils avec le vrai serveur ;
  « Ce soir, au programmateur » et « Cette nuit : fait ? » au doigt, et
  une vraie nuit au programmateur (la liste et le total comparés à ce
  qu'il faut régler) ; la semaine suivante et la reprise automatique au
  doigt sur le téléphone, et l'enregistrement de la reprise le lundi à
  0 h avec deux appareils et le vrai serveur (les parcours navigateur le
  jouent avec une horloge simulée, le serveur local et un seul appareil) ;
  les exports en tableur et le bilan de saison sur le téléphone du
  porteur (les boutons de période au doigt, le téléchargement sous
  Android) et l'ouverture des fichiers dans Excel (seul LibreOffice Calc
  a été essayé) ; le bilan sur une vraie saison de données (les parcours
  le jouent sur des données inventées) ; le rappel d'export sur le
  téléphone du porteur, après un vrai mois (les parcours le jouent avec
  une horloge simulée), et son passage d'un appareil à l'autre avec le
  vrai serveur ; les alertes météo sur une vraie lecture d'Open-Meteo
  (les parcours la simulent), sur le téléphone du porteur (les bandeaux,
  la liste des cultures et le curseur de microclimat au doigt, un seuil
  de purge sous 0 au clavier numérique du Samsung) et « Purgé » d'un
  appareil à l'autre avec le vrai serveur ; les notifications (#28,
  D-035) : une vraie notification sur le téléphone du porteur (écran
  verrouillé, appli fermée, économies d'énergie du Samsung), le toucher
  d'une notification (aucun essai automatique ne sait le faire), le
  réveil de la base chez Cloudflare (essayé sur le moteur local de
  Cloudflare), le service de notification de Google (simulé, chaque
  message déchiffré comme l'appareil) et la lecture d'Open-Meteo par le
  serveur en ligne ; le rappel du soir (#31, D-039) un vrai soir sur le
  téléphone du porteur, et la pastille « notification envoyée » en ligne
  (les parcours navigateur les jouent avec le serveur local et un faux
  service de notification) ; la sauvegarde automatique (#32, D-040) sur
  le téléphone du porteur (en ligne, sur l'ordinateur, la première copie
  et « Sauvegarder maintenant » sont vérifiées le 4 décembre) : la copie
  de la semaine, « Sauvegarder maintenant » et « Restaurer cette
  copie » au doigt, avec deux appareils (les parcours navigateur les
  jouent avec le serveur local et un seul appareil) ; l'alerte orage
  (#41, D-042) sur une vraie prévision d'orage, en ligne, sur le
  téléphone du porteur (bandeau et notification ; les parcours la jouent
  sur une prévision simulée), et les codes 96 et 99, qu'Open-Meteo ne
  donne qu'avec les modèles qui prévoient la grêle.
- **Actions de François**, détaillées pas à pas dans le guide
  `appli-simplifiee/socle/actions-du-matin.md` des fichiers du projet de
  travail : (1) le jeton et le premier déploiement : **faits le 3 décembre
  2026** (déployé à 20 h 42, D-033) ; le secret GitHub
  `CLOUDFLARE_ACCOUNT_ID` est **posé** et la variable supprimée (d'après le
  fil de l'étape 8, non vérifié par l'assistant), et le journal du premier
  déploiement est effacé ;
  (2) **protection par code courriel : posée**, et constatée à son essai
  du 3 décembre (en navigation privée, l'adresse demande le code) ; reste
  à essayer qu'une autre adresse est refusée (contrat § 7 quater) ;
  les deux secrets du Worker, `TEAM_DOMAIN` et `POLICY_AUD` (D-036) :
  **saisis le 4 décembre** ; reste à vérifier que la commune choisie sur
  le téléphone arrive sur l'ordinateur (ouvrir l'appli sur le
  téléphone) ; (3) **rendre obligatoires les trois jobs
  verts dans la protection de `main`** (Settings, Rules, jeu de règles
  `protection-main` : « Require status checks to pass », avec
  « Application », « Parcours navigateur » et « Vitesse (Lighthouse
  mobile) ») : mon accès GitHub ne peut pas modifier la protection. Tant que
  ce n'est pas fait, la CI tourne mais ne bloque pas la fusion ; (4)
  essayer l'appli sur son téléphone : **fait le 3 décembre au soir**
  (connexion par code, installation sur l'écran d'accueil, commune
  choisie sur le téléphone, en attente du serveur) ; (5) **installer la
  passerelle et faire l'essai de l'alarme** : **fait le 3 décembre au
  soir**, l'Horloge gardée (D-037), et l'essai depuis l'appli
  (« Essayer l'alarme dans 1 minute ») a marché ; restent l'essai de
  10 minutes, au champ, puis un vrai départ ; (6) **allumer les
  notifications sur son téléphone** (#28), les deux secrets étant
  saisis : réglages (le bouton à trois curseurs), rubrique « Alertes
  météo », « Recevoir les notifications sur ce téléphone », « Autoriser »
  quand Chrome le
  demande, puis « Envoyer une notification d'essai » ; de même sur
  l'ordinateur s'il le veut. Rien à saisir. Le rappel du soir (#31), s'il
  le veut : réglages, carte « Programmateur du soir » ; (7) **la reprise
  du matériel** : **faite le 4 décembre** (D-041), tableau validé par
  lui, chiffre par chiffre ; (8) s'il préfère que
  les copies de la sauvegarde automatique soient ailleurs que dans la
  base de la ferme (D-040), le dire.
- **Ce qui attend un « vas-y » exprès du porteur** : toute autre création
  sur Cloudflare. La base du serveur et le Worker des alertes ont le leur
  depuis le 3 décembre 2026 à 20 h 16 (D-032) ; la reprise du matériel et
  des mm/h de la ferme réelle et la sauvegarde automatique, depuis le
  3 décembre à 21 h 20 : la sauvegarde est faite sans rien créer sur
  Cloudflare (D-040), la reprise le 4 décembre, sans code (D-041).

## Ce qui existe

| Élément | État |
| --- | --- |
| Dépôt public `appli-irrigation-ferme` | ✅ créé le 1er décembre 2026 |
| Licence PolyForm Shield 1.0.0 | ✅ |
| Protection de `main` (jeu de règles : PR obligatoire, pas de suppression, pas de poussée forcée) | ✅ vérifiée via l'API GitHub le 1er décembre 2026 |
| Contrôles de PR (CI : Application, Parcours navigateur, Vitesse) | ✅ posés par le socle (#2) ; 🔶 rendre obligatoires dans la protection de `main` : action de François |
| Socle technique (PR #2) | ✅ fusionné ; déployé le 3 décembre 2026 à 20 h 42 (D-033) |
| Registres (cinq fichiers) | ✅ posés (#1) |
| Contrat de l'appli (version 3) | ✅ rangé dans `docs/contrat-appli-simplifiee.md` (D-034), avec la liste des écarts constatés ; texte non réécrit |
| Squelette de l'appli (étape 3) | 🟡 cadre, réglages, 31 zones, copie dans l'appareil (#5) ; serveur et synchronisation préparés (#6), base déclarée pour le premier déploiement (#25) et créée par lui (D-033) ; ouverture sans réseau (#7) ; export et import d'un fichier (#8) ; « Fermer la session » (#9) ; code de l'étape fini ; en ligne, le serveur refusait toute demande : jeton d'Access vérifié par le serveur (#29, D-036), deux secrets saisis par François le 4 décembre, l'appli échange avec le serveur ; sauvegarde automatique dans la base de la ferme, 8 copies, « Sauvegarder maintenant », « Restaurer cette copie » (#32, D-040, en ligne le 4 décembre à 0 h 16, vérifiée sur l'ordinateur) ; reprise du matériel faite le 4 décembre, mm/h saisis dans l'appli en ligne, hors du dépôt (D-041) ; essai sur le téléphone à faire |
| Compteurs (étape 4) | 🟡 relevés, contrôles dans les deux sens, compteur remplacé, historique, modification et suppression (#10) ; graphique de consommation et totaux (#11) ; « moins d'un jour » au lieu de « en 0 jour » entre deux relevés proches (#35) ; code fini, essai sur le téléphone à faire |
| Météo (étape 5) | 🟡 commune dans les réglages, lecture d'Open-Meteo par l'appareil, page Météo (#12) ; « Noter la pluie », pluie prévue gardée la veille, historique des précipitations (#13) ; code fini, essai sur le téléphone à faire |
| Minuteur et alarme (étape 6) | 🟡 « Irriguer maintenant », minuteurs multiples, arrêt plus tôt, fin qui sonne dans l'appli ouverte, zone suivante (#14) ; alarme par la passerelle : réglage de ce qui sonne, appel au départ et à l'arrêt plus tôt, page de secours, essai (#15) ; code fini ; « Essayer l'alarme dans 1 minute » réussi sur le téléphone de François, l'Horloge gardée (D-037) ; vrai départ à essayer |
| Planning de la semaine (étape 7) | 🟡 les deux listes en deux étapes, totaux partagés entre les jours, parts à la main, « Régler d'un coup », « Toute la semaine », déficit de la semaine et option « Proposer les mm d'après la météo » (#16) ; cases « fait », cartes d'aujourd'hui, sept colonnes sur l'ordinateur, minuteur relié au planning (#18) ; « Ce soir, au programmateur », « Cette nuit : fait ? », « Faire de jour cette fois », repère de la nuit, ligne du jour sur la page Météo (#19) ; semaine suivante avec échange nord/sud, « Ligne au nord », reprise automatique en aperçu puis enregistrée, « Reprendre la dernière semaine remplie », réglage « Nouvelle semaine » (#20) ; code fini, essai sur le téléphone à faire |
| Alertes météo (étape 8) | 🟡 dans l'appli : bandeaux rouge (3 jours) et jaune (jusqu'à 7) de la page Météo, gel des cultures cochées avec microclimat, rappel de purge avec « Purgé » et « Circuit remis en eau », rafales au seuil confirmé, rubrique « Alertes météo » des réglages (#24) ; notifications même appli fermée, veille du serveur au réveil de la base toutes les 5 minutes, « Recevoir les notifications » appareil par appareil, notification d'essai, heures de silence (#28), en ligne depuis le 3 décembre à 21 h 48, inopérantes tant que le serveur refusait toute demande (#29, D-036) ; rappel du soir « Pensez au programmateur ce soir » et pastille « notification envoyée » (#31, D-039) ; « Ne plus les recevoir ici » sûr même dès l'ouverture (#39), en ligne depuis le 4 décembre à 20 h 48 ; alerte orage, allumée au départ, qui dit de débrancher la pompe d'irrigation et de couper le disjoncteur de la pompe du forage (#41, D-042) ; code fini, essai sur le téléphone à faire |
| Exports et bilan (étape 9) | 🟡 exports en tableur des arrosages faits, des relevés de compteurs et des précipitations, sur une période au choix (#21) ; bilan de saison : mm et m³ estimés par zone et par façon, m³ lus aux compteurs, trois périodes, et son export (#22) ; rappel d'export une fois par mois sur la page Météo, « Plus tard » pour une semaine (#23) ; code fini, essai sur le téléphone à faire |
| Passerelle Android, prototype (#4) | ✅ construite, contrôlée et essayée sur un téléphone virtuel par la CI ; essayée sur le téléphone de François le 3 décembre 2026 (environ une minute, verrouillé, muet, « Ne pas déranger »), l'Horloge gardée (D-037) ; 🔶 essai de 10 minutes, au champ |
| Déploiement | ✅ premier déploiement réussi le 3 décembre 2026 à 20 h 42, à la fusion de #25 (D-033), suivi de treize autres verts, à la fusion de #26 (identifiant masqué dans son journal, vérifié), de #27, de #28 (21 h 48), de #29 (22 h 23), de #30 (22 h 41), de #31 (23 h 07), de #32 (4 décembre, 0 h 16), de #33 (0 h 41), de #34 (9 h 38), de #35 (9 h 56), de #36 (10 h 08), de #39 (20 h 48) et de #40 (21 h 15) ; sauté à la fusion de #38 (registres seuls), un parcours navigateur instable ayant échoué sur `main` (corrigé par #40) ; journal public filtré, erreur en annotation (#3, D-011) ; identifiant du compte lu dans un secret (#26, D-033) ; connexion par code (Access) posée par François et constatée à son essai ; jeton d'Access vérifié par le serveur (#29, D-036), deux secrets saisis par François le 4 décembre, l'appli échange avec le serveur ; secret de l'identifiant posé par François, non vérifié par l'assistant ; 🔶 contrôles obligatoires de `main` à poser (François) |
| Maquette version 17 | ✅ validée ; hors dépôt (https://claude.ai/artifact/9s4avT6EHHVHarNNxuPwft) |
| Logo piste A | ✅ choisi (D-006) et intégré par le socle |

## Journal

- **1er décembre 2026** — création du dépôt par le porteur ; README, licence ;
  protection de `main` posée par le porteur sur GitHub ; registres initiaux
  (#1) ; socle technique fusionné (#2) ; journal du déploiement filtré (#3).
- **Nuit du 1er au 2 décembre 2026** — prototype de la passerelle Android
  (#4) ; outillage et signature (D-012) ; squelette de l'appli, première
  partie (#5, D-013) ; serveur et synchronisation préparés (#6, D-014) ;
  ouverture sans réseau (#7, D-015) ; fichier de sauvegarde (#8, D-016) ;
  « Fermer la session » (#9, D-017) ; compteurs : relevés et historique
  (#10, D-018), graphique de consommation et totaux (#11, D-019) ; météo :
  commune, lecture et page Météo (#12, D-020) ; « Noter la pluie » et
  historique des précipitations (#13, D-021) ; minuteur : « Irriguer
  maintenant », minuteurs multiples, arrêt plus tôt (#14, D-022) ; alarme
  par la passerelle (#15, D-023).
- **2 décembre 2026** — planning de la semaine, 1re partie : les deux
  listes en deux étapes, totaux et parts, « Régler d'un coup », « Toute la
  semaine », déficit de la semaine et option « Proposer les mm d'après la
  météo » (#16, D-024) ; correction du minuteur : l'aspersion d'un tunnel
  ou d'un bloc fleurs démarre (#17) ; cases « fait » et minuteur relié au
  planning (#18, D-025) ; développement mis en pause à la demande du
  porteur, pour garder du forfait.
- **3 décembre 2026** — reprise du développement sur le « vas-y » du
  porteur ; le soir au programmateur, « Cette nuit : fait ? » et « Faire
  de jour cette fois » (#19, D-026) ; la semaine suivante et la reprise
  automatique (#20, D-027) : le code de l'étape 7 est fini ; étape 9
  commencée en attendant le « vas-y » de l'étape 8 : exports en tableur
  des arrosages faits, des relevés de compteurs et des précipitations
  (#21, D-028) ; bilan de saison et son export (#22, D-029) ; rappel
  d'export une fois par mois (#23, D-030) : le code de l'étape 9 est
  fini ; « vas-y » du porteur (14 h 41) pour coder les alertes météo sans
  le Worker : les alertes dans l'appli (#24, D-031) ; « vas-y » du porteur
  (20 h 16) pour la base de données et le Worker des alertes : la base
  déclarée pour le premier déploiement (#25, D-032) ; premier déploiement
  réussi à 20 h 42, la base créée ; l'identifiant du compte lu dans un
  secret, pour qu'il ne paraisse plus dans le journal public (#26, D-033) ;
  vers 21 h, le porteur pose Access et le secret ; contrat de l'appli
  rangé dans `docs/` avec ses écarts (D-034) ; notifications des alertes
  même appli fermée et heures de silence (#28, D-035), la veille lancée
  par le réveil de la base, faute de place pour une tâche planifiée
  (5 sur 5 sur le compte, avec le module), en ligne à 21 h 48 ; essai du
  porteur sur son téléphone : appli installée, passerelle essayée,
  l'Horloge gardée (D-037) ; en ligne, le serveur refusait toute demande :
  il vérifie désormais lui-même le jeton d'Access (#29, D-036), en ligne à
  22 h 23 ; bouton des réglages à trois curseurs (#30, D-038), en ligne à
  22 h 41 ; rappel du soir et pastille « notification envoyée » (#31,
  D-039), en ligne à 23 h 07 : le code de l'étape 8 est fini ; « vas-y »
  du porteur (21 h 20) pour la reprise du matériel et la sauvegarde
  automatique : la sauvegarde automatique, dans la base de la ferme
  (#32, D-040) ; la reprise du matériel attend l'ordinateur du porteur.
- **4 décembre 2026** — la sauvegarde automatique en ligne à 0 h 16
  (#32) ; deux parcours navigateur des minuteurs, qui échouaient s'ils
  partaient entre 23 h 26 et minuit (leur horloge simulée passait au
  lendemain), corrigés (#33), en ligne à 0 h 41. Le matin, le porteur
  saisit les deux secrets du Worker : l'appli échange avec le serveur.
  Recette sur l'ordinateur, en partie (étape 10). Reprise du matériel :
  l'écran « Matériel » du module lu dans son Chrome, le tableau de
  correspondance validé par lui, chiffre par chiffre, les mm/h saisis
  dans l'appli en ligne (D-041), consignés (#34), en ligne à 9 h 38.
  Puis « en moins d'un jour » au lieu de « en 0 jour » entre deux
  relevés à quelques minutes, écart vu à la recette (#35). #35 en ligne à 9 h 56. La recette sur l'ordinateur continue le
  matin (voir la roadmap, étape 10). Le soir, le parcours des
  notifications échoue sur la PR #38 : une course entre le rappel de
  l'abonnement, parti à l'ouverture, et « Ne plus les recevoir ici »,
  qui pouvait laisser le serveur réabonner l'appareil ; corrigée dans
  l'appli (#39). Après la fusion de #38, un autre parcours, l'import
  sans réseau, échoue une fois sur `main` : déploiement sauté. #39 en
  ligne à 20 h 48. Cause de l'échec de l'import trouvée : au retour du
  réseau, la carte des copies grandit pendant le clic ; le parcours
  attend désormais que la page ne bouge plus, comme ceux des exports
  (#40), déploiement vert à 21 h 15, l'appli inchangée.
- **8 décembre 2026** — à la demande du porteur (18 h 09), l'alerte
  orage (#41, D-042) : une ligne dans les bandeaux de la page Météo quand
  la prévision annonce un orage, qui dit de débrancher la pompe
  d'irrigation et de couper le disjoncteur de la pompe du forage au
  tableau électrique ; notifiée comme les autres alertes ; interrupteur
  allumé au départ. Code en Opus 5.5 · Max, réglage accepté par le
  porteur (D-009).
