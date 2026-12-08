# Registre des décisions

Ce registre conserve les décisions qui doivent survivre aux interruptions et
aux changements d'intervenant. Une nouvelle décision complète la liste ; elle
ne réécrit pas silencieusement une décision antérieure. Toutes les décisions
ci-dessous sont celles du porteur, François, prises le 1er décembre 2026
(sauf mention), sauf D-009 qui reprend une règle générale du projet.

## D-001 — Une application séparée, pour sa seule ferme

Plus de logiciel multi-fermes (changement de programme du 29 novembre 2026).
Le module d'irrigation actuel reste en l'état, en libre service sur son
GitHub, et n'est plus touché depuis ici. L'application simplifiée est une
**application distincte** (décision du 1er décembre, entre 18 h 43 et 18 h 45)
qui reprend le matériel et les réglages de la ferme à l'identique, par simple
lecture et avec son « vas-y » exprès. Contenu : météo avec ET0, minuteur avec
vraie alarme, planning de la semaine, cases « fait », compteurs notés à la
main. Le cahier des charges est `contrat-appli-simplifiee.md`, version 3.

## D-002 — Dépôt public, licence PolyForm Shield, `main` protégée

Le dépôt `lechampdelaurore-boop/appli-irrigation-ferme` est **public** (le
choix prudent « privé » proposé d'abord a été corrigé par le porteur), sous
licence **PolyForm Shield 1.0.0**, comme le moteur hydrique commun. Il ne
contient aucun secret ni donnée personnelle. L'archive privée
`module-irrigation-otf` n'est jamais touchée. `main` est protégée par un jeu
de règles GitHub : PR obligatoire (sans approbation requise), pas de
suppression, pas de poussée forcée. Créé par le porteur sur GitHub (l'accès de
l'assistant ne permettait pas de créer un dépôt ni de poser la protection).

## D-003 — Le cahier des charges version 3 et la maquette version 17 font foi

Le contrat version 3 intègre les deux relectures du 1er décembre
(`relecture-cahier-des-charges.md`, `relecture-complete-maquette-et-contrat.md`
; 198 vérifications sur 198 à 384, 420 et 1440 px). **Le porteur a validé la
maquette version 17 le 1er décembre 2026 à 21 h 56** (« C'est bon pour moi »).
Le code ne s'écarte du contrat ni de la maquette sans décision écrite ici.

## D-004 — L'alarme passe par une petite application Android « passerelle »

L'étage D du contrat § 4.2 est retenu : une petite application Android sans
écran, installée à la main (APK, hors Play Store, sans frais), qui règle le
minuteur de l'Horloge du téléphone ; c'est l'Horloge qui sonne. Raisons :
l'essai 1 (ouvrir l'Horloge depuis Chrome) a échoué, l'alarme dans la page ne
sonne pas écran verrouillé (essai 2), et le porteur ne veut « pas une
notification, une alarme ». L'alarme ne s'arrête jamais toute seule et ne
dépend jamais du réseau. À réaliser tôt : c'est le risque principal du projet.

## D-005 — Hébergement sur le compte Cloudflare du porteur, gratuit

Hébergement sur le compte Cloudflare du porteur, forfaits gratuits, aucun
paiement (le budget reste au porteur). L'hébergement du **socle technique**
est autorisé par le porteur (étape 1). Toute autre création sur Cloudflare
(Worker des alertes, stockage des sauvegardes automatiques, protection par
code) demande son « vas-y » exprès au moment voulu ; l'assistant ne change
jamais un réglage Cloudflare.

## D-006 — Logo : piste A

Le logo est la **piste A** : une goutte blanche portant une horloge bleue, sur
fond vert #0b694d (charte du module). Fichiers dans le projet
(`appli-simplifiee/logo/` : `logo.svg`, favicons, icônes 192 et 512, icônes
« maskable », `apple-touch-icon.png`).

## D-007 — Déficit climatique : façon A

Le déficit est ET0 − pluie, jamais sous 0, par jour et en cumul. **Le cumul
de la semaine est le total de l'ET0 moins le total de la pluie** (façon A,
réponse du 1er décembre à 21 h 55), et non la somme des déficits de chaque
jour : une grosse pluie compense aussi les jours secs. Le déficit jour par jour
est celui du plein champ ; sous tunnel, ET0 × 0,80 sans pluie, cumul seul.
C'est une information pour décider les mm, jamais une consigne.

## D-008 — Nord et sud jamais ensemble : en aspersion seulement

Pour un bloc B, « nord et sud ne tournent jamais en même temps » ne vaut que
pour l'**aspersion** (un seul matériel déplacé), sauf réglage « Deux lignes
dans ce bloc ». En goutte-à-goutte, nord et sud peuvent tourner ensemble
(réponse du 1er décembre à 21 h 55).

## D-009 — Modèle et effort ; Fable interdit

Le modèle Fable est interdit pour toute tâche (coordination, fils, code,
documents). Code : Opus 5.5 · Max. Travail sans code (registres, contrats,
recherche) : Sonnet 5.5 · Moyen. Chaque étape de `docs/ROADMAP.md` porte son
réglage ; jamais un réglage inférieur sans accord écrit du porteur. Exception
ponctuelle déjà accordée : la relecture complète du 1er décembre (Fable puis
Opus 5.5 · Élevé), qui ne crée aucun précédent.

## D-010 — Règles de planning arrêtées le 1er décembre

- Le chiffre de mm d'une zone est **le total de la semaine**, partagé à parts
  égales entre les jours cochés (18 mm sur 3 jours = 3 × 6 mm).
- Chaque nouvelle semaine **reprend d'elle-même la semaine passée** (mêmes
  zones, jours et totaux, cases décochées, échange nord/sud des blocs),
  réglage allumé par défaut, désactivable ; le porteur corrige en cochant et
  décochant ; la reprise s'affiche d'abord en aperçu et ne produit jamais
  d'écrasement.
- Aspersion des blocs B et BF : un seul réglage commun ; chaque tunnel T1 à T4
  garde le sien ; un seul réglage de goutte-à-goutte.
- Le matériel d'un bloc arrose le nord puis le sud (déplacé, réglage minimal).
- Un seul modèle de prévision, « Automatique » d'Open-Meteo, lu directement par
  le téléphone ; aucune option de choix.
- Aucune notification d'arrosage ; les seules notifications sont les alertes
  météo (gel, purge, rafales) et le rappel facultatif du soir.

## D-011 — Déploiement : jeton à droits minimaux, journal public filtré

Prise le 1er décembre 2026 par l'assistant (fil du socle, PR #3), sur la
recommandation, dans le cadre de D-005 et de la règle de sécurité
d'`AGENTS.md` ; le porteur l'applique en créant son jeton.

- Le jeton d'API du déploiement est un **jeton personnalisé** : Workers
  Scripts en édition et Account Settings en lecture, limité au compte du
  porteur, rien d'autre. Pas le modèle « Edit Cloudflare Workers » : il donne
  aussi la lecture de l'adresse électronique, que Wrangler affiche quand un
  jeton est refusé, et le journal de la CI d'un dépôt public est lisible par
  tous.
- Avec ce jeton, Wrangler ne trouve pas seul le compte : la variable de dépôt
  `CLOUDFLARE_ACCOUNT_ID` est posée par le porteur (même valeur que pour le
  module), jamais écrite dans le dépôt.
- Le job passe par `scripts/deployer.sh` (tests : `tests/deployer.test.ts`) :
  identifiant du compte masqué et toute adresse électronique remplacée avant
  d'atteindre le journal ; en cas d'échec, la fin de la sortie filtrée est
  recopiée dans une annotation d'erreur, lisible par l'API des contrôles quand
  le journal ne l'est pas ; en cas de réussite, une annotation donne
  l'adresse et la version déployées.

## D-012 — Passerelle Android : outillage et signature

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 2, PR #4), sur l'option recommandée, comme le coordinateur l'a
demandé ; elle tranche le point ouvert « outillage de compilation et
signature » de la roadmap.

- **Outillage** : Gradle 9.6.1, téléchargé chez gradle.org avec sa somme de
  contrôle vérifiée (pas de « wrapper » binaire dans le dépôt) ; plugin
  Android 9.5.0 et son Kotlin intégré ; Java 17 ; Android 10 (API 29) au
  minimum, Android 16 (API 36) visé ; aucune bibliothèque tierce. La
  passerelle est construite **uniquement par GitHub Actions**, gratuitement
  (`.github/workflows/passerelle-android.yml`) : tests, lint, signature et
  permissions vérifiées, essai sur un téléphone virtuel, puis publication de
  l'APK en pré-version GitHub depuis `main`, téléchargeable depuis le
  téléphone. Le porteur n'installe aucun outil.
- **Signature du prototype** : une clé jetable par construction, créée dans
  la CI, jamais conservée, que personne ne voit. Conséquence acceptée : avant
  d'installer une version plus récente, désinstaller l'ancienne.
- **Signature de la version signée** (sortie du prototype) : une clé stable,
  rangée seulement dans les secrets du dépôt (`PASSERELLE_CLE_BASE64`,
  `PASSERELLE_CLE_MOT_DE_PASSE`), que la CI emploie dès qu'elle les trouve.
  La façon de la créer sans que personne ne la voie se choisira à ce moment,
  avec un geste du porteur, qui saisit lui-même tout secret. Jamais de clé ni
  de mot de passe dans le dépôt ni dans les journaux.
- **Écarté** : Android Studio sur l'ordinateur du porteur (installation lourde,
  gestes techniques) ; une clé gardée dans le cache de la CI (un dépôt public
  le laisse lire à des PR venues d'ailleurs) ; une clé fabriquée sur la
  machine de l'assistant (il la verrait).
- **N'est pas une décision** : la façon de sonner. Le prototype sait régler
  l'Horloge (D-004, par défaut) et sonner lui-même (secours mis à l'essai) ;
  D-004 vaut tant que le porteur n'a pas tranché après son essai.

## D-013 — Squelette : données dans l'appareil, une ligne par réglage

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 3, PR #5), sur l'option recommandée, dans le cadre du contrat § 7 et
des règles invariantes d'`AGENTS.md`.

- **Copie dans l'appareil** : IndexedDB, la base intégrée au navigateur. Tout
  est lu au démarrage et gardé en mémoire, pour que l'écran réponde sans
  attendre (§ 7 quinquies) ; chaque saisie est écrite aussitôt et mise en
  attente d'envoi, jusqu'à ce que le serveur l'ait reçue (§ 7, règle a).
  L'appli demande au navigateur un stockage durable (jamais effacé pour
  faire de la place).
- **Une « ligne » par donnée** : la synchronisation et la règle « la plus
  récente gagne » (§ 7, règle b) portent sur une ligne, et chaque réglage est
  sa propre ligne (mm/h d'un matériel, surface d'une zone…) : deux
  modifications faites sur le téléphone et sur l'ordinateur ne s'écrasent que
  si elles touchent le même réglage. « Plus récente » se lit sur l'heure de la
  modification, puis, à égalité exacte, sur l'identifiant de l'appareil, tiré
  au hasard une fois pour toutes ; une saisie est toujours plus récente que la
  précédente du même appareil. Un effacement est une ligne comme une autre.
- **Mêmes règles des deux côtés** : la validation des lignes et des réglages
  vit dans `src/donnees/lignes.ts` et `src/metier/reglages.ts`, que le
  serveur reprendra telles quelles.
- **Bornes de saisie** (bon sens, pas agronomie) : mm/h plus grand que 0 et au
  plus 200 ; dose habituelle plus grande que 0 et au plus 500 mm par semaine ;
  surface plus grande que 0 et au plus 100 000 m² ; un champ vidé veut dire
  « inconnu » et s'écrit « — ».
- **Au départ** : mm/h et doses inconnus (« — », jamais inventés, en
  attendant la reprise du module) ; surfaces du plan 2026 (contrat § 3) ;
  « Deux lignes dans un bloc » éteint.
- **Écarts provisoires avec la maquette** : chaque onglet porte un « Bientôt
  ici » tant que son étape n'est pas faite ; le bouton « Irriguer maintenant »
  arrive avec l'étape 6 ; les rubriques des réglages propres aux autres
  étapes arrivent avec elles. Comme dans la maquette, la barre du haut n'a pas
  de logo (il reste l'icône de l'appli et de l'onglet).

## D-014 — Serveur et synchronisation : une base Durable Object, derrière la connexion par code

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 3, PR #6), sur l'option recommandée, dans le cadre du contrat § 7 et
§ 7 quater, de D-005 et de D-013.

- **La base** : un « Durable Object » à base SQLite (classe `Ferme`,
  `serveur/ferme.ts`), gratuit sur le forfait de base de Cloudflare. Un seul
  pour la ferme : il traite les demandes une par une, deux appareils ne
  peuvent pas se marcher dessus. Écartés : D1 (base à créer à part, et un
  droit de plus pour le jeton de déploiement de D-011) ; KV (ni ordre
  d'arrivée, ni écriture d'un seul tenant).
- **Pas encore créée** : la base n'existe que dans l'environnement d'essai
  local (`env.essai` de `wrangler.jsonc`, jamais déployé). En ligne, sans
  elle, le serveur répond « base absente », et l'appli dit « Le serveur n'est
  pas encore en service » en gardant tout dans l'appareil. La créer revient à
  remonter la liaison `FERME` et sa migration au niveau principal de
  `wrangler.jsonc`, par une petite PR, **après le « vas-y » exprès du
  porteur** (D-005) et la connexion par code posée. Le jeton de déploiement
  de D-011 devrait suffire (Workers Scripts en édition) : non vérifié.
- **Le serveur** (`serveur/`) : du code pour les seules adresses `/api/*`
  (`run_worker_first`), les pages restant servies comme fichiers, sans
  compter. `POST /api/synchro/envoyer` reçoit les saisies et rend celles
  refusées parce qu'une version plus récente est déjà là, avec cette version ;
  `GET /api/synchro/recevoir?depuis=N` rend les lignes arrivées après le
  numéro N ; `GET /api/connexion` ramène à l'appli après la page de connexion.
  Gardes, dans l'ordre : demande venue de l'appli elle-même ; passée par la
  connexion par code (Cloudflare remplit `ctx.access` quand Access a admis la
  personne ; sinon, refus) ; base créée ; 120 demandes par minute au plus ;
  corps bien formé, 500 lignes et 1 Mo au plus. Réponses jamais mises en
  cache, sans détail technique. Validation des lignes : celle de l'appli
  (`src/donnees/lignes.ts`), la même des deux côtés.
- **La synchronisation** (`src/donnees/synchro.ts`) : recevoir d'abord les
  lignes arrivées depuis le dernier échange (le serveur les numérote dans
  leur ordre d'arrivée ; l'appareil garde le numéro de la dernière reçue),
  puis envoyer les saisies en attente. Un échange au démarrage, deux secondes
  après une saisie, au retour du réseau, au retour sur l'appli, et toutes les
  cinq minutes tant qu'elle est à l'écran ; un seul à la fois ; abandonné au
  bout de 30 secondes. Une saisie ne quitte l'attente que quand le serveur
  l'a reçue (règle a). Une saisie de cet appareil remplacée par une plus
  récente faite ailleurs est dite à l'écran jusqu'à « Compris » (règle b).
  Si la base du serveur a été recréée (son identifiant change), l'appareil
  lui renvoie tout ce qu'il a ; si l'appli apprend de nouvelles sortes de
  lignes, elle relit tout le serveur.
- **À l'écran** : la pastille « Hors réseau » et le message « modifié sur
  l'ordinateur à 18 h 12 » de la maquette ; un bandeau « Connexion expirée »
  avec « Se reconnecter » ; l'état des échanges et « Envoyer maintenant »
  dans « Vos données » des réglages.
- **Restent ouverts** : « Fermer la session » (maquette, réglages), quand la
  connexion par code sera posée ; sur la version en ligne, que Cloudflare
  remplit bien `ctx.access` derrière la protection de l'adresse workers.dev
  (non vérifié : sinon, le serveur refuse tout, sans risque pour les données,
  et la protection se pose autrement).

## D-015 — Ouverture sans réseau : un service worker écrit à la main

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 3, PR #7), sur l'option recommandée, dans le cadre du contrat § 7 et
§ 7 quinquies (« ouverture sans réseau ≤ 1 s », appli installable dont les
fichiers sont gardés dans le téléphone).

- **Un service worker** (`src/hors-reseau/sw.ts`), petit programme que le
  navigateur garde et lance devant chaque page de l'appli. À son
  installation, il garde dans l'appareil (sa « réserve ») la page et les
  fichiers de cette version : code, style, polices, icônes de l'onglet,
  manifeste (9 fichiers, environ 145 Ko). Ensuite, toute adresse de l'appli
  ouvre la page gardée sans attendre le réseau ; les données viennent de la
  copie dans l'appareil (D-013), et la synchronisation se fait en
  arrière-plan (D-014). Les grandes icônes de l'écran d'accueil ne sont pas
  gardées : elles ne servent pas à ouvrir l'appli.
- **Écrit à la main, sans bibliothèque** (Workbox écarté : une dépendance de
  plus pour une soixantaine de lignes). Ses règles vivent à part et sont
  testées (`src/hors-reseau/regles.ts`) ; il est vérifié avec les types d'un
  service worker (`tsconfig.sw.json`).
- **Jamais le serveur ni la connexion** : `/api/` et `/cdn-cgi/` (Cloudflare
  Access) passent toujours par le réseau, comme les autres sites ; « Se
  reconnecter » atteint donc toujours la page de connexion.
- **Mise à jour** : après `vite build`, `scripts/reserve.ts` inscrit dans
  `/sw.js` la liste des fichiers à garder et leur empreinte ; une nouvelle
  version de l'appli change donc `/sw.js`. Le navigateur le relit à chaque
  ouverture et à chaque retour sur l'appli, installe la nouvelle version en
  arrière-plan (fichiers relus sur le serveur, jamais dans le cache du
  navigateur, pour que la page gardée aille avec ses fichiers), puis efface
  l'ancienne réserve : la nouvelle version sert dès l'ouverture suivante.
  L'appli ne se recharge jamais d'elle-même sous les doigts.
- **Connexion expirée** : l'appli s'ouvre quand même depuis l'appareil, et
  l'échange avec le serveur le dit (« Connexion expirée », « Se
  reconnecter », D-014). Une nouvelle version ne s'installe qu'avec une
  connexion valide ; sinon l'ancienne reste, entière.
- **Parcours navigateur** : le service worker est coupé partout, sauf dans
  `e2e/hors-reseau.spec.ts`, pour que les autres parcours voient le réseau
  tel quel.

## D-016 — Fichier de sauvegarde : tout exporter ; l'import remplace tout

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 3, PR #8), sur l'option recommandée, dans le cadre du contrat § 4.9
(« Exporter mes données » / « Importer ») et de la maquette version 17
(réglages, « Fichiers et tableurs »). Le contrat ne dit pas ce que fait
l'import : ce qui suit le fixe.

