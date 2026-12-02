# Passerelle alarme (Android)

Petite application Android qui fait sonner la fin des minuteurs de l'appli
d'irrigation, **écran verrouillé, appli fermée, sans réseau, jusqu'à l'appui
sur « Arrêt »** (cahier des charges § 4.2, étage D ; D-004). Une page web seule
n'y arrive pas : Chrome endort la page écran verrouillé (épreuve 0 du
1er décembre 2026).

- Elle reçoit les liens de l'appli, que Chrome lui passe (voir « Le lien »).
- Elle n'a **aucun accès au réseau** (pas de permission `INTERNET`, vérifié à
  chaque construction) ni aux données de l'appli (§ 7 quater).
- Elle s'installe à la main (fichier APK), hors Play Store, sans frais.
- État : **prototype** (roadmap, étape 2). Son essai sur le Samsung Galaxy A16
  du porteur (recette § 8 point 1) reste à faire.

## Deux façons de sonner, à départager sur le téléphone

| Façon | Ce qui sonne | Arrêt | Statut |
| --- | --- | --- | --- |
| `horloge` | L'Horloge du téléphone : la passerelle lui règle un minuteur (demande standard d'Android `SET_TIMER`, sans ouvrir l'Horloge quand elle le permet) | dans l'Horloge | **choix du contrat (D-004)**, façon par défaut |
| `passerelle` | La passerelle elle-même : alarme exacte d'Android réservée aux réveils, son « alarme » en boucle, vibration, écran d'arrêt par-dessus l'écran verrouillé | bouton « Arrêt » de la passerelle, ligne par ligne, ou « Arrêter tout » | **secours mis à l'essai** ; ne remplace l'Horloge que par décision du porteur |

La façon `passerelle` ne s'arrête jamais seule : ni au bout d'un temps, ni
quand l'écran se rallume, ni avec « Retour ». Si la notification est balayée,
elle revient. Après un redémarrage du téléphone ou une mise à jour, les alarmes
à venir sont reprogrammées et une alarme qui sonnait sonne de nouveau.

## L'écran de la passerelle (son icône)

- **Réglages du téléphone** : notifications, écran d'alarme sur le téléphone
  verrouillé, batterie « sans restriction », avec un bouton « Autoriser » pour
  chaque réglage manquant.
- **Essai A** : un minuteur de 2 minutes réglé dans l'Horloge (un ou deux).
- **Essai B** : une alarme de la passerelle dans 2 minutes (une ou deux).
- La liste des alarmes de la passerelle à venir, et « Tout annuler ».

Les essais passent par le même chemin que les liens de l'appli.

## Le lien (contrat, version 1)

L'appli web ouvre la passerelle par un lien. Plusieurs minuteurs passent dans
un seul lien, car Chrome n'ouvre qu'une appli par appui.

```
irrigation-ferme://minuteur?v=1&id=b1n-0712&fin=1783436520000&nom=B1%20nord
irrigation-ferme://minuteur?v=1&id=t3&fin=1783436520000&nom=T3&id=t4&fin=1783436580000&nom=T4&sonnerie=passerelle
irrigation-ferme://arreter?v=1&id=t3&id=t4
```

| Paramètre | Règle |
| --- | --- |
| `v` | version du lien, `1` ; absent = `1` ; autre valeur : refusé (« installez la dernière version ») |
| `id` | identifiant du minuteur, 1 à 64 caractères parmi `A-Z a-z 0-9 _ -` ; un par minuteur, sans doublon, 50 au plus |
| `fin` | heure de fin, en millisecondes depuis 1970 (heure du téléphone) ; une par `id`, dans le même ordre ; déjà passée ou à plus de 24 heures : refusé |
| `nom` | nom affiché (zone), facultatif ; s'il est donné, un par `id` ; 60 caractères au plus ; caractères de contrôle ôtés ; vide : « Irrigation » |
| `sonnerie` | `horloge` (par défaut) ou `passerelle` |

