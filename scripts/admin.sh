#!/usr/bin/env bash
# Atajos del admin durante el workshop.
#   ./scripts/admin.sh total              → cuántos badges van
#   ./scripts/admin.sh airdrop G...       → regalar un badge a alguien sin laptop
#   ./scripts/admin.sh cerrar | abrir     → cerrar/abrir el mint
#   ./scripts/admin.sh uri https://...    → actualizar la URL de la metadata
set -euo pipefail
ID="${ADMIN:-clavely}"
CMD="${1:-total}"

inv() { stellar contract invoke --id poap --source-account "$ID" --network testnet -- "$@"; }

case "$CMD" in
  total)   inv total_supply ;;
  airdrop) inv airdrop --to "$2" ;;
  cerrar)  inv set_open --open false ;;
  abrir)   inv set_open --open true ;;
  uri)     inv set_uri --uri "$2" ;;
  dueño|owner) inv owner_of --token_id "$2" ;;
  *) echo "Comandos: total | airdrop <G...> | cerrar | abrir | owner <id> | uri <url>"; exit 1 ;;
esac
