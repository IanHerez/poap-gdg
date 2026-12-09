#!/usr/bin/env bash
# Prepara el Codespace: target de Wasm + stellar-cli (binario precompilado, ~1 min)
set -euo pipefail

rustup target add wasm32v1-none

if ! command -v stellar >/dev/null 2>&1; then
  # cargo-binstall descarga binarios ya compilados en lugar de compilar (~15 min)
  curl -L --proto '=https' --tlsv1.2 -sSf \
    https://raw.githubusercontent.com/cargo-bins/cargo-binstall/main/install-from-binstall-release.sh | bash
  cargo binstall -y stellar-cli || cargo install --locked stellar-cli
fi

stellar --version
stellar network use testnet || true
echo "✅ Listo. Corre: stellar keys generate yo --network testnet --fund"
