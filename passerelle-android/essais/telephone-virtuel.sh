#!/usr/bin/env bash
# Essai de la passerelle sur un téléphone virtuel Android (émulateur de la CI GitHub).
#
# Ce qu'il vérifie, dans l'ordre (cahier des charges § 4.2 et § 8 point 1) :
#   1. un lien « arreter » annule une alarme de la passerelle pas encore sonnée ;
#   2. un lien « minuteur » sans façon de sonner est confié à l'Horloge du téléphone ;
#   3. trois alarmes de la passerelle sonnent ensemble, écran verrouillé par un code,
#      appli fermée, en silencieux, « Ne pas déranger » et économie d'énergie, le
#      téléphone mis en veille profonde juste avant de les programmer ; « Arrêt » sur
#      l'une laisse sonner les autres ; « Arrêter tout » arrête ;
#   4. une alarme de la passerelle sonne dans ces mêmes conditions et ne s'arrête pas
#      seule pendant 10 minutes, même quand l'écran s'éteint et se rallume, et même si
#      Android remet le téléphone en veille profonde ; un appui sur « Arrêt » l'arrête,
#      et le téléphone est resté verrouillé tout du long.
#
# Ce n'est pas le Samsung Galaxy A16 du porteur : son essai à lui reste à faire.
# Usage : telephone-virtuel.sh <dossier ou fichier de l'APK>
# Résultats : $SORTIE (journaux, captures d'écran, resultats.md).
set -euo pipefail

CHEMIN_APK="$1"
PAQUET=io.github.lechampdelaurore_boop.passerelle
JOURNAL=Passerelle
SORTIE="${SORTIE:-essai-passerelle}"
DUREE_SONNERIE_MIN="${DUREE_SONNERIE_MIN:-10}"
CODE=1234
mkdir -p "$SORTIE"
: > "$SORTIE/resultats.md"

if [ -d "$CHEMIN_APK" ]; then
  APK=$(find "$CHEMIN_APK" -name 'passerelle-alarme-*.apk' | head -n 1)
else
  APK="$CHEMIN_APK"
fi

# --- Outils ---------------------------------------------------------------------------

