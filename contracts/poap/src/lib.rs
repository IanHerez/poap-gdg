//! # POAP GDG Tec CDMX — NFT de asistencia en Soroban
//!
//! Cada asistente puede acuñar (mint) UN badge que demuestra que estuvo en el
//! workshop "Blockchain 101". El badge es *soulbound*: no se puede transferir,
//! porque una prueba de asistencia no debería poder venderse.
//!
//! Conceptos que enseña este contrato:
//! 1. Constructor        → configuración que se fija al desplegar
//! 2. Address + auth     → `require_auth()` = "solo tú puedes firmar por ti"
//! 3. Storage            → instance (config global) vs persistent (datos por usuario)
//! 4. Errores tipados    → reglas que la blockchain hace cumplir
//! 5. Eventos            → lo que los exploradores y apps escuchan
//! 6. TTL                → en Stellar el estado "renta" espacio y hay que extenderlo
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, Env, String,
};

// ~17,280 ledgers ≈ 1 día (un ledger cada ~5 s)
const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 120 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    // --- instance storage: configuración global del contrato ---
    Admin,
    Name,
    Symbol,
    Uri,
    MaxSupply,
    TotalSupply,
    Open,
    // --- persistent storage: un registro por token / por persona ---
    Owner(u32),       // token_id -> dueño
    BadgeOf(Address), // dueño -> token_id
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyMinted = 1,
    MintClosed = 2,
    SoldOut = 3,
    TokenNotFound = 4,
}

/// Evento de cada acuñación: topics = ["mint", to], data = { token_id }
#[contractevent(topics = ["mint"])]
pub struct Mint {
    #[topic]
    pub to: Address,
    pub token_id: u32,
}

#[contract]
pub struct PoapGdg;

#[contractimpl]
impl PoapGdg {
    /// Se ejecuta UNA sola vez, al desplegar el contrato.
    /// `max_supply = 0` significa "sin límite".
    pub fn __constructor(
        env: Env,
        admin: Address,
        name: String,
        symbol: String,
        uri: String,
        max_supply: u32,
    ) {
        let s = env.storage().instance();
        s.set(&DataKey::Admin, &admin);
        s.set(&DataKey::Name, &name);
        s.set(&DataKey::Symbol, &symbol);
        s.set(&DataKey::Uri, &uri);
        s.set(&DataKey::MaxSupply, &max_supply);
        s.set(&DataKey::TotalSupply, &0u32);
        s.set(&DataKey::Open, &true);
    }

    // ------------------------------------------------------------------
    // Escritura (requieren firmar una transacción)
    // ------------------------------------------------------------------

    /// El asistente acuña su propio badge. Debe firmar la transacción.
    pub fn mint(env: Env, to: Address) -> Result<u32, Error> {
        to.require_auth(); // 👈 nadie puede acuñar a nombre de otra persona
        if !Self::is_open(env.clone()) {
            return Err(Error::MintClosed);
        }
        Self::mint_internal(&env, to)
    }

    /// El admin acuña un badge para alguien (ej. asistentes sin laptop).
    /// Funciona aunque el mint esté cerrado.
    pub fn airdrop(env: Env, to: Address) -> Result<u32, Error> {
        Self::admin(env.clone()).require_auth();
        Self::mint_internal(&env, to)
    }

    /// El admin abre o cierra el mint (ej. cerrarlo al terminar el workshop).
    pub fn set_open(env: Env, open: bool) {
        Self::admin(env.clone()).require_auth();
        env.storage().instance().set(&DataKey::Open, &open);
    }

    /// El admin actualiza la URI de la metadata (ej. al publicar en GitHub Pages).
    pub fn set_uri(env: Env, uri: String) {
        Self::admin(env.clone()).require_auth();
        env.storage().instance().set(&DataKey::Uri, &uri);
    }

    // ------------------------------------------------------------------
    // Lectura (gratis: se consultan con una simulación, sin firmar)
    // ------------------------------------------------------------------

    pub fn name(env: Env) -> String {
        env.storage().instance().get(&DataKey::Name).unwrap()
    }

    pub fn symbol(env: Env) -> String {
        env.storage().instance().get(&DataKey::Symbol).unwrap()
    }

    pub fn admin(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Admin).unwrap()
    }

    pub fn is_open(env: Env) -> bool {
        env.storage().instance().get(&DataKey::Open).unwrap_or(false)
    }

    pub fn total_supply(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::TotalSupply).unwrap_or(0)
    }

    pub fn max_supply(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::MaxSupply).unwrap_or(0)
    }

    /// ¿Quién es el dueño del badge #token_id?
    pub fn owner_of(env: Env, token_id: u32) -> Result<Address, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Owner(token_id))
            .ok_or(Error::TokenNotFound)
    }

    /// ¿Qué badge tiene esta dirección? (None si no tiene)
    pub fn badge_of(env: Env, owner: Address) -> Option<u32> {
        env.storage().persistent().get(&DataKey::BadgeOf(owner))
    }

    /// Estilo ERC-721: cuántos badges tiene (0 o 1).
    pub fn balance(env: Env, owner: Address) -> u32 {
        if env.storage().persistent().has(&DataKey::BadgeOf(owner)) {
            1
        } else {
            0
        }
    }

    /// URI de la metadata (JSON con nombre, descripción e imagen).
    /// Todos los badges comparten la misma metadata.
    pub fn token_uri(env: Env, token_id: u32) -> Result<String, Error> {
        if !env.storage().persistent().has(&DataKey::Owner(token_id)) {
            return Err(Error::TokenNotFound);
        }
        Ok(env.storage().instance().get(&DataKey::Uri).unwrap())
    }
}

impl PoapGdg {
    fn mint_internal(env: &Env, to: Address) -> Result<u32, Error> {
        let persistent = env.storage().persistent();
        let instance = env.storage().instance();

        // Regla 1: un badge por persona
        let badge_key = DataKey::BadgeOf(to.clone());
        if persistent.has(&badge_key) {
            return Err(Error::AlreadyMinted);
        }

        // Regla 2: respetar el suministro máximo (0 = ilimitado)
        let total: u32 = instance.get(&DataKey::TotalSupply).unwrap_or(0);
        let max: u32 = instance.get(&DataKey::MaxSupply).unwrap_or(0);
        if max != 0 && total >= max {
            return Err(Error::SoldOut);
        }

        // Los token_id empiezan en 1
        let token_id = total + 1;
        let owner_key = DataKey::Owner(token_id);

        persistent.set(&owner_key, &to);
        persistent.set(&badge_key, &token_id);
        instance.set(&DataKey::TotalSupply, &token_id);

        // Extender TTL para que los datos no se archiven
        persistent.extend_ttl(&owner_key, TTL_THRESHOLD, TTL_EXTEND_TO);
        persistent.extend_ttl(&badge_key, TTL_THRESHOLD, TTL_EXTEND_TO);
        instance.extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);

        Mint { to, token_id }.publish(env);
        Ok(token_id)
    }
}

// 🚫 No existe `transfer`: el badge es soulbound (intransferible).
// Reto para los asistentes: ¿cómo agregarías `burn` para que alguien
// pueda destruir su propio badge?

mod test;
