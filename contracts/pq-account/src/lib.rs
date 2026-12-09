//! # Smart wallet post-cuántica
//!
//! Una cuenta de Stellar que es un contrato. En lugar de una llave Ed25519,
//! la controla una llave **ML-DSA-44** (FIPS 204, antes CRYSTALS-Dilithium),
//! un esquema de firma diseñado para resistir computadoras cuánticas.
//!
//! Cómo funciona:
//! 1. Al desplegar, guardamos la llave pública ML-DSA (1,312 bytes).
//! 2. Cuando otro contrato llama `wallet.require_auth()` (por ejemplo
//!    `POAP.mint(wallet)`), la red invoca `__check_auth` de esta wallet.
//! 3. `__check_auth` verifica la firma ML-DSA (2,420 bytes) sobre el hash de la
//!    autorización con la función nativa del protocolo 30 (CAP-0087).
//!
//! Es un ejemplo educativo para testnet: autoriza cualquier llamada que esté
//! bien firmada. Una wallet real agregaría límites, varias llaves o firmas
//! híbridas (Ed25519 + ML-DSA).
#![no_std]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    Bytes, BytesN, Env, Vec,
};

/// Tamaños exactos de ML-DSA-44 según FIPS 204.
pub const PUBLIC_KEY_LEN: u32 = 1312;
pub const SIGNATURE_LEN: u32 = 2420;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 120 * DAY_IN_LEDGERS;

#[contracttype]
enum DataKey {
    PublicKey,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 1,
}

#[contract]
pub struct PqAccount;

#[contractimpl]
impl PqAccount {
    /// Se ejecuta una sola vez al desplegar: registra la llave pública ML-DSA-44.
    pub fn __constructor(env: Env, public_key: BytesN<1312>) {
        env.storage().instance().set(&DataKey::PublicKey, &public_key);
        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    }

    /// La llave pública que controla esta wallet.
    pub fn public_key(env: Env) -> Result<BytesN<1312>, Error> {
        env.storage()
            .instance()
            .get(&DataKey::PublicKey)
            .ok_or(Error::NotInitialized)
    }
}

#[contractimpl]
impl CustomAccountInterface for PqAccount {
    type Signature = BytesN<2420>;
    type Error = Error;

    /// La red llama esta función cada vez que alguien pide `require_auth()`
    /// de esta wallet. Si la firma no es válida, la verificación hace panic
    /// y toda la transacción se revierte.
    fn __check_auth(
        env: Env,
        signature_payload: Hash<32>,
        signature: BytesN<2420>,
        _auth_contexts: Vec<Context>,
    ) -> Result<(), Error> {
        let public_key: BytesN<1312> = env
            .storage()
            .instance()
            .get(&DataKey::PublicKey)
            .ok_or(Error::NotInitialized)?;

        let message: Bytes = signature_payload.to_bytes().into();
        env.crypto()
            .ml_dsa_44_verify(&public_key, &message, &signature, &Bytes::new(&env));

        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
        Ok(())
    }
}

#[cfg(test)]
mod test;