- **Le fichier** : `irrigation-ferme-AAAA-MM-JJ.json`, lisible par un humain,
  avec toutes les données en place de l'appli (les réglages aujourd'hui ; les
  données des étapes suivantes y entreront sans changer de forme), l'heure de
  l'export et l'appareil qui l'a fait. Il est préparé dans le navigateur et
  rangé avec les téléchargements : rien ne passe par le serveur.
- **L'import remplace tout, après confirmation** (« Remplacer toutes les
  données de l'appli par celles de ce fichier ? », avec l'heure et l'appareil
  de la sauvegarde) : chaque donnée du fichier redevient une saisie de cet
  appareil, faite à l'instant ; toute donnée absente du fichier est effacée.
  Tout est vérifié avant, par les règles de la saisie (D-013), puis écrit
  d'un coup : une seule donnée illisible, et rien ne change. Écarté :
  mélanger le fichier aux données en place, qui laisserait en place l'erreur
  à réparer. Pour revenir en arrière, il suffit d'importer un fichier exporté
  avant.
- **Les deux appareils** : l'import part au serveur comme toute saisie, et
  l'autre appareil suit (« modifié sur l'ordinateur à … », D-014). Pour
  remplacer aussi ce que l'autre appareil a noté, l'import commence par un
  échange avec le serveur et ne se fait que s'il aboutit ; sans réseau, avec
  une connexion expirée ou un serveur qui ne répond pas, rien ne change et
  l'appli dit quoi faire. Tant que le serveur n'est pas en service (base non
  créée, D-014), chaque appareil garde ses propres données : l'import ne
  remplace que celles de cet appareil, et le dit.
- **Fichier refusé**, chaque fois avec « Rien n'a été changé » : plus de
  10 Mo, pas une sauvegarde de l'appli, venu d'une version plus récente de
  l'appli, ou abîmé.
- **Le rappel d'export** arrive avec l'étape 9. Le contrat (§ 4.9) dit « une
  fois par mois », la maquette version 17 « Rappel chaque semaine pour le
  fichier » : à trancher par le porteur d'ici là ; recommandation : une fois
  par mois, comme le contrat. La phrase de la maquette « La copie automatique
  protège déjà d'un téléphone perdu » attend la copie automatique (stockage
  des sauvegardes, 🔶 « vas-y » exprès) ; d'ici là, l'appli dit seulement
  « Le fichier protège d'une erreur : gardez-le en lieu sûr ».
- **Parcours navigateur** : le plafond de 120 demandes par minute (D-014)
  se compte désormais par ferme. En ligne, il n'y a qu'une ferme : rien ne
  change. Dans les parcours, chacun a sa ferme d'essai, donc son plafond ;
  ensemble, ils frôlaient le plafond commun (114 demandes en 25 secondes
  avec ceux de l'import). Avant de recharger la page, un parcours attend
  que la saisie soit écrite dans l'appareil.

## D-017 — « Fermer la session » : Cloudflare ferme, puis la page de connexion

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 3, PR #9), sur l'option recommandée, dans le cadre du contrat
§ 7 quater (« vous pouvez « Fermer la session » depuis les réglages ») et de
la maquette version 17 (réglages, « Compte » : « ce bouton montre la page de
connexion »).

- **Le bouton** mène à l'adresse de Cloudflare Access qui ferme la session
  (`/cdn-cgi/access/logout`, sur le domaine de l'appli), avec retour vers
  `/api/connexion` (paramètre `returnTo`) : Cloudflare efface le témoin de
  connexion, puis montre la page de connexion, qui ramène à l'appli après un
  nouveau code. Ces deux adresses passent toujours par le réseau, jamais par
  la réserve de l'appareil (D-015).
- **D'abord les saisies** : avant de fermer, l'appli envoie les saisies en
  attente ; celles qui ne partent pas restent dans l'appareil et partiront
  après la reconnexion (§ 7, règle a). Sans réseau, la page de Cloudflare
  est hors d'atteinte : l'appli le dit et ne fait rien.
- **Les données restent dans l'appareil** : leur copie sert à ouvrir
  l'appli sans réseau (§ 7). Écarté : tout effacer à la fermeture, qui
  perdrait les saisies pas encore parties et l'usage sans réseau.
- **Portée** : d'après la documentation de Cloudflare (« Session
  management »), la fermeture « revokes the user's session across all
  applications » ; le module d'irrigation, protégé sur le même compte,
  demandera donc aussi un nouveau code. La carte le dit, sous le bouton, en
  plus du texte de la maquette. **Non vérifié** tant que la connexion par
  code n'est pas posée : la page montrée par Cloudflare, le retour vers la
  page de connexion, l'effet sur le module et sur l'autre appareil.

## D-018 — Compteurs : l'index noté, le reste calculé

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 4, PR #10), sur l'option recommandée, dans le cadre du contrat § 4.6
et de la maquette version 17 (onglet Compteurs, « Nouveau relevé »,
« Supprimer ce relevé ? »).

- **Une ligne par relevé** : collection `releves` (D-013), identifiant tiré
  au hasard. Un relevé garde le compteur (eau potable ou forage), la date et
  l'heure à la ferme, à la minute, l'index lu en m³ (trois décimales au
  plus, le litre ; 99 999 999,999 au plus), la case « compteur remplacé »,
  le dernier index de l'ancien compteur (facultatif, seulement pour un
  compteur remplacé) et une note (500 caractères au plus). La même règle
  vaut pour l'appli, le serveur et le fichier de sauvegarde
  (`src/metier/compteurs.ts`, seule source des règles des compteurs). La
  nouvelle collection fait relire une fois tout le serveur aux appareils
  (D-014).
- **Calculé, jamais écrit à côté** : le volume depuis le relevé précédent,
  le nombre de jours et la moyenne par jour se recalculent à chaque
  affichage à partir des relevés. Une correction ou une suppression, sur cet
  appareil ou sur l'autre, recalcule donc tout, sans chiffre périmé. Le
  contrat dit « affichés et gardés » : chaque relevé de l'historique les
  montre, et l'export tableur (étape 9) les reprendra de la même règle.
  Écarté : les écrire dans la ligne du relevé, ce qui ferait deux vérités à
  tenir d'accord.
- **Les jours** se comptent sur l'horloge de la ferme, où chaque jour fait
  24 heures : un relevé de 7 h 50 est à 7 jours pile de celui de 7 h 50 la
  semaine d'avant, changement d'heure ou pas. Ils s'écrivent à une décimale
  (« 6,5 jours »). La moyenne s'écrit « — » sous un jour d'écart (§ 4.6).
- **Au litre près, sans arrondi en douce** : un volume est arrondi au litre
  (trois décimales) pour effacer les poussières de calcul ; un index tapé
  avec plus de trois décimales est refusé, avec ce qu'il faut écrire, jamais
  arrondi.
- **Contrôle dans les deux sens** (§ 4.6) : un index ne peut être plus petit
  que celui du relevé précédent, ni plus grand que celui du relevé suivant,
  y compris pour un relevé ancien ajouté ou corrigé. Sont refusés aussi un
  second relevé du même compteur à la même minute et une date à venir. Le
  message cite le relevé en cause, avec sa date et son index, et dit quoi
  vérifier ; rien n'est gardé.
- **Compteur remplacé** : l'index noté est celui du nouveau compteur, compté
  depuis zéro ; le volume vaut le dernier index de l'ancien compteur moins
  l'index précédent, plus le nouvel index. Sans ce dernier index
  (facultatif), le volume de ce relevé s'écrit « — », jamais un zéro
  inventé ; les relevés suivants se calculent normalement.
- **Une contradiction venue d'ailleurs** (deux appareils, une suppression)
  n'est pas refusée après coup : le volume s'écrit « — » et l'historique dit
  « ce relevé contredit le relevé d'avant : vérifiez-le ». Avant de
  supprimer un relevé dont l'absence créerait une telle contradiction (celui
  d'un compteur remplacé, surtout), la confirmation le dit.
- **L'écran**, comme la maquette : deux onglets, « Eau potable » et
  « Forage » ; en tuiles, le dernier index et le volume depuis le relevé
  d'avant ; « Nouveau relevé » ; l'historique replié au départ, du plus
  récent au plus ancien, avec « Modifier » et « Supprimer » à chaque relevé.
  Les feuilles qui montent du bas sont des dialogues du navigateur : Échap
  et le geste « retour » d'Android les ferment, et le focus revient au
  bouton qui les a ouvertes. Le bandeau de la synchronisation nomme le
  relevé : « Relevé « Eau potable » du 24 novembre modifié sur l'ordinateur
  à 18 h 12 ».
- **Arrivent ensuite** : le graphique de consommation et les totaux par
  mois et par année (PR suivante de l'étape 4) ; l'export tableur des
  relevés (étape 9). Les tests n'emploient que des relevés fictifs ; aucun
  relevé réel n'entre dans le dépôt sans décision du porteur (AGENTS.md).

## D-019 — Graphique de consommation : le volume réparti sur le temps, « — » plutôt qu'un total faux

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 4, PR #11), sur l'option recommandée, dans le cadre du contrat § 4.6
(« un simple graphique en bâtons, rien de plus ») et de la maquette
version 17 (onglet Compteurs, « Graphique de consommation »).

- **Répartition** : le volume entre deux relevés est réparti sur le temps
  écoulé entre eux, à la minute, sur l'horloge de la ferme (D-018) ; une
  barre en reçoit la part du temps qu'elle partage avec cet intervalle. Les
  barres se partagent la période sans trou ni double compte : leur somme
  est le total de la période. Rien n'est compté avant le premier relevé ni
  après le dernier, et l'écran le dit sous le graphique ; une barre que nul
  relevé n'encadre s'écrit « pas de relevé ». Avec moins de deux relevés, le
  graphique dit « — » et pourquoi.
- **Volume inconnu** : un intervalle au volume inconnu (compteur remplacé
  sans le dernier index de l'ancien, relevé qui contredit le précédent,
  D-018) rend « — » toute barre, tout total de période et tout total
  d'année qu'il touche. Écarté : additionner le reste, ce qui donnerait un
  total trop petit présenté comme juste (une donnée absente reste « — »,
  AGENTS.md). L'écran dit pourquoi et renvoie à l'historique ; noter le
  dernier index de l'ancien compteur rend tout connu.
- **Périodes** (maquette) : « 1 mois » (la semaine en cours et les 4
  d'avant), « 3 mois » (la semaine en cours et les 12 d'avant), « 1 an »
  par défaut (le mois en cours et les 11 d'avant), « Tout » (depuis le
  premier relevé), « De… à… » (deux dates, remises dans l'ordre, sans jour
  à venir). Jusqu'à 100 jours, une barre par semaine, du lundi au dimanche ;
  au-delà, une barre par mois. Une barre ne compte que les jours de la
  période.
- **Chiffres** : un chiffre après la virgule (la centaine de litres) pour
  les deux compteurs ; écart à la maquette, qui écrivait le forage sans
  décimale : un petit volume de forage sur une semaine s'y écrirait « 0 ».
  La seconde tuile donne la moyenne en m³ par jour sur le temps compté de
  la période, au litre près comme dans l'historique ; écart à la maquette
  (« par mois » ou « par semaine ») : une moyenne par mois compterait comme
  entiers le premier mois et le mois en cours, qui ne le sont pas.
- **Toucher** : sur le téléphone, douze barres font chacune moins de 48 px
  de large (§ 7 bis). Ce n'est donc pas chaque barre qui est un bouton,
  mais tout le graphique, une seule grande cible : le doigt posé, ou glissé,
  choisit la barre dessous, et son chiffre s'écrit au-dessus du graphique.
  Au clavier et pour un lecteur d'écran, le graphique est un curseur
  (flèches, début, fin) qui dit le nom et le chiffre de la barre. « Voir en
  tableau » donne tous les chiffres. Écart à la maquette : la valeur de la
  plus haute barre n'est pas écrite au-dessus d'elle (elle pouvait sortir
  du cadre sur le téléphone) ; elle se lit au toucher et dans le tableau.
- **Totaux** : par année sous le graphique, d'après tous les relevés,
  chacun avec les relevés qui le bornent quand ils tombent dans l'année
  (« 2026 : 341,0 m³ (du 5 janvier au 30 novembre) ») ; par mois, ce sont
  les barres de « 1 an » et leur tableau.
- **Mêmes chiffres partout** : `src/metier/consommation.ts` est leur seule
  source ; l'export tableur de l'étape 9 les reprendra. Les tests
  n'emploient que des relevés fictifs.

## D-020 — Météo : la commune est un réglage, l'appareil lit Open-Meteo, rien n'est inventé

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 5, PR #12), sur l'option recommandée, dans le cadre du contrat
§ 4.1, § 6 et § 7 quinquies, et de la maquette version 17 (page Météo).

- **La commune, un réglage** (§ 6 : « commune (pas de choix du modèle de
  prévision) ») : `meteo.commune`, dans la collection `reglages` (D-013),
  garde le nom, une précision (le code postal s'il est unique, le
  département, la région) et la position. Aucune au départ : la vraie
  commune est une donnée de la ferme, qui n'entre pas dans le dépôt public
  sans décision du porteur ; il la choisit lui-même dans les réglages, et
  elle passe à l'autre appareil comme tout réglage. Tant qu'il n'y en a
  pas, la page Météo invite à la choisir et rien n'est demandé à personne.
  Elle se cherche par son nom (2 lettres au moins) chez Open-Meteo, en
  France, parmi les seuls lieux habités (pas un aéroport), et se choisit
  d'un toucher. Les tests n'emploient qu'une commune fictive. La nouvelle
  sorte de réglage fait relire une fois tout le serveur aux appareils
  (D-014).
- **Lue par l'appareil, en arrière-plan** (§ 4.1, § 7 quinquies) : une
  seule demande à Open-Meteo, sans cookie et sans passer par le serveur de
  l'appli, pour la position de la commune : les 7 jours passés,
  aujourd'hui et les 7 à venir, modèle « Automatique », sans choix. Elle
  part à l'ouverture de l'appli, au retour sur l'appli, au retour du
  réseau, au changement de commune et sur « Actualiser » ; l'écran ne
  l'attend jamais. Une lecture de moins d'un quart d'heure n'est pas
  refaite, sauf sur « Actualiser » : c'est le milieu entre « à chaque
  ouverture » (§ 4.1) et « mise en cache une heure » (§ 7 quinquies), qui
  évite de redemander la même chose à chaque passage d'une appli à l'autre
  sans laisser une prévision vieillir. Au-delà de 20 secondes, la demande
  est abandonnée, comme sans réseau.
- **Gardée dans l'appareil seulement** : la dernière lecture n'est pas
  envoyée au serveur ; chaque appareil lit la sienne. Sans réseau, elle
  reste affichée avec son heure (« Pas de réseau. La dernière lecture reste
  affichée (hier à 7 h 05) »). Elle n'est jamais montrée pour une autre
  commune que celle des réglages.
- **Rien d'inventé** : chaque chiffre reçu est vérifié (unité, bornes
  plausibles, jours qui se suivent) ; un chiffre absent ou hors bornes
  s'écrit « — », jamais 0. Un jour passé ne compte que s'il était fini à
  l'heure de la lecture : lu le jour même, ce n'était qu'une prévision, et
  sa pluie celle d'une demi-journée. Le nom du vent moyen chez Open-Meteo
  (`wind_speed_10m_mean`) n'a pas pu être essayé en vrai depuis la machine
  de l'assistant : s'il était refusé, la demande repart sans lui, le vent
  moyen s'écrit « — » et le reste arrive quand même. Les mm sont arrondis
  à 0,1 dès la lecture : le cumul est ainsi la somme exacte de la colonne
  affichée.
- **Déficit** (D-007) : par jour, ET0 − pluie, jamais sous 0, en plein
  champ ; en cumul, total de l'ET0 moins total de la pluie, jamais sous 0,
  en plein champ, et sous tunnel ET0 × 0,80 sans pluie (coefficient du
  contrat § 4.1, repris tel quel). La pluie prévue compte à 100 %. Un seul
  jour inconnu rend le cumul « — ».
- **L'écran**, comme la maquette : aujourd'hui (temps du jour,
  températures, vent moyen et rafales, pluie prévue, ET0, déficit), les 7
  prochains et les 7 derniers jours (cumuls en tuiles, puis un tableau jour
  par jour, le vent sous chaque jour), « Dernière lecture », le nom du
  modèle et « Actualiser ». Les mm s'écrivent toujours à une décimale
  (« 0,0 »), comme dans la maquette. Écarts : « Vent 9 km/h du nord »
  plutôt que « Vent 9 km/h nord » ; la première ligne « Aujourd'hui :
  10 zones à arroser » arrive avec la Semaine (étape 7), le bandeau des
  alertes avec l'étape 8.
- **Sécurité** : la politique de sécurité du site permet à la page de
  demander des données aux deux seules adresses d'Open-Meteo (prévisions,
  recherche de commune), et à rien d'autre ; un test vérifie qu'elles sont
  celles du code. N'y partent que la position de la commune et le nom
  cherché.
