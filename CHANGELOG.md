# Journal des changements

Les changements significatifs sont regroupés ici. L'historique Git reste la
source détaillée commit par commit.

## Non publié

### Ajouté

- **Création du dépôt** le 1er décembre 2026 : dépôt public, README en
  français, licence PolyForm Shield 1.0.0 (D-002). `main` protégée par un jeu
  de règles GitHub (PR obligatoire, ni suppression ni poussée forcée).
- **Contrat de l'appli rangé dans le dépôt** (D-034) :
  `docs/contrat-appli-simplifiee.md`, version 3 du 1er décembre 2026, texte
  inchangé ; les écarts constatés avec les décisions D-012 à D-033 sont
  listés dans `docs/DECISIONS.md`. Connexion par code et secret de
  l'identifiant du compte posés par le porteur, consignés.
- **Registres initiaux** : `AGENTS.md`, `docs/ETAT_DU_PROJET.md`,
  `docs/ROADMAP.md`, `docs/DECISIONS.md` (D-001 à D-010) et ce journal, d'après
  le cahier des charges version 3 et la maquette version 17 validée le 1er
  décembre 2026 à 21 h 56.

- **Socle technique** (#2, fusionné le 1er décembre 2026) : outils, CI à trois
  jobs, page d'accueil vide, polices, charte, logo, hébergement Cloudflare
  préparé. Le déploiement attend le jeton d'API Cloudflare.
- **Passerelle Android, prototype** (#4, D-012) : petite appli Android
  (`passerelle-android/`) qui fait sonner la fin des minuteurs écran
  verrouillé, appli fermée, sans réseau, jusqu'à « Arrêt » ; deux façons de
  sonner à départager sur le téléphone du porteur (l'Horloge, par défaut, ou
  la passerelle elle-même) ; lien versionné à plusieurs minuteurs ; aucune
  permission réseau. CI dédiée : construction et tests, essai sur un
  téléphone virtuel Android 16, publication de l'APK en pré-version GitHub.
- **Squelette de l'appli, première partie** (#5, D-013) : trois onglets
  (Météo, Semaine, Compteurs, encore vides) et réglages derrière l'engrenage,
  comme la maquette ; les 31 zones et leurs surfaces du plan 2026 ; mm/h et
  doses habituelles par matériel (inconnus « — » au départ), « Deux lignes
  dans un bloc » ; saisies vérifiées, gardées dans l'appareil et mises en
  attente d'envoi au serveur.
- **Serveur et synchronisation, préparés** (#6, D-014) : un petit serveur pour
  les seules adresses `/api/*` et la base de la ferme (Durable Object
  SQLite), essayés en local ; synchronisation en arrière-plan entre le
  téléphone et l'ordinateur (une saisie n'est jamais perdue ; la plus récente
  gagne, ligne par ligne, et l'appli le dit) ; « Hors réseau », « Connexion
  expirée » et « Se reconnecter ». La base n'est pas encore créée sur
  Cloudflare : elle attend le « vas-y » du porteur, et l'appli dit d'ici là
  « Le serveur n'est pas encore en service ».
- **Ouverture sans réseau** (#7, D-015) : un service worker garde dans
  l'appareil la page et les fichiers de l'appli ; après une première
  visite, elle s'ouvre sans réseau, à toutes ses adresses, en moins d'une
  seconde ; une nouvelle version sert dès l'ouverture suivante. Le serveur
  et la connexion par code passent toujours par le réseau.
- **Fichier de sauvegarde** (#8, D-016) : dans les réglages, « Exporter
  toutes mes données (fichier) » range toutes les données dans un fichier
  daté ; « Importer un fichier de données » les remplace toutes par celles
  d'un tel fichier, après confirmation, sur le téléphone et sur l'ordinateur
  (après un échange abouti avec le serveur) ; un fichier abîmé, ou qui n'est
  pas une sauvegarde de l'appli, est refusé sans rien changer.
- **« Fermer la session »** (#9, D-017) : dans les réglages, carte
  « Compte » ; les saisies en attente partent d'abord, puis Cloudflare
  Access ferme la session et montre la page de connexion ; les données
  restent dans l'appareil.
- **Compteurs, première partie** (#10, D-018) : l'onglet Compteurs, comme
  la maquette, avec « Eau potable » et « Forage ». « Nouveau relevé » : date
  et heure préremplies, index lu en m³ à trois décimales, virgule acceptée,
  « Compteur remplacé » et le dernier index de l'ancien compteur, note.
  L'appli calcule le volume depuis le relevé précédent, les jours et la
  moyenne par jour ; un index incohérent est refusé dans les deux sens, avec
  un message ; l'historique, replié au départ, permet de modifier et de
  supprimer un relevé, et les volumes se recalculent.
- **Graphique de consommation** (#11, D-019) : sous l'historique des
  relevés, replié au départ ; un simple graphique en bâtons, un an par
  défaut (« 1 mois », « 3 mois », « Tout », « De… à… » aussi), une barre par
  mois ou par semaine ; le volume entre deux relevés réparti sur le temps
  écoulé ; le chiffre d'une barre au toucher ; « Voir en tableau » ; les
  totaux par année dessous. Ce qui n'est pas connu s'écrit « — ».
- **Page Météo, première partie** (#12, D-020) : la commune de la météo dans
  les réglages, cherchée par son nom et choisie d'un toucher ; la météo lue
  par l'appareil chez Open-Meteo (gratuit, modèle « Automatique »), en
  arrière-plan, et gardée pour rester visible sans réseau avec l'heure de la
  dernière lecture ; aujourd'hui, les 7 prochains et les 7 derniers jours :
  temps du jour, températures, vent moyen et rafales, pluie, ET0 (eau qui
  s'évapore) et déficit (ET0 − pluie), par jour et en cumul, plein champ et
  sous tunnel ; « Actualiser ». Une donnée absente s'écrit « — ».
- **« Noter la pluie » et historique des précipitations** (#13, D-021) : la
  pluie lue au pluviomètre (aujourd'hui, hier ou un autre jour passé, avec
  une note) remplace l'estimation du modèle pour ce jour dans le déficit,
  et l'écran dit « pluie mesurée » ; elle se modifie, change de jour ou se
  supprime. L'appli garde chaque jour la pluie prévue pour le lendemain.
  L'historique, replié au départ : 7, 30 ou 90 jours, aujourd'hui compris ;
  pluie prévue, estimée et mesurée, jamais mélangées ; totaux des seuls
  jours connus (une pluie non notée n'est pas un zéro) ; graphique en
  bâtons, le chiffre d'un jour au toucher, et son tableau.
- **Minuteur, première partie** (#14, D-022) : « Irriguer maintenant »,
  un gros bouton au-dessus des onglets sur le téléphone, dans le menu sur
  l'ordinateur ; à l'aspersion une zone, au goutte-à-goutte plusieurs zones
  cochées, chacune avec son minuteur, démarrés ensemble ; durée = mm ÷ mm/h,
  la dose proposée dit d'où elle vient ; nord et sud d'un même bloc jamais
  ensemble à l'aspersion (sauf « Deux lignes dans un bloc »). Les minuteurs
  en cours restent en vue sous la barre du haut, sur le téléphone et sur
  l'ordinateur ; « Arrêter plus tôt » par un appui long, les mm du temps
  écoulé notés. Allé au bout, l'arrosage est noté fait à son heure de fin,
  même appli fermée. En attendant la passerelle : « Réglez votre Horloge
  sur 1 h 40 » à chaque départ, et l'appli ouverte sonne à la fin jusqu'à
  « Arrêt » (pas écran verrouillé) ; puis la zone suivante en une touche.
  Dans la Semaine, les arrosages d'aujourd'hui.
- **Alarme par la passerelle** (#15, D-023) : dans les réglages, « Alarme
  de fin d'arrosage » : l'Horloge du téléphone réglée par la passerelle
  (par défaut), la passerelle elle-même (secours à l'essai) ou sans
  passerelle. Sur un téléphone Android, « Démarrer » confie les minuteurs à
  la passerelle (un seul lien pour plusieurs zones) et « Arrêter plus tôt »
  la prévient. Si elle n'est pas installée, Chrome rouvre l'appli, qui dit
  de régler l'Horloge à la main et propose de télécharger la passerelle.
  « Essayer l'alarme dans 1 minute » depuis les réglages. Depuis
  l'ordinateur, l'Horloge se règle à la main, comme avant.
- **Planning de la semaine, première partie** (#16, D-024) : l'onglet
  Semaine, du lundi au dimanche, ouvert sur aujourd'hui, avec des flèches
  d'une semaine à l'autre. Deux listes à part, « Aspersion » et
  « Goutte-à-goutte », en deux étapes : cocher les zones arrosées, puis
  toucher leurs jours et régler le total de mm de la semaine, que l'appli
  partage entre les jours touchés (30 mm sur 3 jours = 10 + 10 + 10 ;
  10 mm = 3,3 + 3,3 + 3,4) ; chaque jour montre sa part, la ligne sa
  durée. La part d'un jour se change à la main ; « Régler les mm de la
  semaine d'un coup » pour toutes les zones cochées, une famille ou un
  bloc. Le déficit de la semaine aide à décider ; l'option « Proposer les
  mm d'après la météo », éteinte par défaut, écrit son chiffre à côté du
  vôtre, avec « Prendre ce chiffre ». « Toute la semaine » réunit les deux
  listes, jour par jour, et signale une zone cochée sans jour.
- **Cases « fait » et minuteur relié au planning** (#18, D-025) : chaque
  ligne dit son prévu et son arrosé ; allé au bout, le minuteur coche sa
  ligne tout seul ; arrêté plus tôt, elle est « en partie », avec
  « Démarrer le reste » ; cocher = arrosé tel que prévu ; décocher une
  ligne remplie par un minuteur efface ses mm, après confirmation.
  « Toute la semaine » s'ouvre sur aujourd'hui : zones d'hier à faire,
  « Ce soir, au programmateur », aspersion de jour avec « Démarrer »,
  goutte-à-goutte du jour branché ensemble, arrosages hors planning ; sur
  l'ordinateur, les sept jours en colonnes ; « 14 faites sur 22 cette
  semaine ». « Irriguer maintenant » propose la part du jour ; une zone
  prévue un autre jour, arrosée hors planning, peut cocher ce jour-là ;
  la zone suivante du planning du jour.
- **Le soir au programmateur** (#19, D-026) : « Ce soir, au
  programmateur » donne les vannes dans l'ordre des zones, la durée à
  régler et le total de la nuit, avec un avertissement doux au-delà du
  repère (6 h par défaut, dans les réglages) et quand le nord et le sud
  d'un bloc passent la même nuit ; le lendemain matin, « Cette nuit :
  fait ? » (« Tout fait comme prévu », ou « Pas fait » : la zone revient
  le soir même) ; « Faire de jour cette fois » et « Remettre de nuit » ;
  la ligne du jour en tête de la page Météo, qui mène à la Semaine.
- **La semaine suivante et la reprise automatique** (#20, D-027) : chaque
  nouvelle semaine reprend la semaine passée (mêmes zones, mêmes jours,
  mêmes mm, cases décochées), d'abord en aperçu, recalculé tant qu'on n'y
  touche pas, avec « Vider cette semaine » ; elle est enregistrée à la
  première modification ou le lundi à 0 h, sans jamais écraser une
  semaine déjà décidée. Réglage « Reprendre la semaine passée
  automatiquement », allumé par défaut. « Tout remettre pour la semaine
  suivante » montre le détail, avec « Garder exactement les mêmes jours »,
  « Remplacer » ou « Ajouter », puis « Annuler » ; « Reprendre la
  dernière semaine remplie » après une semaine sautée. Dans chaque bloc
  arrosé des deux côtés, la semaine suivante commence là où est restée
  la ligne : le nord et le sud échangent leurs jours. « Ligne au nord »,
  et « Votre ligne est au nord : commencez par B2 nord ? ».
- **Exports en tableur** (#21, D-028) : les arrosages faits (zone, façon,
  date, heure, mm, durée, et comment : minuteur, programmateur ou à la
  main), les relevés des deux compteurs (index, volume depuis le
  précédent, compteur remplacé) et les précipitations jour par jour
  (prévue, estimée et mesurée), chacun dans un fichier `.csv` qui s'ouvre
  tel quel dans un tableur français, sur une période au choix (au départ,
  la saison en cours, depuis le 1er avril). La feuille d'export montre le
  début du fichier avant de le télécharger. Depuis les réglages
  (« Fichiers et tableurs »), l'onglet Compteurs et l'historique des
  précipitations.
- **Bilan de saison** (#22, D-029) : une page ouverte depuis la Semaine,
  sur la saison en cours, l'année précédente ou les 12 derniers mois :
  les m³ estimés des arrosages (mm × surface de la zone) et, à côté, sans
  rapprochement, les m³ lus aux deux compteurs ; puis les mm et les m³
  estimés de chaque zone, par façon d'arroser, « — » quand la surface
  manque. « Exporter le bilan en tableur » en fait un fichier `.csv`,
  avec les zones puis les compteurs.
- **Rappel d'export, une fois par mois** (#23, D-030) : un mois après le
  dernier fichier de toutes les données (ou, sans fichier, après la plus
  ancienne donnée notée), la page Météo propose « Exporter le fichier »,
  tout de suite, ou « Plus tard », qui le repousse d'une semaine. Un
  fichier exporté sur un appareil éteint le rappel sur l'autre, et le
  fichier dit lui-même de quand il date. La carte « Fichiers et
  tableurs » des réglages dit le dernier fichier.
- **Alertes météo, dans l'appli** (#24, D-031) : sur la prévision que lit
  l'appareil, un bandeau rouge « Alerte météo » en haut de la page Météo
  pour aujourd'hui et les 3 jours suivants, un bandeau jaune « À
  surveiller » du 4e au 7e jour, et « Alerte aujourd'hui » dans la carte
  du jour. Trois alertes : le gel des cultures cochées dans « Mes
  cultures en place » (les 51 cultures à seuil du module, seuils
  affichés, curseur de microclimat), le rappel de purge du circuit d'eau
  dès 5 °C (réglable), avec « Purgé », commun aux deux appareils, et
  « Circuit remis en eau », et les rafales de vent, éteintes tant qu'un
  seuil n'est pas confirmé. Chaque ligne ouvre son réglage, dans la
  nouvelle rubrique « Alertes météo » des réglages. Les notifications
  attendent le petit serveur de l'étape 8, et son « vas-y ».
- **Base du serveur déclarée pour le premier déploiement** (#25, D-032) :
  sur le « vas-y » du porteur du 3 décembre 2026, la base de la ferme
  (Durable Object SQLite, gratuit) est déclarée dans la configuration en
  ligne ; Cloudflare la crée au premier déploiement, qui attend toujours le
  jeton. Tant que la connexion par code n'est pas posée, le serveur refuse
  toute demande.
- **Notifications des alertes météo, même appli fermée** (#28, D-035) :
  dans les réglages, rubrique « Alertes météo », « Recevoir les
  notifications sur ce téléphone » (ou « sur cet ordinateur ») : le
  navigateur demande l'accord, l'appareil s'abonne au serveur ; « Envoyer
  une notification d'essai » et « Ne plus les recevoir ici ». Le serveur
  veille toutes les 5 minutes, au réveil de la base de la ferme, tant
  qu'un appareil est abonné : il relit la prévision au plus une fois par
  heure et envoie chaque alerte des 3 jours à venir une fois par jour
  visé, de nouveau si elle se dégrade nettement, avec le texte du
  bandeau ; un toucher ouvre la page Météo. Heures de silence
  facultatives, éteintes au départ (de 21 h à 6 h proposé), communes aux
  deux appareils : rien ne part pendant, tout part à la fin.
- **Rappel du soir « Pensez au programmateur ce soir »** (#31, D-039) :
  facultatif, éteint au départ ; dans les réglages, carte « Programmateur
  du soir », son interrupteur et son heure (18 h 30 proposé), et le même
  interrupteur dans « Ce soir, au programmateur ». Le serveur l'envoie à
  chaque appareil qui reçoit les notifications, une fois par soir, dans
  l'heure qui suit l'heure choisie, seulement quand des vannes sont à
  régler, jamais pendant les heures de silence : « Pensez au programmateur
  ce soir : 3 vannes, 4 h 10 en tout. » ; un toucher ouvre la Semaine.
- **Pastille « notification envoyée »** (#31, D-039) : sur le bandeau
  rouge de la page Météo, quand le serveur dit avoir notifié toutes ses
  alertes, à ce téléphone ou à l'ordinateur.
- **Sauvegarde automatique** (#32, D-040) : une copie de toutes les
  données par semaine, faite par le serveur dans la base de la ferme
  (rien de créé sur Cloudflare), les 8 dernières gardées. Dans les
  réglages, carte « Sauvegarde automatique » : la date de la dernière
  copie, « Sauvegarder maintenant », et « Les N copies gardées », chacune
  avec « Restaurer cette copie », qui remplace toutes les données, après
  confirmation, sur les deux appareils, comme l'import d'un fichier.
- **Reprise du matériel** (#34, D-041) : les mm/h de l'aspersion des
  blocs B et BF, de chaque tunnel et du goutte-à-goutte, lus dans l'écran
  « Matériel » du module et validés par le porteur chiffre par chiffre
  (celui du goutte-à-goutte corrigé par lui, d'après les gaines posées),
  sont saisis dans les réglages de l'appli en ligne. Ce sont des données
  de la ferme, gardées hors du dépôt ; le code ne change pas.
- **Alerte orage** (#41, D-042), à la demande du porteur : quand la
  prévision annonce un orage pour un jour (« Orage » ou « Orage avec
  grêle » sur la page Météo), une ligne dans le bandeau, la première de
  son jour : « Orage annoncé demain. Débranchez la pompe d’irrigation et
  coupez le disjoncteur de la pompe du forage au tableau électrique. »
  En rouge et notifiée une fois par jour visé dans les 3 jours, en jaune
  du 4e au 7e jour, comme les autres alertes. Dans les réglages,
  rubrique « Alertes météo », l'interrupteur « Orage », allumé au départ.

### Modifié

- **Carte « Fichiers et tableurs »** (#32, D-040) : « La copie
  automatique protège déjà d'un téléphone perdu ; le fichier protège
  d'une erreur », comme la maquette.
- **Bouton des réglages redessiné** (#30, D-038) : trois curseurs au lieu
  de la roue dentée, dans la barre du haut du téléphone, dans le menu de
  l'ordinateur et dans « Choisir la commune » ; choix du porteur après son
  essai.

### Corrigé

- **Le parcours navigateur de l'import sans réseau ne perd plus son
  clic** (#40) : au retour du réseau, la copie de la semaine arrive et la
  carte « Sauvegarde automatique » grandit, juste au-dessus du bouton
  « Importer un fichier de données ». Quand cela tombait entre l'appui et
  le relâchement du clic, le bouton s'était déplacé et le clic ne lui
  arrivait pas : le parcours échouait (une fois sur `main`, le 4 décembre
  2026 à 20 h 33, après #38). Il attend désormais que la page ne bouge
  plus avant de cliquer, comme les deux parcours des exports depuis les
  réglages, exposés à la même cause. L'appli ne change pas.
- **« Ne plus les recevoir ici » n'est plus défait par l'ouverture de
  l'appli** (#39) : à chaque ouverture, l'appli rappelle au serveur
  l'abonnement de l'appareil aux notifications. Touché pendant ce rappel,
  « Ne plus les recevoir ici » pouvait arriver au serveur avant lui, et le
  serveur réabonnait l'appareil juste après l'avoir oublié. L'oubli attend
  désormais la fin du rappel. Trouvé par un parcours navigateur qui
  échouait parfois (PR #38, le 4 décembre 2026 au soir), désormais rejoué
  exprès dans ce cas.
- **« En moins d'un jour » au lieu de « en 0 jour »** (#35) : entre deux
  relevés d'un compteur à quelques minutes d'intervalle, le détail du
  relevé et la carte du compteur disaient « en 0 jour ». Ils disent
  désormais « en moins d'un jour » ; les autres durées ne changent pas
  (« 0,5 jour », « 2 jours »), et la moyenne reste « — » sous un jour
  d'écart. Trouvé à la recette sur l'ordinateur du porteur, le 4 décembre
  2026 au matin.
- **Deux parcours navigateur des minuteurs ne dépendent plus de l'heure**
  (#33) : « Arrêter plus tôt » et la fin qui sonne avant la zone suivante
  échouaient s'ils partaient entre 23 h 26 (ou 23 h 50) et minuit : leur
  horloge simulée part de l'heure réelle et avance de 34 (ou 10) minutes,
  si bien qu'ils cherchaient l'arrosage de la veille sous « aujourd'hui ».
  Dans ce cas, ils partent désormais un peu plus tôt. L'appli ne change
  pas. Trouvé en lançant les contrôles de #32 à 23 h 27.
- **Le serveur en ligne accepte les demandes de l'appli** (#29, D-036) :
  il les refusait toutes, même passées par la connexion par code (« Le
  serveur n'est pas encore en service » dans les réglages, rien ne
  passait d'un appareil à l'autre, les notifications ne s'allumaient
  pas), car Cloudflare ne lui transmet pas la parole de la connexion par
  code. Il vérifie désormais lui-même le jeton de Cloudflare Access, avec
  deux secrets que le porteur saisit dans les réglages du Worker ; d'ici
  là, l'appli dit toujours « pas encore en service ». Trouvé à l'essai du
  porteur, le 3 décembre 2026 au soir. Les deux secrets sont saisis par
  le porteur le 4 décembre : vérifié en ligne le même matin (#34).
- **L'aspersion d'un tunnel ou d'un bloc fleurs démarre** (#17) : choisir
  T1 à T4 ou un bloc fleurs à l'aspersion dans « Irriguer maintenant »
  cassait l'écran, et rien ne démarrait : l'appli lisait le réglage « Deux
  lignes dans un bloc », qui n'existe que pour les blocs B. La règle « nord
  et sud jamais ensemble » ne regarde plus que les blocs qui ont deux
  moitiés. Trouvé en reliant le planning au minuteur (étape 7).
- **Écran redessiné même après un changement très rapide** (#6) : un
  changement survenu entre l'affichage et le début de l'écoute (un échange
  avec le serveur fini en quelques millièmes de seconde, au démarrage)
  n'était pas montré ; l'écran le voit désormais aussitôt.

### Sécurité

- **Connexion par code vérifiée par le serveur lui-même** (#29, D-036) :
  chaque demande doit porter un jeton de Cloudflare Access signé par une
  clé de l'équipe Access, pour l'application de l'appli, et pas périmé ;
  un jeton mal formé, d'une autre application ou autrement signé est
  refusé. Les deux secrets (l'équipe et l'étiquette de l'application) sont
  saisis par le porteur, jamais écrits dans le dépôt.
- **Notifications chiffrées pour l'appareil seul** (#28, D-035) : chaque
  message est chiffré pour l'appareil qui le reçoit ; le service de
  notification du navigateur le remet sans pouvoir le lire. Le serveur
  signe ses envois avec une clé qu'il tire lui-même et garde dans sa base
  (rien à saisir, rien dans le dépôt), n'envoie qu'aux services de
  notification connus et ne donne aucune adresse électronique. Le service
  worker ne montre que des messages bien formés et n'ouvre que des pages
  de l'appli.
- **Identifiant du compte Cloudflare masqué dans tout le journal du
  déploiement** (#26, D-033) : GitHub écrit l'environnement de chaque pas en
  tête du journal public et n'y masque que les secrets ; le job lit donc
  l'identifiant du compte dans un secret, que le porteur crée (la variable
  du même nom ne sert plus qu'en attendant). Trouvé au premier déploiement,
  le 3 décembre 2026 à 20 h 42, réussi à la fusion de #25 : l'appli est en
  ligne et la base de la ferme créée.
- **Exports sans formule** (#21, D-028) : dans les fichiers tableur, une
  note qui commence comme une formule (« = », « + », « - », « @ ») est
  précédée d'une apostrophe, pour que le tableur ne l'exécute jamais.
- **Open-Meteo, seule exception nommée** (#12, D-020) : la politique de
  sécurité du site permet à la page de demander des données aux deux seules
  adresses d'Open-Meteo, sans cookie ; rien n'en est chargé ni exécuté. N'y
  partent que la position de la commune choisie et le nom cherché.
- **Serveur gardé** (#6, D-014) : seules les demandes venues de l'appli
  elle-même et passées par la connexion par code (Cloudflare Access) sont
  servies ; 120 demandes par minute au plus ; corps borné et vérifié ;
  réponses jamais mises en cache, sans détail technique.
- **Journal du déploiement filtré** (#3, D-011) : `scripts/deployer.sh`
  masque l'identifiant du compte Cloudflare et toute adresse électronique dans
  le journal public du job, recopie une erreur de déploiement dans une
  annotation et annonce l'adresse et la version déployées. Jeton de
  déploiement à droits minimaux.

