#!/usr/bin/env bash
# Despliega el POAP a testnet.
# Uso: ./scripts/deploy.sh [identidad] [uri_metadata] [max_supply]
#   ./scripts/deploy.sh clavely https://TU_USUARIO.github.io/poap-gdg/metadata.json 0
set -euo pipefail

ID="${1:-clavely}"
URI="${2:-https://example.com/metadata.json}"
MAX="${3:-0}"

cd "$(dirname "$0")/.."

# 1. Identidad fondeada con Friendbot (si ya existe, solo se reutiliza)
stellar keys generate "$ID" --network testnet --fund 2>/dev/null || true
echo "Admin: $(stellar keys address "$ID")"

# 2. Compilar a Wasm
stellar contract build

# 3. Desplegar ejecutando el constructor
CONTRACT_ID=$(stellar contract deploy \
  --wasm target/wasm32v1-none/release/poap_gdg.wasm \
  --source-account "$ID" \
  --network testnet \
  --alias poap \
  -- \
  --admin "$ID" \
  --name "GDG Tec CDMX - Blockchain 101" \
  --symbol "GDG101" \
  --uri "$URI" \
  --max_supply "$MAX")

echo ""
echo "✅ Contrato desplegado: $CONTRACT_ID"
echo "🔎 https://stellar.expert/explorer/testnet/contract/$CONTRACT_ID"
echo ""
echo "Pega este ID en docs/config.js (CONTRACT_ID) y genera el QR."