- **Arrivent ensuite** : « Noter la pluie » et l'historique des
  précipitations (seconde PR de l'étape 5).

## D-021 — Pluie : la mesurée remplace l'estimée dans le déficit, la prévue est gardée la veille, l'historique ne mélange rien

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 5, PR #13), sur l'option recommandée, dans le cadre du contrat
§ 4.8 et de la maquette version 17 (« Noter la pluie », « Historique des
précipitations »).

- **La pluie notée** (« mesurée », au pluviomètre) : une ligne par jour,
  dans la collection `pluies` (l'identifiant est le jour), avec les mm (de
  0 à 500, au dixième, virgule acceptée, rien n'est arrondi en douce) et
  une note facultative. Le jour : aujourd'hui par défaut, hier d'un
  toucher, ou un autre jour passé au calendrier ; jamais un jour à venir.
  0 mm se note (« vérifié, rien n'est tombé »), ce qui n'est pas la même
  chose qu'une pluie non notée. Une pluie notée sur un jour qui en a déjà
  une la remplace, et la feuille le dit avant. Elle se modifie (même son
  jour, si elle a été notée au mauvais : elle quitte alors l'ancien) et se
  supprime sans confirmation, comme dans la maquette. Elle passe à l'autre
  appareil et dans le fichier de sauvegarde comme toute donnée ; changée
  plus tard sur l'autre appareil, la plus récente gagne et l'appli le dit
  (D-014).
- **Elle remplace l'estimation du modèle pour ce jour dans le déficit**
  (§ 4.8) : la tuile « Pluie mesurée aujourd'hui », et les 7 derniers jours
  (le jour marqué « pluie mesurée », le cumul, la phrase qui dit combien de
  jours ont leur pluie mesurée). C'est le seul endroit où une nature en
  remplace une autre : l'historique les garde séparées.
- **La pluie prévue, gardée la veille** : chaque lecture de la météo garde
  la pluie annoncée pour le lendemain du jour de la lecture, à la ferme,
  dans la collection `previsions` (une ligne par jour : les mm). Une
  lecture plus tardive du même jour la remplace si l'annonce a changé :
  l'historique garde la dernière annonce de la veille. Une pluie annoncée
  inconnue n'est pas gardée (jamais un zéro inventé), et un jour dont la
  veille n'a vu aucune lecture reste « — ». Rien de « prévu » avant le
  premier jour gardé ; l'écran le dit. Ces lignes passent à l'autre
  appareil et dans le fichier de sauvegarde ; l'appli les écrivant seule,
  elles ne comptent pas parmi « vos saisies en attente », et leur
  remplacement par l'autre appareil n'est pas annoncé.
- **La pluie estimée** (par le modèle, après coup) : les jours passés lus
  chez Open-Meteo, dans la même demande unique, qui remonte désormais à
  90 jours au lieu de 7 (de quoi remplir la plus longue période). Un jour
  ne compte que s'il était fini à l'heure de la lecture (D-020) ; celle
  d'aujourd'hui reste donc « — » jusqu'au lendemain.
- **L'historique des précipitations**, replié au départ, comme la
  maquette : les 7, 30 ou 90 derniers jours, aujourd'hui compris, 30 par
  défaut ; une tuile par nature, avec la somme des seuls jours connus et
  leur nombre s'il en manque (« 4 jours sur 30 ») : une pluie non notée
  n'est pas comptée comme un zéro. Un graphique en bâtons, prévue (orange)
  et mesurée (bleu) côte à côte : une barre par jour jusqu'à 31 jours, au-delà
  une par semaine du lundi au dimanche, nommée par son lundi comme dans le
  graphique de consommation (« Semaine du 30 novembre »), les deux semaines
  du bord tronquées à la période. Les trois chiffres d'un jour au toucher
  (le graphique entier est une seule cible, D-019) et au clavier. « Voir en
  tableau » : les trois chiffres de chaque jour, le plus récent en haut ; une
  pluie mesurée s'y touche pour la modifier ou la supprimer.
- **Écarts à la maquette** : « Exporter en tableur » arrive avec les
  exports (étape 9) ; une ligne dit la période (« Du 2 novembre au
  1er décembre, en mm par jour ») ; le nombre de jours connus dans les
  tuiles ; « premier jour gardé » plutôt que « premier jour d'usage » (la
  première pluie prévue gardée est celle du lendemain du premier usage).
- **Les données** : deux collections de plus dans les règles communes à
  l'appli, au serveur et au fichier de sauvegarde (`src/donnees/lignes.ts`) ;
  la liste des collections change, et avec elle la signature des règles :
  les appareils relisent une fois tout le serveur (D-014).

## D-022 — Minuteur : une ligne par arrosage, la fin calculée, l'Horloge réglée à la main en attendant la passerelle

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 6, PR #14), sur l'option recommandée, dans le cadre du contrat
§ 4.2 et § 4.2 ter, de D-004, D-008 et D-012, et de la maquette version 17
(« Irriguer maintenant », minuteurs en cours, fin d'arrosage).

- **L'étape 6 en deux PR.** La première (#14) : « Irriguer maintenant »,
  plusieurs minuteurs ensemble, « Arrêter plus tôt », la fin et la
  sonnerie dans l'appli (étage B), la zone suivante. La seconde : l'alarme
  par la passerelle (étage D) : un réglage pour choisir ce qui sonne
  (l'Horloge, par défaut, D-004, ou la passerelle elle-même), l'appel de la
  passerelle au départ et à l'arrêt plus tôt. Les deux façons de sonner
  restent possibles : le choix final revient au porteur après son essai
  (D-012).
- **Le soir au programmateur (§ 4.2 bis) passe à l'étape 7** : la liste
  « Ce soir, au programmateur » (vannes, durées, total de la nuit,
  avertissement au-delà de 6 h), « Fait cette nuit ? » et « Faire de jour
  cette fois » se calculent à partir du planning de la semaine, qui
  n'existe pas encore. Le rappel facultatif de fin de journée est une
  notification : il arrive avec le Worker des notifications (étape 8, sur
  « vas-y » exprès).
- **Une ligne par arrosage**, dans la collection `arrosages`, avec un
  identifiant tiré au hasard au départ : la zone, la façon d'arroser, les
  mm demandés, le mm/h au départ (la durée reste celle du départ, même si
  le réglage change ensuite), l'heure du départ, l'heure de l'arrêt plus
  tôt (vide sinon) et ce qui sonne à la fin. La ligne s'écrit au départ,
  puis une seule fois de plus, à l'arrêt plus tôt. **Rien ne s'écrit à la
  fin** : la fin, le temps qui reste et les mm arrosés se calculent
  d'après l'heure de départ et la durée (§ 4.2 point 4) ; un minuteur allé
  au bout est donc noté fait à son heure de fin, même appli fermée
  (point 6), sur les deux appareils. Les règles de la ligne sont communes
  à l'appli, au serveur et au fichier de sauvegarde
  (`src/metier/arrosages.ts`) ; la liste des collections change, et avec
  elle la signature des règles : les appareils relisent une fois tout le
  serveur (D-014).
- **Durée** = mm ÷ mm/h, en minutes entières arrondies au plus près, une
  minute au moins (§ 4.2 point 2), 24 heures au plus (la limite de
  l'Horloge d'Android et de la passerelle). Les mm d'un arrosage : au
  dixième, plus de 0, au plus 500 mm (le plafond de la dose habituelle,
  D-013) ; rien n'est arrondi en douce.
- **« Irriguer maintenant »** : un gros bouton au-dessus des onglets sur le
  téléphone, dans le menu sur l'ordinateur, qui ouvre une page à part avec
  « Retour ». Aspersion ou goutte-à-goutte ; aucune zone choisie à
  l'ouverture ; la grille des zones de la maquette (blocs nord et sud,
  blocs fleurs, tunnels). À l'aspersion, une seule zone ; au
  goutte-à-goutte, plusieurs (« Tout sélectionner »), la même dose pour
  toutes ou zone par zone, et « Démarrer 3 minuteurs ensemble » lance un
  minuteur par zone, à la même heure. Une zone qui tourne déjà ne se
  choisit pas (« en cours »). La durée et l'heure de fin se lisent avant
  le départ.
- **La dose proposée dit d'où elle vient** (§ 4.2 point 1) : en attendant
  le planning, c'est la dose habituelle du matériel, réglée dans les
  réglages (« Proposé : dose habituelle de la semaine, à corriger si
  besoin. ») ; sans dose habituelle, le champ reste vide et l'écran le
  dit. La part du jour, et la part d'un jour prévu, arrivent avec la
  Semaine (étape 7).
- **Rien ne démarre quand quelque chose manque**, et l'écran dit quoi
  corriger : des mm absents ou illisibles, le mm/h du matériel pas encore
  noté (« sans lui, la durée ne se calcule pas »), plus de 24 heures
  d'arrosage, une zone qui tourne déjà, et, **à l'aspersion seulement**,
  l'autre moitié du bloc qui tourne à l'aspersion (D-008 : « Attendez la
  fin de B1 nord, ou cochez B1 dans « Deux lignes dans un bloc », dans les
  réglages »). En goutte-à-goutte, nord et sud tournent ensemble.
- **Les minuteurs en cours**, sous la barre du haut des écrans à onglets,
  sur les deux appareils : pour chaque zone, les mm, « fin vers 15 h 42 »,
  le temps qui reste à la seconde et une barre d'avancement ; à partir de
  deux, une ligne par zone, et « Arrêter un minuteur… » déplie la liste.
- **« Arrêter plus tôt »** : un appui long (le bouton se remplit en
  0,8 seconde), jamais un toucher. L'arrêt se fait quand on relâche le
  doigt sur le bouton (ce geste pourra ouvrir la passerelle, seconde PR) ;
  un simple toucher rappelle de garder le doigt appuyé ; au clavier, Entrée
  ou Espace tenus. Les mm notés sont ceux du temps écoulé, arrondis au
  dixième (§ 4.2 point 5) ; une feuille les dit (« 3,4 mm notés sur 10 mm
  demandés ») et rappelle d'arrêter aussi le minuteur de l'Horloge, avec
  l'heure à laquelle il sonnerait. Arrêté sur l'autre appareil, l'appli le
  dit (« Arrosage de B6 nord arrêté plus tôt »). Pas de pause.
- **Au départ, tant que la passerelle n'est pas reliée** : « Réglez votre
  Horloge sur 1 h 40 », la durée de chaque zone en très gros (§ 4.2,
  étage D) ; ces arrosages sont notés « sans passerelle ».
- **La fin** regarde l'appareil qui a démarré l'arrosage. Si l'appli y est
  ouverte (ou rouverte dans les 2 minutes), elle sonne (étage B) : écran
  rouge qui clignote (fixe si le téléphone demande moins d'animations), bip
  en boucle et vibration, jusqu'à « Arrêt » ; plusieurs fins ensemble sont
  regroupées, avec « Arrêter tout » et un « Arrêt » par ligne. Jamais d'arrêt
  tout seul, ni par « retour » ou Échap. L'écran reste allumé pendant un
  minuteur sans passerelle et pendant la sonnerie, quand le navigateur le
  permet. Une fin remarquée plus tard (appli rouverte dans les 12 heures)
  est dite une fois, sans sonner. **Ce n'est pas l'alarme** : l'étage B ne
  sonne pas écran verrouillé (épreuve 0) ; l'alarme reste l'Horloge, réglée
  à la main ici, par la passerelle ensuite.
- **La zone suivante** (§ 4.2 point 3) : à la fin d'une aspersion sur une
  moitié de bloc, l'appli propose en une touche l'autre moitié, avec la même
  dose (« Déplacez le matériel, puis B1 sud, 10 mm (même dose) »), sauf si
  elle tourne ou a déjà été arrosée à l'aspersion le même jour ; « Plus
  tard » la laisse. La zone suivante du planning du jour arrive avec la
  Semaine.
- **La Semaine**, en attendant le planning : une carte « Arrosages
  d'aujourd'hui » dit ce qui a été arrosé au minuteur ce jour, hors
  planning (§ 4.2 point 5) : en cours, fini, ou arrêté avec les mm notés.
- **Écarts à la maquette** : la carte des arrosages du jour dans la
  Semaine ; « Proposé : dose habituelle » plutôt qu'une part du jour (le
  planning manque) ; les deux rouges de l'écran de fin, plus sombres que
  ceux de la maquette, pour que le texte blanc se lise à 7:1 (charte,
  § 7 bis) ; la durée à régler dans l'Horloge écrite en 40 px.

## D-023 — Alarme : l'Horloge par défaut, la passerelle appelée au départ et à l'arrêt plus tôt, la page de secours quand elle manque

Prise dans la nuit du 1er au 2 décembre 2026 par l'assistant (fil de
l'étape 6, seconde PR, #15), sur l'option recommandée, dans le cadre du
contrat § 4.2 (étage D), de D-004, D-012 et D-022, et de la maquette
version 17 (carte « Alarme de fin d'arrosage » des réglages). Elle complète
D-022 sur un point : la ligne d'un arrosage peut s'écrire une fois de plus,
quand la passerelle manque ou refuserait le lien (voir plus bas).

- **Un réglage, « Alarme de fin d'arrosage »**, dans les réglages, après
  « Deux lignes dans un bloc » : ce qui sonne à la fin d'un arrosage.
  Trois choix : « L'Horloge du téléphone, réglée par la passerelle (par
  défaut) » (D-004), « La passerelle elle-même (secours, à l'essai) »
  (D-012), ou « Sans passerelle : je règle l'Horloge moi-même ». C'est une
  ligne de réglage comme les autres (`alarme.sonnerie` : `horloge`,
  `passerelle` ou `sans-passerelle`), la même sur les deux appareils ; ses
  règles sont communes à l'appli, au serveur et au fichier de sauvegarde
  (`src/metier/reglages.ts`). La version des règles passe à 3 : les
  appareils relisent une fois tout le serveur (D-014). **Le choix final
  entre l'Horloge et la passerelle revient au porteur après son essai** ;
  d'ici là, l'appli garde les deux.
- **Le lien** : l'appli écrit exactement le lien du contrat de la
  passerelle (`passerelle-android/README.md`, « Le lien », version 1), avec
  les règles de `Lien.kt` (identifiants, 50 minuteurs au plus, nom de 60
  caractères au plus, fin à moins de 24 heures) : elle n'envoie jamais un
  lien que la passerelle refuserait (`src/metier/passerelle.ts`). Le
  minuteur porte l'identifiant de l'arrosage et le nom de la zone. Depuis
  Chrome, le lien part sous la forme « intent: », qui vise la passerelle
  (`io.github.lechampdelaurore_boop.passerelle`) et donne une page de
  secours.
- **Seulement depuis un téléphone Android, juste après un appui** : la
  passerelle ne s'installe que là, et Chrome n'ouvre une autre appli qu'à
  la suite d'un geste. Trois appuis l'appellent : « Démarrer » (après le
  retour à l'écran précédent, attendu jusqu'au bout pour que rien ne coupe
  l'appel), « Arrêter plus tôt » (quand on relâche le doigt) et l'essai des
  réglages. Depuis l'ordinateur, l'appli ne l'appelle jamais.
- **Au départ** : avec l'Horloge ou la passerelle choisie, tous les
  minuteurs d'un départ partent à la passerelle en un seul lien ; l'appli
  revient à l'écran précédent, sans feuille, et la barre des minuteurs dit
  « l'Horloge du téléphone sonnera à la fin » (ou « la passerelle »).
  L'appli ouverte ne sonne pas en plus : elle ne sonne que sans passerelle
  (D-022). Sans passerelle choisie, depuis l'ordinateur, ou pour un lien
  que la passerelle refuserait (rien ne lui est alors confié, et ces
  arrosages passent « sans passerelle »), c'est la feuille « Réglez votre
  Horloge sur 1 h 40 » de D-022, qui dit pourquoi en une phrase.
- **À l'arrêt plus tôt**, sur le téléphone : l'appli prévient la
  passerelle (lien « arreter »). La passerelle annule sa propre alarme ;
  pour un minuteur de l'Horloge, elle ouvre la liste des minuteurs de
  l'Horloge et rappelle de l'y arrêter, car Android ne permet à aucune appli
  d'arrêter un minuteur de l'Horloge. La feuille de l'arrêt le dit :
  « L'appli a demandé à la passerelle d'annuler l'alarme de 15 h 42 » ou
  « La passerelle ouvre l'Horloge : arrêtez-y aussi le minuteur ». Arrêté
  depuis l'ordinateur : « Arrêtez aussi le minuteur de l'Horloge du
  téléphone », ou « La passerelle sonnera quand même sur le téléphone… :
  touchez alors « Arrêt » », avec l'heure prévue.
- **La passerelle n'est pas installée** : Chrome ouvre alors la page de
  secours, l'adresse de l'appli suivie de `?passerelle=absente&id=…` (les
  minuteurs du départ). L'appli rouverte passe ces arrosages, s'ils sont de
  cet appareil et encore en cours, « sans passerelle » (**la ligne s'écrit
  une fois de plus : cela complète D-022**), montre « Réglez votre
  Horloge » avec la raison et le bouton « Télécharger la passerelle », et
  sonne elle-même si elle est ouverte à la fin. Après un arrêt plus tôt ou
  un essai, la page de secours ne porte aucun minuteur : une feuille dit que
  la passerelle n'est pas installée, et d'arrêter soi-même un minuteur de
  l'Horloge qui tournerait encore. L'adresse redevient celle de l'écran ;
  recharger la page ne refait rien.
- **L'essai, depuis les réglages** (téléphone Android, Horloge ou
  passerelle choisie) : « Essayer l'alarme dans 1 minute » confie à la
  passerelle un minuteur « Essai de l'appli » d'une minute, le temps de
  verrouiller le téléphone ; l'écran dit l'heure à laquelle ça doit sonner.
  L'essai n'est pas noté comme un arrosage.
- **Télécharger la passerelle** : un bouton vers les pré-versions GitHub du
  dépôt, dans la carte des réglages et quand la passerelle manque. Elle
  s'installe une fois, à la main (`passerelle-android/README.md`).
- **Limite connue** : quand la passerelle est installée, la page ne sait
  pas si elle a bien reçu le lien, car Chrome ne le lui dit pas. Si Chrome
  refusait de l'ouvrir sans rien dire, rien ne sonnerait. L'essai sur le
  téléphone du porteur le dira (non vérifié à ce jour).
- **Écarts à la maquette** : la carte des réglages propose les trois choix,
  l'essai et le bouton de téléchargement (la maquette n'y montrait qu'un
  texte) ; l'absence de la passerelle ne se sait qu'au premier appel, quand
  Chrome rouvre la page de secours : elle se dit alors dans une feuille, et
  non d'avance dans la carte ; pas de message « Minuteur démarré » au
  départ : la barre des minuteurs en cours, en haut de l'écran, le montre.

## D-024 — Planning de la semaine : une ligne par zone, par façon et par semaine ; le total partagé entre les jours cochés ; la météo à côté, jamais à la place

Prise le 2 décembre 2026 au matin par l'assistant (fil de l'étape 7,
première PR, #16), sur l'option recommandée, dans le cadre du contrat
§ 4.3, de D-007, D-008, D-010 et D-022, et de la maquette version 17
(Semaine : « Aspersion », « Goutte-à-goutte », « Toute la semaine »).

- **L'étape 7 en quatre PR**, fusionnées l'une après l'autre : 1) celle-ci,
  le planning à remplir (les deux listes en deux étapes, les totaux et les
  parts, « Régler d'un coup », « Toute la semaine », le déficit de la
  semaine et l'option « Proposer les mm d'après la météo ») ; 2) les cases
  « fait » et le minuteur relié au planning (§ 4.2 point 1, § 4.2 ter,
  § 4.4) ; 3) « Ce soir, au programmateur » (§ 4.2 bis, D-022) ; 4) la
  semaine suivante et la reprise automatique (§ 4.5, § 4.5 bis).
- **Une ligne par zone, par façon d'arroser et par semaine**, dans la
  collection `planning`. Son identifiant dit le lundi, la liste et la zone
  (`2026-11-30.aspersion.B1n`) ; sa valeur, les sept jours du lundi au
  dimanche (chaque jour : non touché, touché, ou touché avec une part
  écrite à la main, en mm) et le total de la semaine (en mm, ou vide s'il
  n'est pas connu). Cocher une zone à l'étape 1 crée sa ligne ; la décocher
  l'efface (« Annuler » la remet). La plus récente gagne, ligne par ligne,
  comme partout (D-014). Les règles de la ligne sont communes à l'appli, au
  serveur et au fichier de sauvegarde (`src/metier/planning.ts`) : un
  lundi, une façon et une zone connues, sept jours, des mm au dixième, au
  plus 500 mm (le plafond de la dose habituelle, D-013), une part à la
  main seulement avec un total connu, et des parts à la main qui ne
  dépassent jamais le total (elles le font exactement quand tous les jours
  touchés sont à la main). La liste des collections change, et avec elle
  la signature des règles : les appareils relisent une fois tout le
  serveur (D-014).
- **Le partage du total** (§ 4.3, D-010) : le total, moins les parts
  écrites à la main, se partage à parts égales entre les autres jours
  touchés ; chaque part est arrondie au dixième le plus proche et le
  dernier jour prend ce qui reste (30 mm sur 3 jours = 10 + 10 + 10 ;
  10 mm = 3,3 + 3,3 + 3,4 ; 11 mm = 3,7 + 3,7 + 3,6). **Précision** :
  quand cet arrondi ne laisserait rien au dernier jour (quelques dixièmes
  sur beaucoup de jours), les parts sont arrondies au dixième inférieur
  (1,1 mm sur 7 jours = six fois 0,1 puis 0,5) : jamais de part sous 0, et
  la somme des parts fait toujours le total. Un total inconnu donne des
  parts « — », jamais inventées.
- **Les gestes** (§ 4.3) : une zone cochée part de la dose habituelle de
  sa façon (D-013), sans jour ; toucher un jour le met ou l'enlève, et les
  jours non modifiés se re-partagent le total ; changer le total (champ,
  « − » et « + » d'un mm) remet les parts à égalité, et l'écran le dit ;
  « Changer la part d'un jour » ouvre une feuille, un champ par jour
  touché : un jour changé est « modifiée à la main », ne bouge plus quand
  on touche un autre jour, et le total se recalcule ; tous les jours à la
  main, le total est leur somme ; « Remettre des parts égales » garde le
  total. Quand un jour ajouté ne recevrait rien (toutes les parts déjà à
  la main), les parts reviennent à égalité, et l'écran le dit. Une zone
  cochée sans jour est signalée à l'étape 2 et dans « Toute la semaine ».
- **« Régler les mm de la semaine d'un coup »** règle des totaux de
  semaine, sur les zones déjà cochées de la liste : toutes, une famille
  (tous les B, tous les BF, tous les T) ou un bloc, nord et sud ; les parts
  reviennent à égalité. Il ne coche aucune zone.
- **Le déficit de la semaine** (D-007) aide à décider, en tête de
  l'étape 2 : plein champ (total ET0 − total pluie, jamais sous 0) et sous
  tunnel (ET0 × 0,80, sans pluie), du lundi au dimanche. Pour la semaine en
  cours, **les jours déjà passés comptent ce qui a été lu** (avec la pluie
  notée au pluviomètre quand elle existe, D-021) **et les jours à venir la
  prévision** : c'est le même total de la semaine, avec de vrais chiffres
  là où on les a. « — » tant que la prévision (7 jours) ne couvre pas toute
  la semaine (la semaine suivante ne se calcule donc que le dimanche), ou
  sans lecture ; pour une semaine passée, l'écran renvoie aux 7 derniers
  jours de la page Météo. C'est une information, pas une consigne.
- **L'option « Proposer les mm d'après la météo »** (§ 4.3) : un réglage
  comme les autres (`planning.proposer-mm`, éteint par défaut, le même sur
  les deux appareils ; version des règles 4), qui s'allume dans les
  réglages ou d'un toucher dans la liste. Allumée, chaque zone montre son
  total à côté de celui de la météo (« Semaine : vous 18 mm · météo
  22,3 mm ») avec « Prendre ce chiffre » ; le chiffre est le déficit de la
  semaine, plein champ pour les blocs B et BF, sous tunnel pour T1 à T4,
  au dixième ; il ne remplace jamais le total sans ce geste ; sinon
  « Vous : 18 mm · Météo : — » avec la raison.
- **« Toute la semaine »** s'ouvre d'abord, sur la semaine en cours :
  aujourd'hui, puis les jours suivants, puis les jours passés, l'un sous
  l'autre ; chaque jour donne ses zones, de l'aspersion au goutte-à-goutte
  dans l'ordre des zones, avec la part et la durée (« Aspersion de nuit ·
  6 mm · 1 h 00 » pour les blocs B et BF, qui passent au programmateur ;
  les tunnels et le goutte-à-goutte se font de jour). Les arrosages au
  minuteur d'aujourd'hui y restent notés, hors planning (D-022).
- **Repoussé aux PR suivantes de l'étape 7** : les cases « fait », les deux
  chiffres « prévu » et « arrosé », le compteur « 14 faites sur 22 », le
  « Démarrer » de la ligne du jour, la part du jour proposée dans
  « Irriguer maintenant » et la zone suivante du planning (PR 2) ; la
  semaine en sept colonnes sur l'ordinateur, avec la carte d'aujourd'hui
  (PR 2) ; « Ce soir, au programmateur » et « Fait cette nuit ? » (PR 3) ;
  la semaine suivante, « Ligne au : nord » et la reprise automatique
  (PR 4). Le rappel du soir reste à l'étape 8 (D-022).
- **Écarts à la maquette** : « Il y a 2 semaines » (et plus) plutôt que
  « Semaine passée » pour les semaines plus anciennes que la précédente ;
  le déficit de la semaine suivante calculé dès que la prévision la couvre
  (le dimanche), au lieu d'être toujours « — » ; l'interrupteur de l'option
  aussi dans les réglages (carte « Proposer les mm d'après la météo »).

## D-025 — Cases « fait » : l'arrosé calculé depuis les minuteurs, la case cochée = arrosé tel que prévu ; le minuteur relié à sa ligne

Prise le 2 décembre 2026 par l'assistant (fil de l'étape 7, deuxième PR,
#18), sur l'option recommandée, dans le cadre du contrat § 4.2 points 1
et 3, § 4.2 ter et § 4.4, de D-008, D-022 et D-024, et de la maquette
version 17 (Semaine, « Toute la semaine » ; « Irriguer maintenant »).

- **Prévu et arrosé** (§ 4.4) : chaque ligne du planning (une zone, une
  façon, un jour) porte le prévu, sa part du total de la semaine (D-024),
  et l'arrosé. **L'arrosé n'est jamais écrit à la fin d'un minuteur : il
  se calcule** à partir des arrosages au minuteur de cette zone, de cette
  façon, commencés ce jour-là (`src/metier/cases.ts`), comme la fin d'un
  arrosage (D-022). Allé au bout, le minuteur coche sa ligne tout seul,
  même appli fermée, sur les deux appareils ; arrêté plus tôt, la ligne est
  « en partie : 3 mm sur 6 mm », avec « Reste 3 mm (30 min), ou cochez si
  cela suffit » et « Démarrer le reste ».
- **Une case cochée à la main est une ligne de données** (collection
  `coches`), dont l'identifiant est celui de la ligne du planning
  (`2026-12-02.aspersion.B1n`) : « fait », avec les mm notés à la main, ou
  « fait un autre jour » (plus bas). Ses règles sont communes à l'appli, au
  serveur et au fichier de sauvegarde. La liste des collections change :
  les appareils relisent une fois tout le serveur (D-014) ; version des
  règles 5.
- **Cocher = « arrosé tel que prévu »** (§ 4.4) : sans minuteur, la ligne
  compte son prévu (« coché à la main », « programmateur » pour
  l'aspersion de nuit) ; en partie, elle garde les mm du minuteur et se
  complète jusqu'au prévu (« arrosé 6 mm (minuteur, puis coché à la
  main) »). **Écart à la maquette**, qui garde « en partie » une fois la
  case cochée : le contrat l'emporte.
- **Décocher** une ligne cochée à la main l'efface sans question.
  Décocher une ligne remplie par un minuteur demande confirmation
  (« Décocher T1 ? Les mm notés par le minuteur seront effacés. ») puis
  efface ses arrosages finis ou arrêtés, et sa case : un arrosage noté fait
  peut désormais s'effacer (complète D-022). Pendant qu'un minuteur tourne,
  la case ne bouge pas et le dit : « Le minuteur tourne : la ligne se
  cochera seule à la fin. »
- **Le minuteur relié à sa ligne** (§ 4.2 point 1) : « Démarrer » sur une
  ligne d'aujourd'hui ou d'un jour passé de la semaine lance le minuteur
  avec sa part (ou son reste). Une ligne d'un jour passé démarrée
  aujourd'hui note le jour de sa ligne sur l'arrosage (champ `jour`,
  accepté seulement pour un jour passé de la même semaine que le départ) :
  elle compte pour son jour, pas « hors planning » aujourd'hui. Une ligne
  d'un jour à venir n'a pas de « Démarrer » ; l'aspersion de nuit non plus
  (programmateur, § 4.2 bis). Un minuteur sur une zone déjà faite
  aujourd'hui ajoute ses mm à sa ligne.
- **Aujourd'hui en tête de « Toute la semaine »** (maquette) : les zones
  d'hier qui restent à faire (lignes de jour des jours passés de la
  semaine, pas faites ; démarrées aujourd'hui, elles y restent jusqu'à la
  fin du minuteur ; l'aspersion de nuit a sa propre question le lendemain
  matin, PR 3), l'aspersion de nuit du soir (« Ce soir, au
  programmateur » : pas de minuteur ni d'alarme, chaque ligne se coche à
  la main ; la carte complète arrive avec la PR 3), l'aspersion de jour
  (les tunnels, chacun avec son « Démarrer »), le goutte-à-goutte du jour
  (§ 4.2 ter : on coche ceux qu'on branche ensemble, « Démarrer les 2
  ensemble », un minuteur et une alarme pour chacun ; « Fait à la main »
  pour un autre ; « En cours », « Faits aujourd'hui ») et les arrosages
  hors planning du jour. Puis les jours suivants et les jours passés ; sur
  l'ordinateur, les sept jours en colonnes, une tuile par ligne qui se
  coche d'une touche. Sous les listes, « 14 faites sur 22 cette semaine »
  et « 2 zones d'hier restent à faire ».
- **Hors planning** : un arrosage au minuteur sans ligne ce jour-là est
  noté sous son jour, « hors planning », pour information, sans case. Si
  la zone est prévue un autre jour de la même semaine, pas encore
  commencé, l'appli propose à la fin de cocher cette ligne-là (« T3 était
  prévue jeudi 3 décembre … Cocher la ligne de jeudi 3 décembre »), le
  jour à venir le plus proche d'abord, sinon le jour passé le plus proche ;
  la ligne dit alors « fait mardi 1er décembre, hors planning ».
