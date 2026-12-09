extern crate std;

use super::*;
use soroban_sdk::{testutils::BytesN as _, IntoVal, Vec};

// Vectores generados con @noble/post-quantum (pq/vectors.mjs).
const PK: &[u8; 1312] = include_bytes!("../test-vectors/public_key.bin");
const SIG: &[u8; 2420] = include_bytes!("../test-vectors/signature.bin");
const PAYLOAD: &[u8; 32] = include_bytes!("../test-vectors/payload.bin");

fn setup(env: &Env) -> Address {
    env.register(PqAccount, (BytesN::from_array(env, PK),))
}

use soroban_sdk::Address;

#[test]
fn guarda_la_llave_publica() {
    let env = Env::default();
    let wallet = setup(&env);
    let client = PqAccountClient::new(&env, &wallet);
    assert_eq!(client.public_key(), BytesN::from_array(&env, PK));
}

#[test]
fn acepta_una_firma_ml_dsa_valida() {
    let env = Env::default();
    let wallet = setup(&env);
    let payload = BytesN::from_array(&env, PAYLOAD);
    let sig = BytesN::<2420>::from_array(&env, SIG);
    let res = env.try_invoke_contract_check_auth::<Error>(
        &wallet,
        &payload,
        sig.into_val(&env),
        &Vec::new(&env),
    );
    assert!(res.is_ok(), "{:?}", res);
}

#[test]
fn rechaza_si_cambia_el_mensaje() {
    let env = Env::default();
    let wallet = setup(&env);
    let mut otro = *PAYLOAD;
    otro[0] ^= 1;
    let sig = BytesN::<2420>::from_array(&env, SIG);
    let res = env.try_invoke_contract_check_auth::<Error>(
        &wallet,
        &BytesN::from_array(&env, &otro),
        sig.into_val(&env),
        &Vec::new(&env),
    );
    assert!(res.is_err());
}

#[test]
fn rechaza_una_firma_alterada() {
    let env = Env::default();
    let wallet = setup(&env);
    let mut mala = *SIG;
    mala[100] ^= 0xff;
    let res = env.try_invoke_contract_check_auth::<Error>(
        &wallet,
        &BytesN::from_array(&env, PAYLOAD),
        BytesN::<2420>::from_array(&env, &mala).into_val(&env),
        &Vec::new(&env),
    );
    assert!(res.is_err());
}

#[test]
fn rechaza_la_firma_de_otra_llave() {
    let env = Env::default();
    // Wallet registrada con una llave aleatoria: la firma del vector no es suya.
    let otra: BytesN<1312> = BytesN::random(&env);
    let wallet = env.register(PqAccount, (otra,));
    let res = env.try_invoke_contract_check_auth::<Error>(
        &wallet,
        &BytesN::from_array(&env, PAYLOAD),
        BytesN::<2420>::from_array(&env, SIG).into_val(&env),
        &Vec::new(&env),
    );
    assert!(res.is_err());
}