etape() {
  printf '\n=== %s ===\n' "$*"
  printf '\n**%s**\n\n' "$*" >> "$SORTIE/resultats.md"
}
info() { printf '  %s\n' "$*"; }
conforme() {
  printf '  ✓ %s\n' "$*"
  printf -- '- ✓ %s\n' "$*" >> "$SORTIE/resultats.md"
}
recueillir() {
  adb logcat -d > "$SORTIE/journal-complet.txt" 2>&1 || true
  adb logcat -d -s "$JOURNAL" > "$SORTIE/journal-passerelle.txt" 2>&1 || true
  adb shell dumpsys audio > "$SORTIE/audio.txt" 2>&1 || true
  adb shell dumpsys alarm > "$SORTIE/alarmes.txt" 2>&1 || true
  adb shell dumpsys notification --noredact > "$SORTIE/notifications.txt" 2>&1 || true
  adb exec-out screencap -p > "$SORTIE/ecran-final.png" 2>/dev/null || true
}
echec() {
  printf '\nÉCHEC : %s\n' "$*" >&2
  printf -- '- ✗ ÉCHEC : %s\n' "$*" >> "$SORTIE/resultats.md"
  recueillir
  exit 1
}
# Une commande sur le téléphone, sans les retours chariot d'adb.
shell() { adb shell "$@" | tr -d '\r'; }
# La sortie est d'abord lue en entier, puis cherchée : un « grep -q » branché
# directement sur adb couperait la lecture et ferait échouer la commande.
sortie() { shell "$@" || true; }
contient() { # contient <motif étendu> <commande...>
  local motif=$1 texte
  shift
  texte=$(sortie "$@")
  grep -E -q -- "$motif" <<< "$texte"
}
compter() { # compter <motif étendu> <commande...>
  local motif=$1 texte
  shift
  texte=$(sortie "$@")
  grep -E -c -- "$motif" <<< "$texte" || true
}
maintenant_ms() { echo $(( $(shell date +%s) * 1000 )); }
lien() {
  info "lien : $1"
  shell "am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d '$1'" > /dev/null
}
journal_contient() {
  local texte
  texte=$(adb logcat -d -s "$JOURNAL" 2>/dev/null | tr -d '\r' || true)
  grep -F -q -- "$1" <<< "$texte"
}
# Alarmes de la passerelle en attente chez Android : seulement la liste « N pending alarms »
# (le même nom revient ailleurs : prochain réveil de la veille, historique des alarmes retirées).
alarmes_programmees() {
  local texte
  texte=$(sortie dumpsys alarm)
  sed -n '/[0-9][0-9]* pending alarms:/,/Pending user blocked background alarms/p' <<< "$texte" \
    | grep -c "tag=\*walarm\*:$PAQUET\.SONNER" || true
}
lecteur_alarme() { # la ligne du lecteur de son de la passerelle, s'il joue
  local texte
  texte=$(sortie dumpsys audio)
  grep -F "u/pid:$UID_APPLI/" <<< "$texte" | grep -F "state:started" | grep -F "USAGE_ALARM" | head -n 1 || true
}
sonne() { [ -n "$(lecteur_alarme)" ]; }
ne_sonne_plus() { ! sonne; }
# Le son n'est coupé ni par le volume, ni par le silencieux, ni par « Ne pas déranger ».
son_coupe() { lecteur_alarme | grep -E -q "mutedState:[a-zA-Z ]*(streamVolume|streamMute|opPlayAudio|master)"; }
ecran_arret_devant() { contient "(topResumedActivity|mResumedActivity).*SonnerieActivity" dumpsys activity activities; }
ecran_allume() { contient "mWakefulness=Awake" dumpsys power; }
verrouille() {
  contient "mKeyguardShowing=true" dumpsys activity activities || contient "mIsShowing=true" dumpsys window policy
}
service_en_marche() { contient "SonnerieService" dumpsys activity services "$PAQUET"; }
service_arrete() { ! service_en_marche; }
notifications_passerelle() { compter "\|$PAQUET\|" cmd notification list; }
attendre() { # attendre <secondes> <commande...> : vrai dès que la commande réussit
  local limite=$1
  shift
  for _ in $(seq 1 "$limite"); do
    if "$@"; then return 0; fi
    sleep 1
  done
  return 1
}
appli_fermee() { [ -z "$(sortie pidof "$PAQUET")" ]; }
# Fermer l'appli sans « force-stop », qui annulerait ses alarmes : « am kill » ferme un
# processus en arrière-plan ; « am stop-app » (Android 14 et plus) garde aussi les alarmes.
fermer_appli() {
  shell am kill "$PAQUET"
  if ! attendre 5 appli_fermee; then
    sortie am stop-app "$PAQUET" > /dev/null
    attendre 10 appli_fermee || echec "l'appli ne se ferme pas"
  fi
  info "appli fermée (aucun processus)"
}
verrouiller() {
  shell input keyevent KEYCODE_SLEEP
  sleep 3
}
# Mode de sonnerie d'Android : « SILENT » (silencieux), « VIBRATE » ou « NORMAL ».
mode_sonnerie() {
  local texte
  texte=$(sortie dumpsys audio)
  sed -n 's/^ *- mode (internal) = *//p' <<< "$texte" | head -n 1
}
silencieux() { [ "$(mode_sonnerie)" = SILENT ]; }
# Les conditions du porteur tiennent encore au moment où ça sonne.
conditions_tenues() {
  silencieux || echec "le téléphone n'est plus en silencieux (mode : $(mode_sonnerie))"
  [ "$(shell settings get global zen_mode)" = 1 ] || echec "« Ne pas déranger » n'est plus allumé"
  [ "$(shell settings get global low_power)" = 1 ] || echec "l'économie d'énergie n'est plus allumée"
}
# Veille profonde d'Android (« Doze »), forcée juste avant de programmer une alarme. Android
# la refuse quand une alarme de réveil est attendue dans la demi-heure, et il en sort de
# lui-même avant chaque alarme de réveil (setAlarmClock) ; elle peut revenir ensuite.
etat_veille() { sortie dumpsys deviceidle get deep; }
mettre_en_veille_profonde() {
  local reponse
  reponse=$(sortie dumpsys deviceidle force-idle deep | head -n 1)
  grep -F -q "Now forced in to deep idle mode" <<< "$reponse" \
    || echec "le téléphone n'entre pas en veille profonde : $reponse"
  conforme "téléphone en veille profonde avant la programmation de l'alarme (état : $(etat_veille))"
}
# L'arbre de l'écran, lu par l'outil d'accessibilité ; on réessaie si l'écran bouge encore.
lire_ecran() {
  for _ in 1 2 3 4 5; do
    sortie rm -f /sdcard/fenetre.xml > /dev/null
    sortie uiautomator dump /sdcard/fenetre.xml > /dev/null
    if adb pull /sdcard/fenetre.xml "$SORTIE/fenetre.xml" > /dev/null 2>&1; then return 0; fi
    sleep 1
  done
  return 1
}
ecran_montre() { lire_ecran && grep -F -q -- "$1" "$SORTIE/fenetre.xml"; }
# Les textes de l'écran lu en dernier, pour le journal (les captures ne sont que dans l'artefact).
textes_ecran() {
  python3 - "$SORTIE/fenetre.xml" <<'FIN'
import sys
import xml.etree.ElementTree as ET

noeuds = ET.parse(sys.argv[1]).getroot().iter("node")
print(" | ".join(n.get("text") for n in noeuds if n.get("text")))
FIN
}
taper() { # taper <description ou texte exact d'un bouton>
  lire_ecran || echec "écran illisible"
  local centre
  centre=$(python3 - "$SORTIE/fenetre.xml" "$1" <<'FIN'
import re
import sys
import xml.etree.ElementTree as ET

for noeud in ET.parse(sys.argv[1]).getroot().iter("node"):
    if sys.argv[2] in (noeud.get("content-desc"), noeud.get("text")):
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", noeud.get("bounds")))
        print((x1 + x2) // 2, (y1 + y2) // 2)
        break
FIN
)
  [ -n "$centre" ] || echec "bouton « $1 » introuvable à l'écran"
  info "appui sur « $1 »"
  # shellcheck disable=SC2086
  shell input tap $centre
}
capture() { adb exec-out screencap -p > "$SORTIE/$1.png" 2>/dev/null || true; }

# --- Préparation ------------------------------------------------------------------------

etape "Préparation du téléphone virtuel"
info "Android $(shell getprop ro.build.version.release) (API $(shell getprop ro.build.version.sdk))"
[ -f "$APK" ] || echec "APK introuvable : $CHEMIN_APK"
info "APK : $APK"
adb install -r "$APK" > /dev/null
UID_APPLI=$(sortie cmd package list packages -U "$PAQUET" | sed -n 's/.*uid:\([0-9]*\).*/\1/p' | head -n 1)
[ -n "$UID_APPLI" ] || echec "passerelle non installée"
conforme "passerelle installée (uid $UID_APPLI)"
info "permissions demandées par la passerelle :"
demandees=$(sortie dumpsys package "$PAQUET" | sed -n '/requested permissions:/,/install permissions:/p' | grep -v "permissions:" || true)
while read -r permission; do info "  $permission"; done <<< "$demandees"
grep -F -q "android.permission.INTERNET" <<< "$demandees" && echec "la passerelle demande l'accès au réseau"
conforme "aucun accès au réseau demandé (pas de permission INTERNET)"
info "écran d'alarme plein écran, réglage d'origine : $(sortie appops get "$PAQUET" USE_FULL_SCREEN_INTENT)"
# Ce que le porteur fera depuis l'écran de la passerelle (boutons « Autoriser ») :
shell pm grant "$PAQUET" android.permission.POST_NOTIFICATIONS
shell appops set "$PAQUET" USE_FULL_SCREEN_INTENT allow
HORLOGES=$(sortie cmd package query-activities --components -a android.intent.action.SET_TIMER | sed -n 's#^ *\([a-zA-Z0-9_.]*\)/.*#\1#p')
info "horloges qui acceptent un minuteur : ${HORLOGES:-aucune}"
shell am start -W -n "$PAQUET/.EssaiActivity" > /dev/null
sleep 2
capture ecran-essai
if lire_ecran; then info "écran de la passerelle : $(textes_ecran)"; fi
shell input keyevent KEYCODE_HOME
adb logcat -c

# --- 1 ------------------------------------------------------------------------------------

etape "1. Un lien « arreter » annule une alarme pas encore sonnée"
fin=$(( $(maintenant_ms) + 300000 ))
lien "irrigation-ferme://minuteur?v=1&id=ci-annulee&fin=$fin&nom=Annulee&sonnerie=passerelle"
attendre 10 journal_contient "programmée : ci-annulee" || echec "alarme non programmée"
[ "$(alarmes_programmees)" -ge 1 ] || echec "Android ne montre pas l'alarme programmée"
conforme "alarme programmée chez Android ($(alarmes_programmees))"
lien "irrigation-ferme://arreter?v=1&id=ci-annulee"
attendre 10 journal_contient "annulée : ci-annulee" || echec "alarme non annulée"
[ "$(alarmes_programmees)" -eq 0 ] || echec "l'alarme est restée programmée chez Android"
conforme "alarme annulée par le lien « arreter », plus rien de programmé"

# --- 2 ------------------------------------------------------------------------------------

etape "2. Façon « horloge » : le minuteur est confié à l'Horloge du téléphone"
fin=$(( $(maintenant_ms) + 90000 ))
lien "irrigation-ferme://minuteur?v=1&id=ci-horloge&fin=$fin&nom=Essai%20Horloge"
horloge=$(head -n 1 <<< "$HORLOGES")
if [ -z "$horloge" ]; then
  attendre 10 journal_contient "Aucune Horloge ne se laisse régler" || echec "absence d'Horloge non signalée"
  conforme "pas d'Horloge sur ce téléphone virtuel : la passerelle le dit et ne règle rien (non vérifiable ici)"
else
  attendre 10 journal_contient "confié à l'Horloge : Essai Horloge" || echec "minuteur non confié à l'Horloge"
  conforme "minuteur de 90 s confié à l'Horloge ($horloge)"
  uid_horloge=$(sortie cmd package list packages -U "$horloge" | sed -n 's/.*uid:\([0-9]*\).*/\1/p' | head -n 1)
  info "attente de la sonnerie de l'Horloge du téléphone virtuel, pour information"
  sleep 95
  capture ecran-horloge
  audio=$(sortie dumpsys audio)
  if grep -F "u/pid:$uid_horloge/" <<< "$audio" | grep -F -q "state:started"; then
    conforme "l'Horloge du téléphone virtuel sonne (Horloge d'Android, pas celle de Samsung)"
  else
    info "l'Horloge du téléphone virtuel ne sonne pas (pour information seulement)"
  fi
  shell am force-stop "$horloge"
fi

# --- Conditions du porteur ----------------------------------------------------------------

etape "Conditions du porteur : code de verrouillage, silencieux, « Ne pas déranger », économie d'énergie"
shell locksettings set-pin "$CODE" > /dev/null
shell settings put secure lock_screen_lock_after_timeout 0
sortie cmd audio set-ringer-mode SILENT > /dev/null
shell cmd notification set_dnd priority
attendre 5 silencieux || echec "le téléphone ne passe pas en silencieux (mode : $(mode_sonnerie))"
conforme "silencieux : mode de sonnerie $(mode_sonnerie)"
conforme "« Ne pas déranger » allumé : zen_mode=$(shell settings get global zen_mode) (1 = seulement les prioritaires, réveils compris)"
shell dumpsys battery unplug
sortie cmd power set-mode 1 > /dev/null
[ "$(shell settings get global low_power)" = 1 ] || shell settings put global low_power 1
conforme "économie d'énergie allumée : low_power=$(shell settings get global low_power), téléphone débranché"
sortie dumpsys deviceidle enable > /dev/null

# --- 3 ------------------------------------------------------------------------------------

etape "3. Trois alarmes ensemble ; « Arrêt » sur l'une laisse sonner les autres ; « Arrêter tout »"
mettre_en_veille_profonde
debut=$(maintenant_ms)
lien "irrigation-ferme://minuteur?v=1&id=ci-a&fin=$(( debut + 45000 ))&nom=Essai%20A&id=ci-b&fin=$(( debut + 48000 ))&nom=Essai%20B&id=ci-c&fin=$(( debut + 50000 ))&nom=Essai%20C&sonnerie=passerelle"
attendre 10 journal_contient "programmée : ci-c" || echec "les trois alarmes ne sont pas programmées"
fermer_appli
verrouiller
attendre 60 sonne || echec "les alarmes n'ont pas sonné"
info "lecteur : $(lecteur_alarme | sed 's/^ *//' | cut -c 1-300)"
son_coupe && echec "le son de l'alarme est coupé : $(lecteur_alarme)"
conditions_tenues
conforme "ça sonne, sur le canal des alarmes, son non coupé, appli fermée et téléphone verrouillé, toujours en silencieux, « Ne pas déranger » et économie d'énergie"
attendre 20 ecran_montre "Essai C" || echec "les trois alarmes ne sont pas sur l'écran d'arrêt"
ecran_montre "Essai A" || echec "l'alarme A manque sur l'écran d'arrêt"
ecran_montre "Essai B" || echec "l'alarme B manque sur l'écran d'arrêt"
verrouille || echec "le téléphone n'est plus verrouillé"
conforme "les trois alarmes sont sur l'écran d'arrêt, par-dessus le verrouillage"
info "écran d'arrêt : $(textes_ecran)"
capture ecran-trois-alarmes
taper "Arrêt de Essai A"
sleep 3
sonne || echec "l'arrêt de l'alarme A a coupé les autres"
ecran_montre "Essai A" && echec "l'alarme A est restée à l'écran"
ecran_montre "Essai C" || echec "l'alarme C a disparu de l'écran"
conforme "« Arrêt » sur A : A s'arrête, B et C sonnent toujours"
capture ecran-deux-alarmes
taper "Arrêter tout"
attendre 10 ne_sonne_plus || echec "le son continue après « Arrêter tout »"
attendre 10 service_arrete || echec "la sonnerie tourne encore"
conforme "« Arrêter tout » : plus rien ne sonne"

# --- 4 ------------------------------------------------------------------------------------

etape "4. Une alarme sonne écran verrouillé et ne s'arrête pas seule ($DUREE_SONNERIE_MIN minutes)"
mettre_en_veille_profonde
lien "irrigation-ferme://minuteur?v=1&id=ci-endurance&fin=$(( $(maintenant_ms) + 30000 ))&nom=Essai%20CI&sonnerie=passerelle"
attendre 10 journal_contient "programmée : ci-endurance" || echec "alarme non programmée"
fermer_appli
verrouiller
attendre 60 sonne || echec "l'alarme n'a pas sonné"
attendre 20 ecran_arret_devant || echec "l'écran d'arrêt ne s'est pas affiché"
ecran_allume || echec "l'écran ne s'est pas allumé"
verrouille || echec "le téléphone n'est plus verrouillé"
son_coupe && echec "le son de l'alarme est coupé : $(lecteur_alarme)"
conditions_tenues
conforme "ça sonne, l'écran s'allume, l'écran d'arrêt passe devant le verrouillage"
capture ecran-arret
avec_notification=$(notifications_passerelle)
info "notifications de la passerelle pendant la sonnerie : $avec_notification"
releves_en_veille=0
for minute in $(seq 1 "$DUREE_SONNERIE_MIN"); do
  sleep 60
  sonne || echec "l'alarme s'est arrêtée seule après $minute minute(s)"
  service_en_marche || echec "la sonnerie s'est arrêtée seule après $minute minute(s)"
  veille=$(etat_veille)
  if [ "$veille" = IDLE ]; then releves_en_veille=$(( releves_en_veille + 1 )); fi
  case "$minute" in
    3)
      shell input keyevent KEYCODE_SLEEP
      info "minute $minute : sonne toujours (veille : $veille) ; écran éteint au bouton"
      ;;
    4)
      ecran_allume && echec "l'écran devait être éteint"
      shell input keyevent KEYCODE_WAKEUP
      info "minute $minute : sonne toujours, écran éteint (veille : $veille) ; écran rallumé"
      ;;
    5)
      ecran_arret_devant || echec "l'écran d'arrêt n'est pas revenu après rallumage"
      info "minute $minute : sonne toujours, écran d'arrêt revenu (veille : $veille)"
      ;;
    *) info "minute $minute : sonne toujours (veille : $veille)" ;;
  esac
done
conditions_tenues
conforme "sonne encore après $DUREE_SONNERIE_MIN minutes, écran éteint puis rallumé compris"
if [ "$releves_en_veille" -gt 0 ]; then
  conforme "Android a remis le téléphone en veille profonde pendant la sonnerie ($releves_en_veille relevés sur $DUREE_SONNERIE_MIN) : elle a continué"
else
  info "Android n'a pas remis le téléphone en veille profonde pendant la sonnerie"
fi
verrouille || echec "le téléphone n'est plus verrouillé"
taper "Arrêt de Essai CI"
attendre 10 ne_sonne_plus || echec "le son continue après « Arrêt »"
attendre 10 service_arrete || echec "la sonnerie tourne encore après « Arrêt »"
if [ "${avec_notification:-0}" -ge 1 ]; then
  [ "$(notifications_passerelle)" -eq 0 ] || echec "la notification d'alarme est restée"
fi
verrouille || echec "le téléphone a été déverrouillé"
conforme "un appui sur « Arrêt » l'arrête ; le téléphone est resté verrouillé tout du long"

recueillir
etape "Tout est conforme sur le téléphone virtuel"