- **« Irriguer maintenant » propose la dose du planning** (§ 4.2 point 1) :
  prévue aujourd'hui, la part du jour, ou le reste d'une ligne en partie
  (« Proposé : la part du jour. ») ; prévue un autre jour seulement, la
  part d'un jour de la zone ; pas au planning de la semaine, la dose
  habituelle (D-022). Un bandeau dit ce que l'arrosage fera au planning :
  la ligne du jour remplie ; prévue ce soir au programmateur, elle sort de
  la liste du soir ; déjà faite, ses mm s'ajoutent ; prévue un autre jour,
  l'appli proposera de cocher ce jour-là.
- **La zone suivante** (§ 4.2 point 3) : après un arrosage hors planning,
  l'autre moitié du bloc avec la même dose (D-022) ; sinon, la zone
  suivante du planning du jour, à l'aspersion de jour, pas encore faite,
  avec sa part (« Zone suivante du jour : T1, 6 mm prévus. ») : ce sont
  les tunnels, les blocs passant de nuit au programmateur.
- **Repoussé** : la carte « Ce soir, au programmateur » complète (ordre
  des vannes, durées, total) et « Fait cette nuit ? » (PR 3) ; la semaine
  suivante et la reprise automatique (PR 4).

## D-026 — Le soir au programmateur : les vannes dans l'ordre et le total de la nuit ; « Fait cette nuit ? » le lendemain ; « Pas fait » renvoie au soir suivant, « de jour cette fois » vaut pour ce jour seulement

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 7, troisième PR,
#19), sur l'option recommandée, dans le cadre du contrat § 4.1 (la
première ligne de l'accueil), § 4.2 bis et § 4.4, de D-008, D-022, D-024
et D-025, et de la maquette version 17 (Semaine, « Toute la semaine » ;
Météo ; Réglages, « Programmateur du soir »).

- **« Ce soir, au programmateur »** (§ 4.2 bis) : une carte d'aujourd'hui,
  en tête de « Toute la semaine », avec les lignes d'aspersion de nuit du
  soir (les blocs B et BF) qui restent à arroser : « Vanne B1 nord »,
  numérotées dans l'ordre des 31 zones (B1 nord, B1 sud, … BF3), chacune
  avec la durée à régler (mm ÷ mm/h, D-022) et ses mm (« Régler 2 h 00 ·
  12 mm »), puis le **total de la nuit**, les vannes passant l'une après
  l'autre (« Total de la nuit : 5 h 10 »). Une ligne en partie (D-025)
  donne son reste ; une ligne dont le minuteur tourne n'y est pas. Si une
  durée manque (pas de mm/h des blocs, ou pas de total de semaine pour une
  zone), le total le dit au lieu d'en inventer un. Pas de minuteur ni
  d'alarme ; rien ce soir : « Rien à programmer ce soir. » La carte
  annonce la question du lendemain : « Demain matin, l'appli vous
  demandera « Fait cette nuit ? ». »
- **Deux avertissements doux**, jaunes, qui ne bloquent rien et ne
  changent rien (« À vous de voir : l'appli ne change rien. ») : la nuit
  plus longue que le repère (« C'est plus long que votre repère de
  6 h. ») ; le nord et le sud d'un même bloc la même nuit (« B1 nord et
  B1 sud la même nuit. Il n'y a qu'une ligne dans ce bloc : il faudrait
  la déplacer entre les deux. »), sauf bloc réglé « Deux lignes dans un
  bloc » (D-008). L'ordre des zones les met déjà en deux passages, le nord
  puis le sud.
- **Le repère** est un réglage (carte « Programmateur du soir ») : « Me
  prévenir si la nuit dépasse (heures) », 6 h par défaut, plus de 0 et
  jusqu'à 24 h, décimales permises. À la différence des mm/h et des doses,
  il ne peut pas être vide : effacer le champ est refusé, avec le message
  habituel.
- **« Cette nuit : fait ? »** le lendemain matin (§ 4.2 bis) : une carte
  d'aujourd'hui, toute la journée tant qu'il reste des lignes à
  confirmer, avec la liste d'hier soir. Chaque ligne se coche (« Fait
  cette nuit : B1 nord » ; elle compte alors son prévu, « arrosé 12 mm
  (programmateur) », D-025) ou se dit « Pas fait » ; « Tout fait comme
  prévu » coche d'une touche toutes celles qui restent. Le lundi matin, la
  carte reprend le dimanche soir de la semaine d'avant. Sans réponse, la
  question ne dure qu'un jour : la ligne reste sous son jour, pas faite,
  et se coche toujours à la main.
- **« Pas fait »** est une case de la ligne (collection `coches`, état
  « pas fait », avec le jour de la réponse) : la ligne revient dans la
  liste du soir de ce jour-là, avant celle du jour de la même zone, avec
  « reportée d'hier », et la question revient pour elle le lendemain matin
  (« BF1, reportée »). Elle compte toujours pour son jour, celui qui la
  porte dans le planning (§ 4.2 bis), comme une ligne d'hier démarrée
  aujourd'hui (D-025) : le compte « faites sur » de la semaine n'en est
  pas changé. Une ligne du dimanche dite « pas faite » le lundi revient le
  lundi soir, dans la nouvelle semaine.
- **« Faire de jour cette fois »** (§ 4.2 bis), sur chaque vanne du soir :
  une case « de jour », avec le jour ; la ligne quitte la liste du soir et
  passe dans « Aspersion de jour », avec son « Démarrer », son minuteur et
  son alarme (D-022), pour ce jour seulement. Le nord et le sud passés de
  jour ne tournent pas ensemble (D-008) ; à la fin du nord, la zone
  suivante du jour dit « Déplacez le matériel, puis B2 sud » (contrat
  § 3). Tant qu'elle n'est pas commencée, « Remettre de nuit » (maquette)
  la ramène dans la liste du soir. Pas faite le jour même, elle passe le
  lendemain dans les zones d'hier à faire ; là, « Remettre de nuit » la
  renvoie au soir de ce jour-là, comme « Pas fait ».
- **La ligne du jour, en tête de la page Météo** (§ 4.1, maquette) :
  « Aujourd'hui : 3 zones à arroser », « dont 2 ce soir au programmateur.
  Voir la Semaine », ou « Rien à arroser aujourd'hui », avec « Nuit
  dernière à confirmer » quand la carte du matin attend ; elle mène à la
  Semaine. Comme la maquette, elle compte les lignes du jour : une zone
  reportée d'hier et prévue aussi ce soir compte deux fois.
- **Les règles des cases s'élargissent** : « pas fait » (le jour de la
  réponse, après celui de la ligne) et « de jour » (le jour de la ligne ou
  plus tard) ne sont acceptés que pour une ligne d'aspersion de nuit ;
  comme le repère, ces règles sont communes à l'appli, au serveur et au
  fichier de sauvegarde. Ni l'une ni l'autre ne compte de mm : l'arrosé
  reste calculé (D-025). Version des règles 6 : les appareils relisent une
  fois tout le serveur (D-014).
- **Écart à la maquette** : son interrupteur « Rappel « Pensez au
  programmateur ce soir » », dans la carte « Programmateur du soir », n'est
  pas montré : le rappel arrive avec les notifications de l'étape 8
  (D-022), et un interrupteur qui ne ferait rien tromperait.
- **Repoussé** : la semaine suivante et la reprise automatique (PR 4) ; le
  rappel du soir (étape 8).

## D-027 — Semaine suivante et reprise automatique : l'aperçu calculé, jamais gardé, enregistré au premier geste ou quand la semaine commence ; une marque par semaine décidée ; la ligne de chaque bloc suivie d'une semaine à l'autre

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 7, quatrième PR,
#20), sur l'option recommandée, dans le cadre du contrat § 4.5 et
§ 4.5 bis, de D-008, D-010, D-014 et D-024 à D-026, et de la maquette
version 17 (Semaine : « Aperçu : reprise … », « Semaine suivante »,
« Recopier sur la semaine suivante », « Semaine vide », « Ligne au nord » ;
Réglages, « Nouvelle semaine »).

- **Une marque par semaine décidée** (collection `semaines`, une ligne
  par lundi) : `{ reprise: lundi }` pour une reprise automatique
  enregistrée (le lundi de la semaine reprise), `{ reprise: null }` pour
  une semaine faite à la main (changée, recopiée, reprise d'un bouton ou
  vidée). Une semaine marquée, ou qui a déjà une zone cochée, n'est
  jamais reprise : c'est le « jamais d'écrasement » du § 4.5 bis. Changer
  le planning d'une semaine sans marque lui donne la sienne : vidée
  ensuite, elle reste vide. Les règles de la marque sont communes à
  l'appli, au serveur et au fichier de sauvegarde ; version des règles 7
  (D-014).