- `minuteur` démarre les minuteurs ; `arreter` arrête ceux dont l'`id` est
  donné (« Arrêter plus tôt », « Arrêter tout » de l'appli). Pour un minuteur
  confié à l'Horloge, la passerelle ouvre la liste des minuteurs de l'Horloge
  et rappelle de l'y arrêter aussi (§ 4.2, étage D).
- Un lien refusé ne règle **rien**, et la passerelle dit pourquoi en une
  phrase. Le schéma et l'action se lisent sans tenir compte des majuscules.
- Depuis Chrome, l'appli web écrit le lien sous la forme « intent », qui
  vise la passerelle et prévoit une page de secours si elle n'est pas
  installée (étape 6, D-023) :

  ```
  intent://minuteur?v=1&id=b1n-0712&fin=1783436520000&nom=B1%20nord&sonnerie=horloge#Intent;scheme=irrigation-ferme;package=io.github.lechampdelaurore_boop.passerelle;S.browser_fallback_url=https%3A%2F%2F…%2F%3Fpasserelle%3Dabsente%26id%3Db1n-0712;end
  ```

  La page de secours est la page de l'appli, suivie de
  `?passerelle=absente&id=…` (les minuteurs qui n'ont pas été confiés) :
  l'appli les passe alors « sans passerelle » et écrit la durée à régler à
  la main dans l'Horloge. Pour `arreter` et l'essai des réglages, la page de
  secours ne porte aucun `id`. L'appli n'appelle la passerelle que depuis un
  téléphone Android, au moment d'un appui (départ, « Arrêter plus tôt »,
  essai), et le réglage « Alarme de fin d'arrosage » de l'appli choisit
  `sonnerie` (`horloge` par défaut).

Le code du lien est `app/src/main/java/…/Lien.kt` ; ses règles sont testées
dans `app/src/test/java/…/LienTest.kt`. Côté appli web, les mêmes règles
écrivent le lien dans `src/metier/passerelle.ts`, testé dans
`tests/passerelle.test.ts`.

## Construire et contrôler

Tout se fait dans GitHub Actions (`.github/workflows/passerelle-android.yml`),
gratuitement, à chaque PR qui touche `passerelle-android/` :

1. **Construction et tests** : Gradle 9.6.1 (téléchargé chez gradle.org,
   somme de contrôle vérifiée), plugin Android 9.5.0 et son Kotlin intégré,
   Java 17, Android 16 (API 36) visé, Android 10 (API 29) au minimum ; aucune
   bibliothèque tierce. Tests de logique, lint Android (avertissements =
   erreurs), APK de publication réduit (R8), signature vérifiée, permissions
   relues (aucune permission `INTERNET`), son de l'alarme refabriqué et comparé
   (`outils/son_alarme.py`), script d'essai relu par shellcheck.
2. **Essai sur téléphone virtuel** (`essais/telephone-virtuel.sh`), Android 16 :
   lien « arreter » qui annule ; minuteur confié à l'Horloge ; trois alarmes
   ensemble, écran verrouillé par un code, appli fermée, en silencieux, en
   « Ne pas déranger » et en économie d'énergie (relus au moment où ça
   sonne), le téléphone mis en veille profonde juste avant de programmer
   l'alarme (Android en sort de lui-même avant une alarme de réveil) ;
   « Arrêt » sur l'une laisse sonner les autres, « Arrêter tout » arrête ;
   une alarme qui sonne **10 minutes** sans s'arrêter seule, écran éteint puis
   rallumé, état de la veille relevé chaque minute, arrêtée par « Arrêt »,
   téléphone resté verrouillé. Journaux et captures d'écran gardés 14 jours.
3. **Publication** (sur `main` seulement, après l'essai réussi de ce même
   APK) : pré-version GitHub `passerelle-v<version>` avec l'APK et sa somme
   SHA-256. Une version déjà publiée n'est pas republiée : augmenter
   `passerelle.versionName` et `passerelle.versionCode` dans `gradle.properties`.

Ces jobs ne tournent que si la passerelle change : ils ne doivent pas être
rendus obligatoires dans la protection de `main`.

Un téléphone virtuel n'est pas le Samsung du porteur : son Horloge, ses
économies d'énergie et ses réglages se jugent sur le vrai téléphone.

Pour construire sur un ordinateur (facultatif) : Java 17, Gradle 9.6.1 et le
SDK Android 36, puis `gradle testDebugUnitTest lintRelease assembleRelease`
dans ce dossier. Sans clé fournie, l'APK de publication n'est pas signé.

## Signature (D-012)

- **Prototype** : chaque construction crée une clé jetable, utilisée une fois
  et jamais conservée ; personne ne la voit. Conséquence : avant d'installer
  une version plus récente, **désinstaller l'ancienne** (Android refuse une
  mise à jour signée par une autre clé).
- **Version signée** (sortie du prototype) : une clé stable, rangée
  uniquement dans les secrets du dépôt (`PASSERELLE_CLE_BASE64`, fichier
  PKCS12 encodé en base64, et `PASSERELLE_CLE_MOT_DE_PASSE` ; alias
  `passerelle`). La CI l'utilise dès qu'elle les trouve. Aucune clé ni aucun
  mot de passe n'est jamais écrit dans le dépôt ni dans les journaux.

## Installer sur le téléphone

1. Sur le téléphone, ouvrir dans Chrome l'adresse de l'APK donnée par la
   pré-version (onglet « Releases » du dépôt) et le télécharger.
2. Ouvrir le fichier ; Android demande d'autoriser Chrome à installer des
   applications : autoriser, puis « Installer ». Si Play Protect avertit
   d'une appli inconnue, choisir d'installer quand même.
3. Ouvrir « Passerelle alarme » et appuyer sur chaque bouton « Autoriser ».

## Fichiers

| Chemin | Rôle |
| --- | --- |
| `app/src/main/AndroidManifest.xml` | permissions et composants (aucun accès au réseau) |
| `…/Lien.kt` | lecture et écriture du lien (sans Android, testé seul) |
| `…/Temps.kt`, `…/Minuteurs.kt` | durées, heures et règles des alarmes enregistrées (testés seuls) |
| `…/Traitement.kt` | ce que fait un lien ; le même chemin sert aux essais |
| `…/Horloge.kt` | réglage d'un minuteur de l'Horloge du téléphone |
| `…/Programmateur.kt`, `…/Recepteurs.kt` | alarmes exactes, reprise après redémarrage |
| `…/SonnerieService.kt`, `…/Ecrans.kt` | sonnerie et écran d'arrêt ; réception des liens |
| `…/Registre.kt` | alarmes enregistrées dans le téléphone, lisibles avant le premier déverrouillage |
| `…/EssaiActivity.kt` | l'écran de l'icône : réglages et essais |
| `app/src/main/res/raw/alarme.wav` | le son, fabriqué par `outils/son_alarme.py` |
| `essais/telephone-virtuel.sh` | l'essai sur téléphone virtuel de la CI |
