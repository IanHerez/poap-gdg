// Configuración pública (se incluye en el bundle del navegador).
// Ninguno de estos valores es secreto.

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const EXPLORER = "https://stellar.expert/explorer/testnet";

/** Contrato del POAP desplegado con ./scripts/deploy.sh */
export const POAP_CONTRACT_ID = "CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ";

/**
 * Valores compartidos de testnet para Smart Account Kit
 * (fuente: github.com/stellar/smart-account-kit, demo/.env.example).
 */
// OpenZeppelin Smart Account, stellar-accounts v0.8.0
export const ACCOUNT_WASM_HASH = "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1";
// Verificador on-chain de firmas WebAuthn (secp256r1)
export const WEBAUTHN_VERIFIER_ADDRESS = "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";
// Contrato del XLM nativo (SAC) en testnet
export const NATIVE_TOKEN_CONTRACT = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

export const APP_NAME = "POAP GDG Tec CDMX";

/** Wasm de la smart wallet post-cuántica (contracts/pq-account), ya instalado en testnet. */
export const PQ_ACCOUNT_WASM_HASH = "ec1ab7b3068ac06edc2b3128daa54211bb5c8d42f41df5d8a8350642bcaffbc0";