- **L'aperçu** (§ 4.5 bis) : réglage allumé (par défaut), une semaine en
  cours ou à venir, sans marque ni zone, montre la reprise de la dernière
  semaine remplie (30 semaines en arrière au plus, comme la maquette),
  calculée à chaque affichage et jamais gardée : elle se précise au fil
  des cases cochées. Les semaines à venir s'enchaînent : chacune reprend
  l'aperçu de la précédente. Un bandeau le dit (« Aperçu : reprise de la
  semaine du 30 novembre, pas encore enregistrée. »), avec « Vider cette
  semaine » (après confirmation, « La semaine est vide. » : la semaine
  reçoit sa marque et reste vide). Une semaine passée n'est jamais
  reprise.
- **L'aperçu devient réel** (son planning et sa marque sont écrits) au
  premier geste sur la semaine : changer son planning, cocher une case,
  « Pas fait », « Faire de jour cette fois », ou démarrer un minuteur pour
  l'une de ses lignes (« Irriguer maintenant » compris) ; et quand la
  semaine commence, le lundi à 0 h, l'appli ouverte ou à sa prochaine
  ouverture, **une fois l'échange avec le serveur abouti** (ou sans
  serveur en service), pour ne jamais écraser ce que l'autre appareil a
  déjà enregistré : d'ici là, le bandeau dit « dès que l'appareil aura
  joint le serveur ». Si les deux appareils l'enregistrent en même temps,
  ils écrivent les mêmes lignes : rien n'est remplacé, rien n'est
  annoncé. Une semaine enregistrée porte « Reprise de la semaine passée,
  enregistrée » (« de la semaine du 23 novembre » après une semaine
  sautée).
- **« Tout remettre pour la semaine suivante »** (§ 4.5) : la carte
  « Semaine suivante », sous les listes d'une semaine qui a des jours ;
  réglage allumé, elle dit que la semaine suivante reprend déjà celle-ci
  toute seule et que le bouton sert à la recopier tout de suite. La
  feuille « Recopier sur la semaine suivante » donne le nombre de lignes
  et les dates (« 22 lignes pour la semaine du 7 au 13 décembre »), ce
  que devient chaque bloc arrosé des deux côtés, et la case « Garder
  exactement les mêmes jours ». Semaine suivante vide ou en aperçu :
  « Recopier » ; déjà remplie : « Remplacer » ou « Ajouter ». L'appli
  passe à la semaine recopiée, avec « Semaine recopiée : 22 lignes. » et
  « Annuler », qui rend à la semaine suivante son planning et sa marque
  d'avant et revient à la semaine de départ.
- **L'échange nord/sud** (§ 4.5) : pour un bloc B arrosé des deux côtés
  à l'aspersion, la semaine recopiée commence par la moitié où la ligne a
  fini la semaine : la dernière moitié arrosée d'après les cases
  (minuteur, case cochée, « fait un autre jour », programmateur) pour les
  jours passés, d'après le plan pour aujourd'hui et les jours à venir ;
  le même jour, le sud passe après le nord (l'ordre du programmateur). Si
  la semaine commençait de l'autre côté, le nord et le sud échangent
  leurs jours, chacun garde son total et ses parts reviennent à égalité.
  Le nord et le sud aux mêmes jours, ou un bloc arrosé d'un seul côté :
  jours gardés. Le goutte-à-goutte n'est jamais échangé. La feuille le
  dit bloc par bloc (« B1 : la ligne finit au sud : la semaine suivante
  commence au sud, nord et sud échangent leurs jours (chacun garde ses
  mm) »). La reprise automatique et « Reprendre la dernière semaine
  remplie » font le même échange.
- **« Ajouter »** : une zone déjà prévue un jour n'est pas doublée ce
  jour-là ; les jours ajoutés prennent leur part de la semaine recopiée,
  les jours déjà prévus gardent la leur, et le total devient leur somme
  (parts écrites à la main). Si une part n'est pas connue, ou si la somme
  dépasserait le plus fort total permis (500 mm), les jours s'ajoutent et
  le total ne change pas.
- **« Reprendre la dernière semaine remplie »** (§ 4.5), sur la carte
  « Semaine vide » : la dernière semaine qui a des jours (30 semaines au
  plus), puis « Semaine du 23 novembre reprise : 22 lignes. » et
  « Annuler » ; s'il n'y en a aucune : « Aucune semaine remplie avant
  celle-ci. »
- **« Ligne au nord »** (§ 4.5) : dans la liste Aspersion de la semaine
  en cours, sur chaque moitié d'un bloc B, où est la ligne aujourd'hui :
  la dernière moitié arrosée jusqu'à aujourd'hui, cette semaine ou les
  précédentes, sinon la première moitié prévue cette semaine.
- **« Votre ligne est au nord : commencez par B2 nord ? »** (§ 4.5) : au
  « Démarrer » ou au « Démarrer le reste » d'une moitié de bloc passée de
  jour, quand la ligne est de l'autre côté et que l'autre moitié est
  prévue de jour aujourd'hui, pas encore faite : « Commencer par B2
  nord », « Démarrer B2 sud quand même » ou « Fermer ». Rien n'est
  bloqué ; pas d'avertissement pour un bloc réglé « Deux lignes dans un
  bloc » (D-008). Comme dans la maquette, « Irriguer maintenant » ne le
  demande pas.
- **Le réglage « Reprendre la semaine passée automatiquement »** (carte
  « Nouvelle semaine » des réglages, allumé par défaut, D-010) : éteint,
  les semaines nouvelles arrivent vides ; le bouton reste.
- **Deux appareils** : un changement de marque venu de l'autre appareil
  s'annonce comme les autres (« Semaine du 7 décembre : reprise
  automatique enregistrée », « … : changée à la main »).
- **Écarts à la maquette** : « Ajouter » additionne les parts (la maquette
  ajoutait les jours en gardant le total, ce qui changeait la part des
  jours déjà prévus, que le contrat dit de ne pas toucher) ; « Ligne
  au … » n'est montré, et l'avertissement de côté ne vient, que quand
  l'appli sait où est la ligne (la maquette disait « nord » par défaut et
  ne regardait que la semaine affichée) ; l'enregistrement de la semaine
  en cours attend l'échange avec le serveur (la maquette n'en a pas) ;
  une reprise plus ancienne que la semaine précédente est nommée par sa
  date.

## D-028 — Exports en tableur : un fichier par sorte de données, prêt pour le tableur français ; les chiffres pris là où l'écran les prend ; le rappel d'export une fois par mois

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 9, première PR,
#21), sur l'option recommandée, dans le cadre du contrat § 4.6, § 4.8 et
§ 4.9, de D-016, D-018, D-021, D-022, D-025 et D-026, et de la maquette
version 17 (« Exporter : Arrosages faits » ; réglages, « Fichiers et
tableurs »).

- **Découpage de l'étape 9** : trois PR, fusionnées l'une après l'autre :
  les exports en tableur (celle-ci) ; le bilan de saison et son export ;
  le rappel d'export. Commencée le 3 décembre sans attendre l'étape 8,
  dont le Worker attend le « vas-y » exprès du porteur.
- **Le rappel d'export : une fois par mois.** D-016 le laissait à
  trancher (« une fois par mois » au contrat, « chaque semaine » sur la
  maquette). Retenu sur la recommandation du coordinateur, comme le
  contrat ; **le porteur peut le changer quand il veut**, d'un mot. Il
  arrive avec la troisième PR de l'étape.
- **Le fichier** : un `.csv` par sorte de données (§ 4.9 : « un fichier
  par type »), qui s'ouvre tel quel dans un tableur français : point-virgule
  entre les colonnes, virgule pour les décimales, pas d'espace dans les
  milliers, dates « 06/07/2026 », heures « 14:05 », accents gardés
  (UTF-8, avec la marque qui l'annonce au tableur), fins de ligne de
  Windows. La première ligne donne les titres des colonnes. Un chiffre
  inconnu s'écrit « — », comme à l'écran ; une durée aussi, « 1 h 40 »
  (maquette). Une case qui contient un point-virgule, un guillemet ou un
  retour à la ligne est mise entre guillemets ; une note qui commence
  comme une formule (« = », « + », « - », « @ ») est précédée d'une
  apostrophe : le tableur ne l'exécute jamais. Son nom dit la sorte et la
  période : `arrosages-2026-04-01-au-2026-12-01.csv`,
  `releves-compteurs-…`, `precipitations-…`. Il est préparé dans le
  navigateur et rangé avec les téléchargements : rien ne passe par le
  serveur (comme le fichier de sauvegarde, D-016).
- **La feuille « Exporter : … »** (maquette) : la période, « Du » et
  « Au », au départ la saison en cours, du 1er avril à aujourd'hui (de
  janvier à mars, depuis le 1er avril de l'année d'avant) ; deux dates
  inversées sont remises dans l'ordre, et la période reste entre le
  1er janvier 2000 et aujourd'hui, comme pour le graphique de consommation
  (D-019) ; tant qu'une date manque, « Indiquez les deux dates de la
  période. » et le bouton reste éteint. Puis le début du fichier (la ligne
  des titres et les trois suivantes), ce qu'il compte (« Le fichier « … »
  compte 3 arrosages. », ou seulement la ligne des titres), une phrase pour
  bien le lire, « Télécharger le fichier » et « Annuler ». Le
  téléchargement ferme la feuille et le dit sous le bouton.
- **Où** : dans les réglages, carte « Fichiers et tableurs », « Exporter
  les arrosages faits » et « Exporter les relevés de compteurs »
  (maquette) ; dans l'onglet Compteurs, sous le compteur, « Exporter les
  relevés en tableur » (§ 4.6 ; les deux compteurs dans un même fichier) ;
  dans l'historique des précipitations de la page Météo, « Exporter en
  tableur », à côté de « Voir en tableau » (§ 4.8).
