#!/usr/bin/env bash
# Déploiement de l'appli sur Cloudflare, lancé par le job « Déploiement
# Cloudflare » de la CI (D-011).
#
# Le dépôt est public, son journal de CI aussi : rien de ce qui identifie le
# compte du porteur n'y est écrit. L'identifiant du compte est masqué, et toute
# adresse électronique que Wrangler afficherait (diagnostic d'un jeton refusé)
# est remplacée avant d'atteindre le journal. GitHub, lui, écrit
# l'environnement du pas avant de lancer ce script, et n'y masque que les
# secrets : l'identifiant y arrive par un secret (ci.yml, D-033). En cas d'échec, la fin de la
# sortie, ainsi filtrée, est recopiée dans une annotation d'erreur : l'API des
# contrôles la rend lisible même quand le journal ne l'est pas.
set -u

adresse='[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}'
filtres=(-e "s/${adresse}/<adresse masquée>/g")

if [ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "::add-mask::${CLOUDFLARE_ACCOUNT_ID}"
  # Un identifiant de compte Cloudflare s'écrit en 32 chiffres hexadécimaux ;
  # le masquer aussi ici ne dépend pas du seul masquage de GitHub.
  if [[ "${CLOUDFLARE_ACCOUNT_ID}" =~ ^[0-9a-fA-F]{32}$ ]]; then
    filtres+=(-e "s/${CLOUDFLARE_ACCOUNT_ID}/***/g")
  fi
else
  # Wrangler prend une variable vide pour un identifiant donné : sans elle, il
  # cherche le compte avec le jeton.
  unset CLOUDFLARE_ACCOUNT_ID
fi

journal="$(mktemp)"
trap 'rm -f "$journal"' EXIT

FORCE_COLOR=0 NO_COLOR=1 pnpm run deploy 2>&1 | sed -u -E "${filtres[@]}" | tee "$journal"
code="${PIPESTATUS[0]}"

# Une annotation tient sur une ligne : %, retour chariot et saut de ligne sont
# codés comme GitHub le demande ; les codes de couleur sont retirés.
annoter() {
  sed -E $'s/\x1b\\[[0-9;]*[A-Za-z]//g' | sed -e 's/%/%25/g' -e $'s/\r/%0D/g' | awk 'BEGIN { ORS = "%0A" } { print }'
}

if [ "$code" -ne 0 ]; then
  echo "::error title=Déploiement Cloudflare::$(tail -n 40 "$journal" | annoter)"
else
  echo "::notice title=Appli déployée::$(grep -E 'https://|Version ID' "$journal" | annoter)"
fi
exit "$code"
