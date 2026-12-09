#!/usr/bin/env bash
# Despliega tu smart wallet post-cuántica (ML-DSA-44) en testnet.
# Uso: ./scripts/deploy-pq.sh [identidad_que_paga]
#   Antes: cd pq && npm install && npm run keygen
set -euo pipefail
ID="${1:-yo}"
cd "$(dirname "$0")/.."

PK=$(node -p 'require("./pq/.llave-pq.json").publicKey')
stellar contract build --package pq-account >/dev/null
stellar contract deploy \
  --wasm target/wasm32v1-none/release/pq_account.wasm \
  --source-account "$ID" --network testnet --alias pqwallet \
  -- --public_key "$PK"