- **Arrosages faits** (§ 4.9 : zone, façon, date, heure, mm, durée,
  minuteur ou « fait à la main ») : « Zone ; Façon ; Date ; Heure ; mm ;
  Durée ; Comment », une ligne par arrosage fait pendant la période, du
  plus ancien au plus récent.
  - Un minuteur allé au bout (« minuteur ») ou arrêté plus tôt
    (« minuteur arrêté plus tôt ») : au jour et à l'heure de son départ,
    avec ses mm (ceux du temps écoulé s'il a été arrêté, D-022) et sa
    vraie durée. Une ligne d'hier démarrée aujourd'hui est datée
    d'aujourd'hui, le jour où l'eau a coulé. Un minuteur qui tourne n'est
    pas encore fait : il n'y est pas.
  - Une ligne du planning cochée à la main : au jour de la ligne, sans
    heure (« — »), avec les mm notés sur sa case (D-025) et une durée
    calculée avec le mm/h des réglages (« — » sans lui) ; « programmateur
    (coché à la main) » pour une ligne de nuit (l'aspersion des blocs B et
    BF, D-026), « fait à la main » sinon ; « complément coché à la main »
    pour le reste coché d'une ligne qu'un minuteur a commencée, en plus de
    la ligne du minuteur.
  - Rien pour une ligne « faite un autre jour » (l'arrosage hors planning
    qui l'a faite est déjà compté, à son jour), « Pas fait », « Faire de
    jour cette fois », ni pour la case d'une ligne qui n'est plus au
    planning : le tableur compte ce que la Semaine montre.
- **Relevés de compteurs** (§ 4.9 : compteur, date, index, volume depuis
  le précédent) : « Compteur ; Date ; Index (m³) ; Volume depuis le
  précédent (m³) ; Compteur remplacé ; Dernier index de l'ancien compteur
  (m³) ; Note », les relevés des deux compteurs faits pendant la période,
  par date et heure, index et volumes au litre (trois décimales). Le
  volume est celui de l'écran (D-018), compté depuis le relevé précédent
  du même compteur, même s'il est avant la période : le tableur reprend
  les chiffres de l'historique et du graphique (§ 4.6). Sans compteur
  remplacé, la case de l'ancien index reste vide.
- **Précipitations** (§ 4.8) : « Date ; Prévue (mm) ; Estimée (mm) ;
  Mesurée (mm) ; Note », un jour par ligne sur toute la période, comme le
  tableau de l'historique : les trois chiffres jamais mélangés (D-021),
  « — » pour un chiffre inconnu, et la note d'une pluie notée. L'estimée
  vient de la dernière lecture de la météo, qui couvre les 90 derniers
  jours : avant, « — ».
- **Écarts à la maquette** : une ligne cochée n'a pas d'heure (« — ») :
  l'appli ne sait pas quand l'eau a coulé (la maquette écrivait 00:00 au
  programmateur et 16:30 pour une ligne faite à la main) ; une ligne de
  nuit passée de jour puis cochée à la main reste notée au
  programmateur, la case ne gardant que « fait ». Trois colonnes de plus
  pour les relevés (compteur remplacé, dernier index de l'ancien, note),
  sans lesquelles un index qui repart de zéro ne s'explique pas, et la
  note pour les précipitations.
- **Rien de dupliqué** : les relevés gardés se lisent dans
  `src/donnees/releves.ts` (avant, dans l'onglet Compteurs), les pluies
  notées et prévues dans `src/donnees/pluies.ts` (avant, dans la page
  Météo), le téléchargement d'un fichier passe par
  `src/ecrans/telechargement.ts` (avant, dans la carte « Fichiers et
  tableurs »), et les jours de l'historique des précipitations se
  calculent sur une période (`joursDeLaPeriode`) : les écrans et les
  tableurs partagent les mêmes règles, et les écrans ne changent pas.

## D-029 — Bilan de saison : les mm et les m³ estimés par zone et par façon, les m³ lus aux compteurs à côté, jamais rapprochés ; trois périodes ; son tableur, comme la page

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 9, deuxième PR,
#22), sur l'option recommandée, dans le cadre du contrat § 4.9
(« Récapitulatif de fin de saison »), de D-019 et D-028, et de la maquette
version 17 (« Bilan de saison »).

- **Où** : la page « Bilan de saison », en pleine page avec « Retour »,
  comme les réglages, ouverte depuis la Semaine par le bouton « Bilan de
  la saison : mm et m³ par zone », sous les listes de la semaine
  (maquette). Son adresse est `/bilan`.
- **La période** : trois boutons (maquette). « Saison 2026 (depuis le
  1er avril) », la saison en cours (D-028 : de janvier à mars, celle de
  l'année d'avant), au départ ; « Année 2025 », l'année d'avant, du
  1er janvier au 31 décembre ; « 12 derniers mois », du lendemain du même
  jour l'an passé à aujourd'hui (un 29 février compte comme le 28). Sous
  les boutons : « Du 1er avril 2026 au 1er décembre 2026. ».
- **Arrosages** : une tuile, les m³ estimés au m³ près (maquette) : la
  somme des m³ des lignes dont la surface est connue, et combien elles
  sont (« estimés (mm × surface), 3 lignes sur 4 ») ; « — » quand aucune
  ne l'est (zéro serait faux), « 0 m³ » quand rien n'a été arrosé.
- **Compteurs** : une tuile par compteur, l'eau potable puis le forage :
  les m³ lus sur la période, au m³ près, comptés comme le graphique de
  l'onglet Compteurs (D-019) : le volume entre deux relevés est réparti
  sur le temps écoulé entre eux, rien n'est compté avant le premier
  relevé ni après le dernier, un relevé au volume inconnu rend la période
  inconnue. Sous le chiffre, les relevés qui bornent le total quand ils
  tombent dans la période (« Eau potable, lus (jusqu'au 28 novembre) »),
  ou pourquoi « — », avec les mots du graphique : « il faut au moins deux
  relevés », « pas de relevé sur cette période », « volume inconnu : un
  relevé sans volume connu, voir l'historique ». Les deux suivis restent
  séparés : rien ne rapproche les m³ estimés des m³ lus (§ 4.9).
- **Par zone** : une ligne par zone et par façon d'arroser arrosées
  pendant la période, l'aspersion d'abord, puis le goutte-à-goutte,
  chacune dans l'ordre des zones (maquette) : le nom, la façon, la
  surface (« surface non renseignée » sinon) ; les mm, au dixième ; les
  m³ estimés, au dixième, « — » sans surface. Les mm sont ceux des
  arrosages faits, comptés comme le tableur des arrosages (D-028) :
  minuteurs allés au bout ou arrêtés plus tôt, lignes cochées à la main,
  au programmateur ou en complément ; un minuteur qui tourne n'est pas
  encore compté. Un arrosage fait dont les mm ne sont pas connus (une
  ligne cochée avant que le total de sa semaine soit noté) ne compte pas
  dans les mm, et la ligne le dit : « Sans compter 1 arrosage aux mm
  inconnus ».
- **Le volume estimé** : mm × surface de la zone (un mm sur un m², c'est
  un litre), avec la surface des réglages : au départ celle du plan 2026,
  modifiable.
- **Le tableur du bilan** : « Exporter le bilan en tableur » ouvre la
  feuille d'export (D-028) sur la période de la page, modifiable. Le
  fichier, `bilan-saison-2026-04-01-au-2026-12-01.csv`, a d'abord le
  tableau des zones (« Zone ; Façon ; mm ; Surface (m²) ; m³ estimés ;
  Note »), puis, après une ligne vide, celui des compteurs (« Compteur ;
  m³ lus ; Note ») : deux tableaux séparés, jamais rapprochés. Les m³ y
  sont au dixième, comme sur les lignes de la page ; la note dit les mm
  inconnus d'une zone, les relevés qui bornent le total d'un compteur ou
  pourquoi il est inconnu.
- **Écarts à la maquette** : le tableur a une colonne « Note » et le
  tableau des compteurs (la maquette ne montrait que les zones) : sans
  eux, le fichier ne serait pas tout le bilan. Les tuiles des compteurs
  disent les relevés qui bornent leur total, ou pourquoi « — » (la
  maquette n'avait qu'une phrase sous les tuiles, « Pas de relevé avant
  juin 2025. »). Les mm sont au dixième (des mm entiers sur la maquette,
  d'après son exemple inventé). « Sans compter … aux mm inconnus » n'y
  figurait pas.
- **Rien de dupliqué** : les arrosages faits d'une période se lisent dans
  `src/donnees/arrosages-faits.ts` (avant, dans `src/donnees/exports.ts`),
  pour le tableur des arrosages et pour le bilan ; les m³ lus sur une
  période et les relevés qui la bornent se comptent dans
  `consommationDeLaPeriode` (`src/metier/consommation.ts`), que les totaux
  par année de l'onglet Compteurs prennent désormais aussi (même règle,
  mêmes mots, totaux inchangés) ; la surface d'une zone se lit par
  `surfaceDe` (`src/metier/reglages.ts`), comme le mm/h ; le litre par m³
  vient de `src/metier/compteurs.ts`. Les règles du bilan sont dans
  `src/metier/bilan.ts`.

## D-030 — Rappel d'export : un mois après le dernier fichier de toutes les données, un bandeau sur la page Météo ; « Plus tard » le repousse d'une semaine ; le dernier export, une donnée commune aux deux appareils, que le fichier contient

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 9, troisième PR,
#23), sur l'option recommandée, dans le cadre du contrat § 4.9
(« Exporter mes données » / « Importer », avec un rappel une fois par
mois), de D-016 et D-028, et de la maquette version 17 (réglages,
« Fichiers et tableurs »).

- **Ce qui est rappelé** : le fichier de toutes les données (« Exporter
  toutes mes données (fichier) », D-016), le seul qui se réimporte et
  protège d'une erreur. Les tableurs (D-028, D-029) ne comptent pas : ils
  ne remettent rien en place.
- **Quand** : un mois après le jour du dernier fichier, le même jour du
  mois suivant (du 3 novembre au 3 décembre ; du 31 janvier au
  28 février, quand ce jour manque au mois suivant). Tant qu'aucun
  fichier n'a été exporté, un mois après la plus ancienne donnée notée ;
  sans donnée notée, jamais : rien à protéger. Les données que l'appli
  note seule (la pluie prévue, D-021, et le rappel lui-même) ne comptent
  pas.
- **Où et comment** : un bandeau d'information sur la page Météo,
  l'accueil, sous la ligne du jour : « Pensez à exporter vos données »,
  le dernier fichier (« Dernier fichier : le vendredi 30 octobre à
  18 h 12. », avec l'année pour un fichier d'une année passée, ou
  « Aucun fichier de vos données n'a encore été exporté. ») et « Le
  fichier protège d'une erreur : gardez-le en lieu sûr. » (D-016). Deux
  boutons : « Exporter le fichier » fait l'export tout de suite (le même
  fichier que dans les réglages) et éteint le rappel pour un mois ;
  « Plus tard » le repousse d'une semaine (« Le rappel reviendra le
  mardi 8 décembre. »). Pas de notification : le contrat n'en prévoit que
  pour l'arrosage, les alertes météo et le rappel du soir (§ 4.7).
- **Les deux appareils** : le dernier export et le report sont des
  données de la ferme (collection `rappel-export`), qui passent au
  serveur comme toute saisie : un fichier exporté sur l'ordinateur éteint
  le rappel du téléphone, et « Plus tard » vaut pour les deux. Comme la
  pluie prévue, elles ne comptent pas dans « saisies en attente », et
  leur remplacement par l'autre appareil n'est pas annoncé. Le dernier
  fichier est dit sans l'appareil qui l'a fait : la phrase reste juste
  après un import.
- **Le fichier contient son propre export** : l'heure de l'export est
  notée juste avant que le fichier soit écrit. Un fichier réimporté dit
  donc de quand il date, et le rappel repart de lui. La confirmation de
  l'import compte cette donnée avec les autres (« 2 données » pour un
  seul réglage noté).
- **Dans les réglages** : la carte « Fichiers et tableurs » dit le
  dernier fichier et « Rappel une fois par mois, sur la page Météo. ».
- **Écarts à la maquette** : elle dit « Rappel chaque semaine pour le
  fichier » ; une fois par mois est retenu (D-028), et le porteur peut le
  changer d'un mot. Elle ne montrait pas le rappel lui-même : le bandeau
  prend la forme des autres bandeaux d'information de l'appli. La phrase
  « La copie automatique protège déjà d'un téléphone perdu » attend
  toujours la copie automatique (D-016).
- **Les règles** sont dans `src/metier/rappel-export.ts` (le jour du
  rappel, le report, les textes, et la validation des lignes, partagée
  par l'appli, le serveur et le fichier) et `src/donnees/rappel-export.ts`
  (le rappel d'après les données de l'appareil). « Un mois plus tard »
  (`unMoisPlusTard`) et l'année d'un jour (`anneeDe`, avant dans
  `src/metier/bilan.ts`, désormais partagée) sont dans
  `src/metier/calendrier.ts`.

## D-031 — Alertes météo dans l'appli, sans le Worker : le gel des cultures cochées, le rappel de purge, les rafales au seuil confirmé ; rouge à 3 jours, jaune jusqu'à 7 ; « Purgé » commun aux deux appareils ; les notifications attendent le Worker

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 8, première PR,
#24), sur le « vas-y » du porteur du 3 décembre à 14 h 41 (« Oui, vas-y,
code. ») pour coder les alertes **sans le Worker**, dans le cadre du
contrat § 4.7 et de la maquette version 17 (page Météo ; réglages,
« Alertes météo »).

- **Découpage** : deux PR. La première (#24) : la rubrique « Alertes
  météo » des réglages, le calcul sur la prévision que l'appareil lit déjà
  (D-020), les bandeaux de la page Météo, « Purgé » et « Circuit remis en
  eau ». La seconde : le petit Worker Cloudflare qui relit la prévision
  plusieurs fois par jour et envoie les notifications, même appli fermée
  (les alertes, une fois par jour visé, renvoyées si la prévision se
  dégrade, et le rappel du soir « Pensez au programmateur », D-022), avec
  les heures de silence. **Sa création attend le « vas-y » exprès du
  porteur** : rien n'est créé sur Cloudflare par la première.
- **Les seuils de gel** sont ceux du jeu commun du module
  (`drizzle/0026_crop_alerts.sql`, relu le 3 décembre 2026), recopiés
  sans rien changer : dégâts dès, marge (+3 °C si les dégâts commencent à
  −2 °C ou plus haut, +2 °C sinon), seuil d'alerte = dégâts + marge +
  microclimat ; l'alerte part quand la minimale prévue lui est inférieure
  ou égale. Les 48 lignes de la fiche `seuils-gel-cultures.md` du projet
  de travail y sont identiques (un test reprend la fiche ligne à ligne).
  **Trois cultures du module manquaient à la fiche** : patate douce
  (dégâts dès 0 °C, alerte si ≤ +3 °C), artichaut (−2 °C, ≤ +1 °C) et
  arroche (−8 °C, ≤ −6 °C) ; elles sont reprises telles quelles, décochées
  comme les autres : le porteur peut demander de les retirer. « Courge »
  et « Courgette », deux lignes au même seuil dans le module, n'en font
  qu'une, comme sur la fiche. Les six cultures du module sans seuil
  (fraisier, asperge, topinambour, claytonia, cresson de terre, oseille à
  feuilles étroites) ne se cochent pas, et l'écran le dit : rien n'est
  inventé. 51 cultures, dans l'ordre alphabétique ; les seuils s'affichent
  et ne se modifient pas (§ 4.7).
- **L'horizon** : aujourd'hui et les 3 jours suivants, une alerte, dans
  le bandeau rouge « Alerte météo » en haut de la page Météo ; du 4e au
  7e jour, le bandeau jaune « À surveiller (dans 4 à 7 jours, sans
  notification) » (la maquette compte de même) ; les alertes d'aujourd'hui
  se répètent dans la carte du jour, « Alerte aujourd'hui » (maquette).
  Jour par jour, et dans un jour : le gel, les rafales, puis la purge.
  Une minimale ou une rafale inconnue ne déclenche rien ; un jour passé
  qui n'était pas fini à l'heure de la lecture ne compte pas (D-020).
- **Gel des cultures** : interrupteur allumé au départ, aucune culture
  cochée (rien ne prévient tant que rien n'est coché, § 4.7) ; curseur
  de microclimat de −5 à +5 °C par pas de 0,5 °C, 0 au départ, gardé au
  lâcher. Le message nomme les cultures touchées, le jour et la
  minimale : « Gel jeudi 3 : −1 °C. Aubergine et tomate à protéger. » ;
  minimale au-dessus de 0 : « Risque de gel demain : minimale +2 °C. … ».
  Sans culture cochée, quand un jour de l'horizon est assez froid pour la
  culture de la liste au seuil le plus haut (le basilic : +5 °C au
  microclimat 0), la page le dit : « Gel des cultures : aucune culture
  cochée, donc aucune alerte. », avec « Cocher mes cultures en place »
  (la maquette prend 5 °C fixes ; ici, le seuil suit le microclimat).
- **Rappel de purge** : allumé au départ, dès que la minimale prévue est
  ≤ 5 °C (seuil réglable de −10 à 10 °C), sans rapport avec les
  cultures ; un seul rappel, pour le premier jour froid de l'horizon :
  « Minimale annoncée : +4 °C jeudi 3. Pensez à purger le circuit
  d'eau. ». « Purgé » note le jour du toucher et le jour visé, dans une
  seule ligne (collection `purge`, ligne `circuit`) commune au téléphone
  et à l'ordinateur, comptée comme une saisie. Le rappel reste éteint pour
  tout l'épisode de froid : jusqu'au jour visé, puis tant qu'il n'y a pas
  eu 3 jours d'affilée sans minimale ≤ au seuil (§ 4.7), comptés sur les
  jours connus de la lecture (un jour inconnu ne compte ni pour ni
  contre). L'épisode part du jour visé, pour qu'un « Purgé » touché
  d'avance, pour un froid à 5 jours, tienne jusqu'à lui. « Circuit remis
  en eau : rallumer le rappel », dans les réglages, efface la ligne : le
  rappel revient. Tant que la ligne existe, les réglages disent « Circuit
  purgé le mardi 1er décembre. ».
- **Rafales** : éteintes tant que le porteur n'a pas confirmé un seuil
  (« Confirmer ce seuil », le champ montrant 60 km/h, « un exemple, pas
  une recommandation », § 4.7) ; alerte quand la rafale maximale prévue
  est ≥ au seuil (plus grand que 0, jusqu'à 200 km/h) ; « Éteindre » remet
  le réglage à vide.
- **Chaque ligne d'alerte ouvre son réglage** (« Régler », § 4.7) : les
  réglages à la rubrique de l'alerte (`/reglages#alertes-gel`,
  `#alertes-purge`, `#alertes-rafales`), venue sous la barre du haut, avec
  le focus ; pour le gel, la liste « Mes cultures en place » s'ouvre. La
  ligne de la purge a son bouton « Purgé ».
- **Écarts à la maquette** : pas de pastille « notification envoyée » ni
  d'heures de silence avant le Worker ; la rubrique dit « Pas encore de
  notification : le bandeau se voit à l'ouverture de l'appli. ». Les
  réglages disent la date de la purge. Les températures et les km/h des
  alertes ne se séparent pas de leur unité en bout de ligne.
- **Version des règles 8** : les réglages des alertes, dont des degrés
  sous 0 (un réglage chiffré peut désormais avoir un minimum et un pas),
  et la collection `purge`. Une saisie écrite avec le vrai signe moins
  (« −2 ») se lit.
- **Les règles** sont dans `src/metier/alertes.ts` (seuils, horizon,
  épisode de purge, textes, validation de la ligne de la purge, partagée
  par l'appli, le serveur et le fichier), `src/metier/reglages.ts` (les
  réglages et `reglagesDesAlertes`) et `src/donnees/alertes.ts` (les
  alertes d'après la lecture gardée et les réglages de l'appareil ;
  « Purgé », « Circuit remis en eau »). Les écrans : `src/ecrans/alertes.tsx`
  (bandeaux) et `src/ecrans/reglages-alertes.tsx` (rubrique). Le champ de
  chiffre des réglages (`useChampNombre`) passe, sans changement, dans
  `src/ecrans/champ-nombre.tsx`, pour servir aussi aux alertes.

## D-032 — La base du serveur est créée au premier déploiement : la liaison `FERME` passe dans la configuration en ligne

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 8, PR #25), sur
le « vas-y » du porteur du 3 décembre à 20 h 16 (« Alors déjà, vas-y. »),
donné pour la base de données et le Worker des alertes, dans le cadre de
D-005, D-011 et D-014.

- **Ce qui change** : la liaison `FERME` (classe `Ferme`, `serveur/ferme.ts`)
  et sa migration `v1` (`new_sqlite_classes`) passent au niveau principal de
  `wrangler.jsonc`, comme D-014 le prévoyait. Cloudflare crée la base (un
  Durable Object à base SQLite, gratuit) au premier déploiement, sans autre
  geste. D'ici là, rien n'est créé : le déploiement attend toujours le jeton
  du porteur (D-011). L'essai à blanc (`pnpm deploy:check`) montre la
  liaison : « env.FERME (Ferme) Durable Object ».
- **Écart à D-014**, qui voulait la base après la connexion par code posée :
  d'après la documentation de Cloudflare (relue le 3 décembre 2026), la
  protection Cloudflare Access d'un Worker se pose depuis l'onglet
  « Access » du Worker, donc sur un Worker déjà déployé. En attendant, la
  garde du serveur suffit : sans Access, `ctx.access` manque (« `ctx.access`
  is `undefined` if Access did not authenticate the request ») et le
  serveur refuse toute demande (« acces-absent ») ; la base existe, mais
  personne ne la lit ni ne l'écrit. Le porteur pose la protection juste
  après le premier déploiement.
- **La base n'a pas de droit à part** : « Durable Objects do not have
  separate roles or permissions » ; l'accès au Worker suffit.
- **Droits du jeton, à vérifier au premier déploiement** : la documentation
  de Cloudflare dit aujourd'hui que « Creating new Workers requires
  product-level `Admin` access », et range l'ancien droit « Workers Scripts
  Edit » (celui de D-011) au rôle « Editor », qui « Cannot create or delete
  Workers ». Non vérifié sur le compte : si le premier déploiement est
  refusé faute de droit, l'annotation du job le dira (D-011), et le porteur
  choisira de donner au jeton le rôle Admin du produit Workers.
- **Le reste ne bouge pas** : l'environnement d'essai garde sa propre base
  locale ; la garde « base absente » reste au serveur, pour une
  configuration qui ne déclarerait pas la base.

## D-033 — L'identifiant du compte Cloudflare passe en secret GitHub ; premier déploiement réussi

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 8, PR #26), en
vérifiant le premier déploiement, dans le cadre de D-011 et de la règle
d'`AGENTS.md` : « aucun identifiant de compte Cloudflare ».

- **Premier déploiement** : le 3 décembre 2026 à 20 h 42 (heure de Paris),
  à la fusion de #25, le porteur ayant posé son jeton et les variables de
  dépôt. Le job « Déploiement Cloudflare » est vert ; Wrangler annonce
  l'adresse workers.dev de l'appli et la liaison de la base, « env.FERME
  (Ferme) Durable Object » : Cloudflare a créé la base (D-032). Le jeton du
  porteur a suffi à créer le Worker : le doute de D-032 sur ses droits est
  levé. La connexion par code (Cloudflare Access) reste à poser par le
  porteur ; d'ici là, le serveur refuse toute demande. Non vérifié par
  l'assistant : le site lui-même, dont l'adresse est injoignable depuis sa
  machine.
- **Ce qui a fui** : GitHub écrit l'environnement de chaque pas en tête de
  son journal, public sur ce dépôt, et n'y masque que les secrets. Comme
  `CLOUDFLARE_ACCOUNT_ID` venait d'une variable de dépôt (D-011),
  l'identifiant du compte figure en clair dans le journal de ce premier
  déploiement. Le filtre de `scripts/deployer.sh` ne s'applique qu'à la
  sortie de Wrangler, écrite après.
- **Ce qui change** : le job lit l'identifiant dans un secret
  `CLOUDFLARE_ACCOUNT_ID`, que le porteur crée avec la même valeur ; GitHub
  le masque alors partout, même s'il arrivait par un autre chemin. La
  variable du même nom ne sert plus que tant que le secret n'est pas posé,
  pour que le déploiement ne casse pas en attendant ; le porteur la
  supprime ensuite.
- **Le journal déjà écrit** : l'effacer est définitif ; l'assistant le
  propose au porteur et ne le fait qu'avec son accord.

## D-034 — Le contrat de l'appli est rangé dans `docs/` ; écarts constatés avec les décisions D-012 à D-033

Prise le 3 décembre 2026 par l'assistant (fil « Ranger le contrat de l'appli
dans le dépôt », PR de registres), sur la consigne du coordinateur : le
dépôt doit être sa propre source de vérité (D-003, contrat § 7). Travail
sans code.

- **Ce qui est fait** : `docs/contrat-appli-simplifiee.md` est la version 3
  du 1er décembre 2026, copiée **sans réécrire le fond** depuis le fichier
  du projet de travail (`appli-simplifiee/contrat-appli-simplifiee.md`). Seul
  ajout : une note de rangement sous la ligne de version, qui renvoie ici.
  `AGENTS.md` ne dit plus qu'il n'est pas rangé. Le fichier du projet de
  travail n'est plus une source : le dépôt fait foi.
- **Écarts constatés** (le texte du contrat n'est pas modifié ; l'état réel
  l'emporte, le porteur est prévenu) :
  1. **Sonnerie (§ 4.2, étages A, B, D)** : le contrat retient l'étage D,
     la passerelle qui règle l'Horloge. Le code garde trois choix, réglage
     « Alarme de fin d'arrosage » : l'Horloge réglée par la passerelle (par
     défaut), la passerelle elle-même (secours à l'essai, D-012) ou sans
     passerelle (D-023). Le choix final revient au porteur après son essai.
     Le contrat dit aussi qu'une alarme dans l'appli « ne suffit pas » ;
     elle reste pourtant la sonnerie du mode « sans passerelle ».
  2. **Rappel du soir (§ 4.2 bis)** : le contrat le range avec le soir au
     programmateur ; le découpage l'a mis à l'étape 8, car il demande une
     notification, donc le Worker (D-022, D-031). Le bandeau « Ce soir, au
     programmateur » est fait (D-026), pas le rappel.
  3. **Notifications des alertes (§ 4.7)** : bandeaux faits (#24, D-031) ;
     notifications, une fois par jour visé, heures de silence : le Worker,
     en cours (vas-y du 3 décembre 2026, 20 h 16, D-032).
  4. **Liste de cultures (§ 4.7)** : le contrat parle de la fiche des
     seuils (48 lignes) ; l'appli en compte 51, avec patate douce,
     artichaut et arroche, reprises du module (D-031) ; le porteur peut
     demander de les retirer.
  5. **Ce qui attend le « vas-y » exprès (§ 3, § 4.9)** : la reprise du
     matériel et des mm/h (les mm/h sont « — » en attendant) et la
     sauvegarde automatique hebdomadaire (8 copies) ne sont pas faites.
  6. **Ordre des étapes (§ 9)** : le contrat compte 8 étapes ; la roadmap en
     compte 10 (le socle, la passerelle, le squelette, les compteurs, la
     météo, le minuteur, le planning, les alertes, les exports, la recette).
     Les exports (étape 9) ont été codés avant le Worker de l'étape 8, qui
     attendait un « vas-y ».
  7. **Connexion par code (§ 7, § 7 quater)** : D-014 posait la base
     après la connexion ; D-032 l'a inversé (Access se pose sur un Worker
     déjà déployé). Sans Access, le serveur refuse toute demande.
  8. **Mentions datées du 1er décembre** : « Rien n'est codé : ni dépôt, ni
     PR », « Brouillon à relire », « le dépôt sera créé » (§ 7), « Ni le
     dépôt ni sa roadmap n'existent encore » (§ 9) : vraies le 1er
     décembre, fausses aujourd'hui.
- **Pas d'écart sur le fond** relevé pour : le partage du total de la
  semaine entre les jours, le déficit (D-007), nord et sud en aspersion
  (D-008), la reprise automatique (D-027), les exports et le bilan (D-028,
  D-029), le rappel d'export une fois par mois (D-028, D-030 ; la maquette
  disait chaque semaine, le contrat l'emporte). Ce relevé vient d'une
  lecture du contrat face aux décisions, pas d'un test : une relecture
  point par point reste à faire à l'étape 10 (recette, § 8).
- **Ce que le porteur peut vouloir trancher** : corriger le texte du contrat
  sur les points 1 à 4 (version 4), ou le laisser tel quel avec cette liste.
  Recommandation : le laisser tel quel jusqu'à la recette, où les écarts
  seront rejugés sur l'appli en ligne.

## D-035 — Notifications des alertes météo, même appli fermée : la veille du serveur au réveil de la base, toutes les 5 minutes ; envois chiffrés, sans clé à saisir ; « Recevoir les notifications » appareil par appareil ; heures de silence

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 8, PR #28), sur le
« vas-y » du porteur du 3 décembre 2026 à 20 h 16 (« Alors déjà, vas-y. »),
donné pour la base de données et le Worker des alertes (D-032), dans le
cadre du contrat § 4.7 et de la maquette version 17.

- **Découpage** : la seconde partie de l'étape 8 (D-031) se fait en deux
  PR. Celle-ci : les notifications des alertes et les heures de silence. La
  suivante : le rappel facultatif « Pensez au programmateur ce soir »
  (§ 4.2 bis, D-022) et la pastille « notification envoyée » des bandeaux
  (maquette).
- **Pas de second Worker, pas de tâche planifiée** : la veille tourne dans
  le Worker de l'appli, déjà en ligne, et c'est la base de la ferme
  (D-032) qui la lance, à son réveil (une « alarme » de Durable Object,
  gratuite) : elle repose son réveil toutes les 5 minutes tant qu'au moins
  un appareil est abonné, et ne le repose plus quand il n'y en a aucun
  (le prochain abonnement le pose). Une tâche planifiée de Cloudflare
  (« Cron Trigger ») était prévue d'abord : le compte gratuit n'en permet
  que 5, et le module en déclare déjà 5 sur le même compte (lu dans son
  dépôt le 3 décembre 2026, 4 pour son Worker météo et 1 pour sa
  démonstration). Cloudflare dit des réveils : « Cron Triggers have a
  per-account limit, but a Worker can have an unlimited number of Durable
  Objects, each of which can have an alarm set. » Coût : 288 réveils par
  jour au plus, chacun compté comme une demande à la base (100 000 par
  jour gratuites) et une ligne écrite (100 000 par jour gratuites). Une
  veille qui échoue n'arrête rien : le réveil suivant est posé quand même,
  comme Cloudflare le conseille. Rien d'autre n'est créé sur Cloudflare.
- **Aucune clé à saisir, aucun service ajouté** : les notifications
  passent par le service de notification du navigateur (celui de Google
  pour Chrome), comme pour tout site (« Web Push », RFC 8030). Chaque
  message est chiffré pour le seul appareil qui le reçoit (RFC 8291) : le
  service le remet sans pouvoir le lire. Le serveur signe ses envois avec
  une clé qu'il tire lui-même au hasard au premier besoin et garde dans sa
  base (RFC 8292) : personne ne la voit, le porteur n'a rien à saisir. Le
  contact que demande la norme est l'adresse du dépôt public, jamais une
  adresse électronique. Le serveur n'envoie qu'aux services de
  notification connus (Chrome, Firefox, Safari, Edge). Aucun paquet
  ajouté : la cryptographie standard du navigateur, la même chez
  Cloudflare et dans Node.
- **La veille** (`serveur/veille.ts`) : sans appareil abonné ou sans
  commune choisie, rien, pas même une demande à Open-Meteo. Sinon, la
  prévision de la commune est relue chez Open-Meteo au plus une fois par
  heure (« plusieurs fois par jour », § 4.7), comme l'appli la lit (même
  demande, mêmes chiffres) ; après un échec, pas de nouvel essai avant
  15 minutes ; une prévision de plus de 12 heures ne fait partir aucune
  notification. Les alertes sont calculées par les mêmes fonctions que
  les bandeaux, sur les réglages et la purge gardés dans la base : la
  notification dit le texte de la ligne du bandeau, sous le titre
  « Irrigation » (maquette). Ce que garde la veille (la clé, la dernière
  prévision, les appareils abonnés, les alertes notifiées) est dans trois
  tables de la base, à part des lignes : rien n'en part vers les appareils.
- **Ce qui part** (§ 4.7, chiffres du contrat) : les alertes d'aujourd'hui
  et des 3 jours suivants (le bandeau rouge ; jamais « à surveiller »),
  une fois par jour visé et par alerte (gel, purge, rafales), renvoyée
  seulement si la prévision se dégrade de 2 °C de moins (gel et purge) ou
  de 10 km/h de plus (rafales). Une alerte éteinte dans les réglages, ou
  la purge après « Purgé », ne part pas. Sur l'appareil, l'alerte
  renvoyée remplace la précédente. Le service de notification garde une
  alerte 12 heures pour un appareil éteint ou sans réseau, la notification
  d'essai 10 minutes. Au plus 10 envois par veille (le forfait gratuit
  donne peu de calcul par appel) : le reste part 5 minutes plus tard. Au
  plus 5 appareils abonnés : au-delà, le moins récemment vu est oublié ;
  un appareil que le service dit disparu (réponses 404, 410, ou 401 et
  403 pour une autre clé) est oublié.
- **Heures de silence** (§ 4.7, maquette) : facultatives, éteintes au
  départ (« Pas d'heures de silence réglées d'office »), de 21 h à 6 h
  proposé, réglables (« De », « À ») ; communes au téléphone et à
  l'ordinateur (des réglages de la ferme). Pendant ces heures, rien ne
  part ; les alertes partent à la première veille après la fin du
  silence, et le bandeau reste visible dans l'appli. La plage peut passer
  minuit ; « De » égal à « À » : pas de silence. Version des règles 9 (un
  réglage « heure »).
- **Sur chaque appareil** (réglages, rubrique « Alertes météo », en tête) :
  « Notifications sur ce téléphone » (ou « sur cet ordinateur ») dit leur
  état. « Recevoir les notifications sur ce téléphone » : le navigateur
  demande l'accord (« Autoriser »), l'appareil s'abonne au serveur et le
  dit ; puis « Envoyer une notification d'essai » et « Ne plus les
  recevoir ici ». Refusées : l'écran dit où les permettre dans Chrome ;
  un navigateur qui ne sait pas les recevoir : l'écran le dit, les
  bandeaux restent. Sans réseau, rien n'est allumé à moitié ; « Ne plus
  les recevoir ici » marche aussi sans réseau (le serveur oublie
  l'appareil au premier envoi refusé). Chrome ne prévient pas l'appli
  quand un abonnement change : à chaque ouverture, l'appareil rappelle le
  sien au serveur, et se réabonne si la clé du serveur a changé (base
  refaite). L'essai d'un appareil que le serveur a oublié le lui redonne,
  puis part.
- **Ce que montre l'appareil** : le service worker de l'appli affiche la
  notification (titre, texte, icône de l'appli) ; un toucher ouvre l'appli
  à la page Météo (la notification d'essai : aux réglages), ou ramène
  devant l'appli déjà ouverte. Un message illisible donne « Ouvrez l'appli
  pour voir les alertes météo. » (Chrome exige une notification par
  message reçu).
- **Le service worker ne partage aucun fichier avec la page** : sinon, la
  compilation en ferait un fichier commun qu'un service worker ne sait pas
  charger, et il ne s'installerait plus (l'appli ne s'ouvrirait plus sans
  réseau). `src/metier/notifications.ts` (le contenu d'une notification,
  les heures de silence) n'est donc lu que par le service worker et le
  serveur, et `scripts/reserve.ts` arrête la compilation si le service
  worker compilé importe un fichier.
- **Écarts à la maquette** : le bloc « Notifications sur ce téléphone »
  n'y est pas ; il est nécessaire, car le navigateur ne permet les
  notifications qu'après un geste et l'accord de la personne, appareil par
  appareil. L'introduction de la rubrique dit désormais que l'alerte des
  3 jours arrive aussi en notification, même appli fermée, et « à
  surveiller » sans notification. La pastille « notification envoyée »
  vient avec la PR suivante.
- **Déplacements exigés par la fonction, sans changement de
  comportement** : la lecture de la prévision devient `lireLaPrevision`
  (`src/donnees/meteo.ts`), partagée par l'appli et le serveur ;
  `alertesDeLaLecture` et `purgeNotee` (`src/donnees/alertes.ts`) lisent
  les lignes du magasin de l'appareil comme celles du registre du serveur ;
  `heureDeLaFerme` sort de `dateHeureDeLaFerme` ; les échanges de
  `src/donnees/transport.ts` passent par deux fonctions communes.
- **Les règles** : `src/metier/alertes.ts` (`alertesANotifier`,
  `cleDEnvoi`), `src/metier/notifications.ts`, `src/metier/reglages.ts`
  (`heuresDeSilence`), `serveur/veille.ts` (la veille et le réveil),
  `serveur/web-push.ts` (chiffrement et signature), `serveur/ferme.ts`
  (le réveil branché sur la base), `src/donnees/notifications.ts`
  (l'appareil), `src/hors-reseau/sw.ts` (l'affichage) et
  `src/ecrans/reglages-notifications.tsx` (l'écran).
- **Non vérifié** : une vraie notification sur le téléphone du porteur
  (Chrome pour Android, écran verrouillé, appli fermée, économies
  d'énergie du Samsung) ; le toucher d'une notification (aucun essai
  automatique ne sait le faire) ; le réveil de la base chez Cloudflare et
  le temps de calcul d'une veille en ligne (le réveil est essayé sur le
  moteur local de Cloudflare, `wrangler dev`) ; le service de notification
  de Google (simulé : les essais déchiffrent chaque message comme
  l'appareil) ; la lecture d'Open-Meteo par le serveur en ligne.

## D-036 — La connexion par code vérifiée par le serveur lui-même : le jeton de Cloudflare Access, avec deux secrets que le porteur saisit ; en ligne, le serveur refusait tout

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 8, PR #29), à la
demande du porteur du même soir (« ok, donc règle les problèmes »), après
son essai de l'appli sur son téléphone et son ordinateur, dans le cadre de
D-005, D-014 et D-032.

- **Ce qui ne marchait pas** : en ligne, le serveur refusait toute demande
  de l'appli (« acces-absent », constaté le 3 décembre vers 21 h 55, heure
  de Paris, dans le Chrome de l'ordinateur du porteur, après la connexion
  par code). La commune choisie sur le téléphone n'arrivait pas sur
  l'ordinateur, les notifications (#28, D-035) ne pouvaient pas
  s'allumer, et les réglages disaient « Le serveur n'est pas encore en
  service ».
- **Pourquoi** : le serveur attendait la parole de Cloudflare Access,
  `ctx.access`. Cloudflare ne la donne pas à un Worker qui sert aussi les
  pages de l'appli, comme celui-ci : « Workers with Static Assets execute
  behind an internal router Worker. Access still protects the application
  and its assets. However, the router does not pass `ctx.access` to the
  user Worker. » (documentation de Cloudflare, « Cloudflare Access »,
  relue le 3 décembre 2026). D-032 supposait le contraire ; les essais
  locaux (`wrangler dev`), où Cloudflare remplit `ctx.access`, ne
  pouvaient pas le montrer. D'après cette documentation, la façon dont la
  protection a été posée n'y change rien.
- **Ce qui change** (`serveur/acces.ts`) : le serveur vérifie lui-même le
  jeton qu'Access joint à chaque demande admise (l'en-tête
  `Cf-Access-Jwt-Assertion`, sinon le cookie `CF_Authorization`), comme
  Cloudflare le conseille : signé (RS256) par une clé publique de l'équipe
  Access, émis par cette équipe, pour l'application de l'appli (son
  étiquette « AUD »), et pas périmé (une minute de tolérance sur l'horloge
  d'Access pour son début). Les clés publiques sont lues chez Access
  (`https://<équipe>.cloudflareaccess.com/cdn-cgi/access/certs`), gardées
  une heure, relues plus tôt pour une clé inconnue (Access en change de
  temps en temps), au plus une fois par minute ; si Access ne répond pas,
  les clés déjà lues servent encore. Un jeton mal formé, trop long ou
  signé autrement est refusé sans rien lire. Aucun paquet ajouté : la
  cryptographie standard, la même chez Cloudflare et dans Node. Là où
  Cloudflare donne `ctx.access` (les essais locaux), sa parole suffit
  toujours. Un second Worker sans les pages aurait reçu `ctx.access`, mais
  c'est une création de plus sur Cloudflare, et la vérification du jeton
  est ce que Cloudflare conseille.
- **Deux secrets, saisis par le porteur lui-même** : `TEAM_DOMAIN`
  (l'équipe Access, « https://<équipe>.cloudflareaccess.com ») et
  `POLICY_AUD` (l'étiquette de l'application), sous les noms que leur
  donne Cloudflare, dans les réglages du Worker, en type « Secret » (un
  déploiement efface les variables de type texte saisies dans le tableau
  de bord, jamais les secrets). Leurs valeurs ne sont écrites ni dans le
  dépôt ni dans un journal, et l'assistant ne les voit pas. L'équipe
  s'accepte sous toutes les formes qu'on peut copier (son nom, son
  domaine, une adresse de ce domaine).
- **Ce que répond le serveur** : sans les deux secrets, ou mal écrits,
  « acces-a-regler » (503) ; sans jeton, « acces-absent » (403) ; jeton
  refusé, « acces-refuse » (403). L'appli dit pour les trois « Le serveur
  n'est pas encore en service » : se reconnecter n'y changerait rien, et
  les saisies attendent dans l'appareil le premier échange abouti. Ces
  mots, sans détail technique (§ 7 quater), suffisent à guider le porteur
  sans voir ses secrets.
- **Coût** : une lecture des clés d'Access par heure au plus et par
  instance du Worker, une vérification de signature par demande (bien
  moins d'une milliseconde de calcul) : dans le forfait gratuit.
- **Non vérifié** : le serveur en ligne avec les secrets du porteur, et la
  synchronisation entre ses deux appareils (l'assistant ne peut pas
  joindre le site ; les essais signent de vrais jetons avec des clés RSA
  créées pour l'occasion, et un faux Access sert leurs parties publiques).
  Le porteur le vérifie dans les réglages de l'appli, carte « Vos
  données » (attendu : « À jour avec le serveur. » au lieu de « Le
  serveur n'est pas encore en service »), puis en regardant si la
  commune choisie sur le téléphone arrive sur l'ordinateur. Taper une
  adresse `/api/…` dans le navigateur ne montre rien d'utile : le
  serveur ne répond qu'aux demandes de l'appli elle-même (« origine »).

## D-037 — Sonnerie de fin d'arrosage : le porteur garde l'Horloge du téléphone après son essai

Décision du porteur, le 3 décembre 2026 à 21 h 43 (heure de Paris), après
son essai sur son téléphone (Samsung Galaxy A16), consignée par
l'assistant (fil de l'étape 8, PR #29). Elle tranche le choix que D-023
lui laissait.

- **Le choix** : « A, l'Horloge du téléphone », réglée par la passerelle.
  C'est déjà le réglage par défaut (D-004, D-023) : rien ne change dans
  l'appli. La sonnerie de la passerelle reste proposée en secours.
- **L'essai** (d'après le porteur, compte rendu de l'essai du 3 décembre
  au soir) : la passerelle installée (le « Bloqueur automatique » de
  Samsung coupé le temps de l'installation, puis remis, comme le guide le
  prévoyait), ses trois autorisations données (notifications, écran
  d'alarme verrouillé, batterie) ; les essais A (l'Horloge) et B (la
  passerelle) ont sonné à chaque fois, téléphone verrouillé, muet et en
  « Ne pas déranger », sans s'arrêter seuls pendant environ une minute
  d'écoute. Depuis les réglages de l'appli en ligne, « Essayer l'alarme
  dans 1 minute », réglage Horloge : « ça marche » (21 h 45) ; Chrome n'a
  pas bloqué le lien vers la passerelle, la limite que D-023 laissait non
  vérifiée.
- **Reste** : l'essai long, 10 minutes de sonnerie sans arrêt seul
  (contrat § 8, point 1 ; le téléphone virtuel de la CI l'a tenu, pas
  encore le vrai), à faire au champ ; un vrai départ d'arrosage depuis
  l'appli, au premier arrosage ; la version signée par une clé stable
  (D-012).

## D-038 — Bouton des réglages : trois curseurs au lieu de la roue dentée

Décision du porteur, le 3 décembre 2026 à 21 h 57 (heure de Paris), « ok
piste 2 », sur les quatre dessins que l'assistant lui a montrés (une page
« Bouton réglages : 4 pistes », hors dépôt), après son essai du soir, où
la roue dentée de la maquette ne lui plaisait pas ; mise en œuvre par
l'assistant (fil de l'étape 8, PR #30).

- **Ce qui change** : l'icône des réglages, dans la barre du haut du
  téléphone, dans le menu de l'ordinateur et dans le bouton « Choisir la
  commune » de la page Météo, devient trois barres portant chacune une
  pastille (des « curseurs », le dessin habituel de « régler »), au trait
  de 2 comme sur la page des pistes. Le mot « Réglages » reste dans le
  menu de l'ordinateur, comme avant ; rien n'est écrit à côté sur le
  téléphone (la piste 4, qui l'ajoutait, n'est pas retenue).
- **Les pastilles sont vides** : les barres s'arrêtent au milieu de leur
  cercle, qui les cache ; elles prennent ainsi la couleur du fond, quel
  qu'il soit (barre du haut, menu, bouton vert, survol), sans couleur à
  tenir à jour.
- **Écart** à la maquette version 17 (D-003) et au contrat (§ 6 et § 8,
  point 1 : « réglages derrière un engrenage »), voulu par le porteur ; le
  texte du contrat n'est pas réécrit (D-034).

## D-039 — Rappel du soir « Pensez au programmateur ce soir » : envoyé par la veille du serveur, une fois par soir, à l'heure choisie, quand des vannes sont à régler ; pastille « notification envoyée » sur la parole du serveur

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 8, PR #31), sur le
« vas-y » du porteur du 3 décembre 2026 à 20 h 16 (D-032), dans le cadre du
contrat § 4.2 bis et § 4.7, de la maquette version 17 et de D-022. Dernière
PR de l'étape 8 (D-035).

- **Le réglage** (§ 4.2 bis, maquette) : facultatif, éteint par défaut.
  Dans les réglages, carte « Programmateur du soir » : l'interrupteur
  « Rappel « Pensez au programmateur ce soir » » et, allumé, « Heure du
  rappel », 18 h 30 proposé (maquette) ; le même interrupteur dans la
  carte « Ce soir, au programmateur » de la Semaine, avec l'heure choisie
  (« à 18 h 30 »), l'heure se réglant dans les réglages. Commun aux deux
  appareils, comme tout réglage. Il arrive sur chaque appareil qui reçoit
  les notifications ; quand celui-ci ne les reçoit pas, l'appli le dit
  sous le réglage, et où les allumer. Version des règles 10 (deux
  réglages).
- **Quand il part** : la veille du serveur (D-035), toutes les 5 minutes,
  l'envoie une fois par soir, dans l'heure qui suit l'heure choisie (de
  18 h 30 compris à 19 h 30 non compris, pour 18 h 30), et **seulement si
  la liste « Ce soir, au programmateur » a au moins une vanne**. Le
  contrat ne le dit pas : c'est un choix de l'assistant, un rappel les
  soirs sans rien à régler apprenant à l'ignorer ; le porteur peut
  demander le contraire. Jamais pendant les heures de silence : il part à
  leur fin si elle tombe dans l'heure, sinon pas ce soir-là. Passé l'heure
  (serveur ou service de notification injoignable), il ne part plus ce
  soir-là : un rappel tardif ne sert plus. Le service de notification le
  garde 3 heures pour un appareil éteint ou sans réseau. Il ne dépend pas
  de la météo : il part aussi sans commune choisie.
- **Ce qu'il dit** : « Pensez au programmateur ce soir : 3 vannes, 4 h 10
  en tout. » (le total de la nuit de la carte ; « 3 vannes. » quand une
  durée manque), sous le titre « Irrigation ». Un toucher ouvre la
  Semaine, où est la liste. Sur l'appareil, il remplace celui de la veille.
- **La liste du serveur est celle de l'appareil** : le serveur la calcule
  par les mêmes fonctions que la carte « Ce soir, au programmateur »
  (planning, cases « fait », « Pas fait », « Faire de jour cette fois »,
  reprise automatique en aperçu), sur les lignes gardées dans sa base.
  Pour cela, les fonctions de `src/donnees/` qui ne font que lire les
  données acceptent la copie de l'appareil comme la base du serveur
  (`LecteurDeLignes`), et la durée au programmateur passe de l'écran à
  `src/metier/cases.ts`. Aucun changement de comportement ; un test
  compare la liste du serveur à celle de l'appareil.
- **Il passe avant les alertes** dans les 10 envois d'une veille (D-035) :
  une alerte qui n'y tient plus part 5 minutes plus tard. Une fois parti,
  il est noté pour la journée, même si la base redémarre.
- **La pastille « notification envoyée »** (maquette) : sur le bandeau
  rouge de la page Météo, quand le serveur dit avoir notifié toutes ses
  alertes, à cet appareil ou à l'autre. L'appareil le demande au serveur
  (nouvelle adresse `GET /api/notifications/envoyees`, avec les gardes de
  toutes les autres : même site, connexion par code) à l'ouverture de la
  page Météo, puis toutes les 5 minutes tant qu'une alerte rouge n'est pas
  confirmée. Sans réseau, serveur pas en service ou réponse mal formée :
  pas de pastille. Elle dit qu'une notification est partie, pas qu'elle a
  été vue.
- **Rien de créé sur Cloudflare**, aucune tâche planifiée (D-035), aucun
  paquet ajouté.
- **Non vérifié** : le rappel un vrai soir, sur le téléphone du porteur,
  et la pastille en ligne ; le serveur en ligne attend les deux secrets
  de D-036. Le rappel et la pastille sont essayés par les tests (la veille
  sur une base SQLite en mémoire, chaque message déchiffré comme
  l'appareil) et par les parcours navigateur, avec le serveur local et un
  faux service de notification.

## D-040 — Sauvegarde automatique : une copie par semaine dans la base de la ferme, les 8 dernières gardées, « Sauvegarder maintenant » et « Restaurer cette copie » ; rien de créé sur Cloudflare

Prise le 3 décembre 2026 par l'assistant (fil de l'étape 8, PR #32), sur
le « vas-y » du porteur du 3 décembre 2026 à 21 h 20 (relayé par le
coordinateur) pour la reprise du matériel et la sauvegarde automatique,
dans le cadre du contrat § 4.9 et de la maquette version 17. Le porteur
dormait et avait demandé que le travail avance la nuit en autonomie, en
prenant l'option recommandée : **le choix du stockage est modifiable par
lui**.

- **Où sont les copies** : dans la base de la ferme (le Durable Object de
  D-032), dans deux tables à côté des lignes, mais hors d'elles. Rien à
  créer sur Cloudflare, rien à payer (stockage compris dans le forfait
  gratuit, 5 Go pour tout le compte), aucun droit de plus pour le jeton.
  Le contrat dit « sur votre compte Cloudflare (stockage gratuit) » :
  c'est le cas ; il prévoyait un stockage à créer, sur « vas-y » exprès,
  qui n'a plus lieu d'être. Autre choix possible, si le porteur le
  demande : un stockage séparé, KV (droits du jeton à élargir, par le
  porteur) ou R2 (moyen de paiement à enregistrer chez Cloudflare, même
  gratuit jusqu'à 10 Go : budget, au porteur).
- **Ce qu'elles protègent** : d'une erreur (un import de trop, des
  saisies effacées ou faussées sur un appareil, qui gagnent l'autre) : on
  revient à l'état d'une copie. Pas de la perte de la base elle-même (le
  Worker supprimé, par exemple) : le fichier exporté, gardé ailleurs, s'en
  charge (D-016, D-030). La carte « Fichiers et tableurs » dit désormais la
  phrase de la maquette qui attendait la copie automatique (D-016) : « La
  copie automatique protège déjà d'un téléphone perdu ; le fichier protège
  d'une erreur ».
- **Quand** : au premier échange d'un appareil avec le serveur qui la
  trouve due : la dernière copie a une semaine au moins, ou il n'y en a
  pas encore, et des données ont changé depuis (sinon la dernière les
  garde déjà) ; aucune copie tant que la ferme n'a aucune donnée. Pas de
  tâche planifiée (5 sur 5 sur le compte, D-035), pas de réveil de plus :
  seuls les appareils changent les données, donc sans échange il n'y a
  rien de neuf à copier. L'heure affichée est celle de la copie (la
  maquette dit « à 3 h », pour l'exemple). Une copie ratée n'empêche
  jamais l'échange : elle est retentée une heure plus tard.
- **« Sauvegarder maintenant »** (maquette) : d'abord un échange, pour que
  la copie contienne les saisies de cet appareil encore en attente, puis
  la copie, qui compte parmi les 8. Si rien n'a changé depuis la dernière
  copie, aucune nouvelle : l'appli le dit (« Rien n'a changé depuis la
  dernière copie, du jeudi 3 décembre à 23 h 10 : elle garde déjà vos
  données actuelles. »).
- **Les 8 dernières copies** sont gardées, automatiques et faites à la
  main ensemble, comme dans la maquette ; au-delà, la plus ancienne part.
- **Ménager le forfait gratuit** (100 000 lignes écrites par jour ; au-delà,
  toute écriture de la base échoue jusqu'au lendemain ; peu de temps de
  calcul par appel) : une copie n'écrit que ce qui a changé depuis la
  précédente. Chaque version d'une donnée est gardée une seule fois, avec
  la première copie qui la contient et la première qui ne la contient
  plus. Une saison d'environ 7 000 données coûte une seule fois de l'ordre
  de 14 000 lignes écrites (la première copie), puis quelques centaines
  par semaine ; copier deux fois la totalité à chaque copie aurait pu
  épuiser le forfait du jour en quelques « Sauvegarder maintenant ».
- **« Restaurer cette copie »** (maquette) : sous « Les N copies
  gardées », chaque copie avec son jour et son heure (la maquette ne
  montre que le jour ; deux copies du même jour se distinguent ainsi) et
  son bouton ; une feuille demande confirmation, avec le texte de la
  maquette. L'appli lit toute la copie, par paquets de 500 comme une
  réception, vérifie chaque donnée par les règles de l'appli, comme un
  fichier importé, et leur nombre ; puis un échange avec le serveur, pour
  recevoir ce que l'autre appareil a noté ; puis tout est remplacé, sur cet
  appareil, au serveur et sur l'autre appareil, exactement comme l'import
  d'un fichier (D-016). Sans réseau, avec une connexion expirée, un
  serveur qui ne répond pas, ou une copie incomplète ou abîmée : rien ne
  change, et l'appli dit quoi faire. Restaurer ne supprime aucune copie.
- **Ce qui est copié** : toutes les données en place, comme dans le
  fichier (D-016), y compris ce que l'appli écrit seule (pluie prévue,
  rappel d'export) ; pas ce que la veille du serveur garde pour elle
  (abonnements aux notifications, alertes déjà notifiées).
- **La carte des réglages** « Sauvegarde automatique », avant « Fichiers et
  tableurs », reprend les textes de la maquette : « Dernière copie : jeudi
  3 décembre à 23 h 10 » (« jeudi 3 décembre, à l'instant » juste après
  « Sauvegarder maintenant »). Elle relit la liste après chaque échange
  avec le serveur.
- **Adresses du serveur** : `GET /api/sauvegardes` (les copies gardées),
  `POST /api/sauvegardes/maintenant`, `GET /api/sauvegardes/copie` (une
  copie, par paquets), avec les gardes de toutes les autres (même site,
  connexion par code, plafond de demandes).
- **Rien de créé sur Cloudflare** : deux tables de plus dans la base
  existante, créées par le serveur à son démarrage ; `wrangler.jsonc`
  inchangé, aucun paquet ajouté. L'écart 5 de D-034 se réduit à la
  reprise du matériel.
- **Non vérifié** : en ligne (le serveur attend les deux secrets de
  D-036) et sur le téléphone du porteur. Essayé par les tests (les copies
  sur une base SQLite en mémoire, les adresses, la lecture et la
  restauration par l'appli branchée sur le serveur de test) et par les
  parcours navigateur, avec le serveur local et sa vraie base (moteur
  local de Cloudflare).

## D-041 — Reprise du matériel : six mm/h lus dans le module, validés par le porteur chiffre par chiffre (celui du goutte-à-goutte corrigé par lui), saisis comme données de la ferme dans l'appli en ligne ; aucun chiffre dans le dépôt

Prise le 4 décembre 2026 par le porteur (les chiffres) et par l'assistant
(la manière de faire), dans le fil de l'étape 8 et de la reprise du
matériel (PR #34), sur le « vas-y » du porteur du 3 décembre 2026 à
21 h 20 (relayé par le coordinateur : matériel et réglages à l'identique
de sa ferme) et sur son choix du 4 décembre à 9 h 05 : lire le module
dans son Chrome.

- **Lecture du module** : le 4 décembre vers 9 h 10, dans le Chrome du
  porteur, dans un onglet ouvert puis refermé par l'assistant ; écran
  « Matériel et placement », saison 2026, en lecture seule. Rien n'a
  changé dans le module : aucun export créé, aucun commit (contrat § 3).
  Ses réglages sont ceux de l'inventaire du 6 novembre 2026.
- **Tableau de correspondance** (contrat § 3), en six lignes, comme le
  contrat les prévoit : l'aspersion des blocs B et BF (27 zones), avec
  les rampes de plein champ, toutes réglées pareil, dont seul le réglage
  « minimal » est repris ; l'aspersion de chaque tunnel, T1 à T4, avec
  sa rampe de serre et son réglage « Standard », le même mm/h partout ;
  le goutte-à-goutte (les 31 zones), avec les fiches de goutte-à-goutte,
  toutes réglées pareil. Non repris : les deux autres réglages des rampes
  (« max » et « 5 planches »), des fiches archivées qui ne décrivent
  aucun matériel réel, et les doses habituelles (le module n'en a pas).
- **Le mm/h du réglage minimal vaut pour une moitié de bloc** (point à
  vérifier du contrat § 3) : la rampe, posée au milieu d'une moitié, en
  arrose les 5 planches et déborde d'une planche sur l'autre moitié. Vu
  sur le plan 2026 d'un bloc arrosé ainsi, au nord puis au sud.
- **Écart au contrat** : il prévoyait, quand les planches d'une zone
  n'ont pas le même mm/h, de prendre « la planche de référence du
  module » et d'afficher l'écart pour que le porteur décide. Le module
  n'en garde pas : la planche de référence se choisit à chaque arrosage.
  L'écart entre planches a donc été montré au porteur, avec trois
  chiffres possibles ; **il a choisi la moyenne des 5 planches d'une
  moitié de bloc, arrondie au mm/h entier** (question 1 sur 3, le
  4 décembre à 9 h 20) : la zone reçoit la dose en moyenne, les planches
  proches de la rampe un peu plus, la cinquième moins. Conséquence pour la
  recette (contrat § 8, point 3) : pour les blocs, la durée de l'appli ne
  peut pas être celle du module, qui la calcule sur une seule planche ;
  elle se vérifie par le calcul (mm ÷ mm/h). Le contrat n'est pas
  réécrit ; l'écart s'ajoute à ceux de D-034.
- **Tunnels** : le chiffre du module, tel quel (question 2 sur 3, le
  4 décembre à 9 h 20). L'écart relevé le 6 novembre (les serres un peu
  plus fortes d'après le calcul) reste ouvert, au porteur.
- **Goutte-à-goutte : un écart au module, choisi par le porteur**
  (question 3 sur 3, le 4 décembre à 9 h 25) : il prend le chiffre
  calculé le 6 novembre d'après les gaines posées sur chaque planche,
  arrondi au mm/h entier, plutôt que celui du module, plus faible de près
  de moitié. Le module garde le sien : il n'est pas touché, et après la
  reprise l'appli et le module se modifient séparément (contrat § 3).
  Conséquence pour la recette (contrat § 8, points 2 et 3) : pour le
  goutte-à-goutte, le mm/h et les durées diffèrent du module, par choix
  du porteur. Chaque chiffre reste modifiable dans les réglages.
- **Où sont les chiffres** : saisis par l'assistant le 4 décembre, de
  9 h 22 à 9 h 26, dans les réglages de l'appli en ligne, dans le Chrome
  du porteur, puis envoyés au serveur (« À jour avec le serveur ») et
  relus sur lui, les six, à 9 h 26 : ce sont des données de la ferme,
  qui suivent la synchronisation (D-014) et la sauvegarde automatique
  (D-040). **Aucun chiffre n'entre dans le dépôt**
  (AGENTS.md, Sécurité : les données réelles de la ferme n'y entrent que
  par décision du porteur) ; le tableau complet est dans un document du
  projet, hors du dépôt. Le code ne change pas : une ferme neuve garde ses
  mm/h inconnus (« — ») jusqu'à leur saisie. L'écart 5 de D-034 est levé.
- **Non vérifié** : un arrosage réel de l'été 2026 en réglage minimal
  (l'historique du module n'en a aucun pour la saison 2026) ; l'arrivée
  des chiffres sur le téléphone du porteur.

## D-042 — Alerte orage : quand la prévision annonce un orage, un bandeau qui dit de débrancher la pompe d'irrigation et de couper le disjoncteur de la pompe du forage

Demande du porteur, le 8 décembre 2026 à 18 h 09 (heure de Paris),
dictée : « S'ils annoncent de l'orage, je veux un bandeau qui me
l'annonce et qui me dise de mettre […] mes matériels électriques en
sécurité. Donc […] débrancher la pompe d'irrigation et […] couper le
disjoncteur de la pompe du forage au tableau électrique. Voilà, un truc
simple, clair et concis. » Mise en œuvre par l'assistant (PR #41), en
Opus 5.5 · Max, réglage accepté par le porteur le même soir (D-009).

- **Quand elle part** : un jour de l'horizon dont le temps annoncé est un
  orage, d'après le chiffre `weather_code` qu'Open-Meteo donne pour le
  jour et que l'appareil lit déjà (D-020) : 95, « Orage », ou 96 et 99,
  « Orage avec grêle ». C'est, d'après la documentation d'Open-Meteo, « le
  temps le plus fort du jour » : un orage à n'importe quelle heure compte.
  La page Météo écrit déjà ces mots pour ce jour-là : la règle reste en un
  seul endroit (`cielDu`, `src/metier/meteo.ts`). Aucun seuil inventé ;
  temps inconnu : rien.
- **Comme les autres alertes** (§ 4.7, D-031, D-035) : aujourd'hui et les
  3 jours suivants, une ligne dans le bandeau rouge « Alerte météo » de la
  page Météo et une notification, même appli fermée, une seule fois par
  jour visé, hors heures de silence ; du 4e au 7e jour, une ligne dans le
  bandeau jaune « À surveiller », sans notification ; le jour même, dans
  « Alerte aujourd'hui » de la carte du jour. Pas de nouvelle
  notification quand un orage annoncé devient « avec grêle » : la
  consigne ne change pas (choix de l'assistant).
- **Ce qu'elle dit**, en une ligne, la même dans la notification :
  « Orage annoncé demain. Débranchez la pompe d’irrigation et coupez le
  disjoncteur de la pompe du forage au tableau électrique. »
  (« Orage avec grêle annoncé jeudi 10. … » pour 96 et 99). Le texte
  nomme le matériel de la ferme, la seule de l'appli (D-001) ; il ne se
  règle pas.
- **Dans un même jour**, l'orage vient en premier, avant le gel, les
  rafales et la purge : c'est la seule alerte qui demande d'agir tout de
  suite sur du matériel électrique (choix de l'assistant).
- **Réglage** : rubrique « Alertes météo », sous-rubrique « Orage », un
  interrupteur, **allumé au départ** (la demande du porteur), commun aux
  deux appareils ; la ligne du bandeau l'ouvre
  (`/reglages#alertes-orage`). Version des règles 11.
- **Écart** au contrat § 4.7 (« rien d'autre en version 1 ») et § 8,
  point 17, voulu par le porteur ; le texte du contrat n'est pas réécrit
  (D-034).
- **Non vérifié** : un vrai orage annoncé, en ligne, sur le téléphone du
  porteur (bandeau et notification) ; les codes 96 et 99, qu'Open-Meteo ne
  donne qu'avec les modèles qui prévoient la grêle.
