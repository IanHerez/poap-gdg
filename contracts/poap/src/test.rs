#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, Address, Env, String};

const URI: &str = "https://example.com/metadata.json";

fn setup(max_supply: u32) -> (Env, Address, PoapGdgClient<'static>) {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let contract_id = env.register(
        PoapGdg,
        (
            admin.clone(),
            String::from_str(&env, "GDG Tec CDMX - Blockchain 101"),
            String::from_str(&env, "GDG101"),
            String::from_str(&env, URI),
            max_supply,
        ),
    );
    let client = PoapGdgClient::new(&env, &contract_id);
    (env, admin, client)
}

#[test]
fn constructor_guarda_config() {
    let (env, admin, client) = setup(0);
    assert_eq!(client.name(), String::from_str(&env, "GDG Tec CDMX - Blockchain 101"));
    assert_eq!(client.symbol(), String::from_str(&env, "GDG101"));
    assert_eq!(client.admin(), admin);
    assert_eq!(client.total_supply(), 0);
    assert!(client.is_open());
}

#[test]
fn mint_asigna_badge() {
    let (env, _admin, client) = setup(0);
    let ana = Address::generate(&env);
    let beto = Address::generate(&env);

    assert_eq!(client.mint(&ana), 1);
    assert_eq!(client.mint(&beto), 2);

    assert_eq!(client.owner_of(&1), ana);
    assert_eq!(client.owner_of(&2), beto);
    assert_eq!(client.badge_of(&ana), Some(1));
    assert_eq!(client.balance(&beto), 1);
    assert_eq!(client.total_supply(), 2);
    assert_eq!(client.token_uri(&1), String::from_str(&env, URI));
}

#[test]
fn mint_requiere_firma_del_asistente() {
    let (env, _admin, client) = setup(0);
    let ana = Address::generate(&env);
    client.mint(&ana);
    // La única autorización que se pidió fue la de `ana`
    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, ana);
}

#[test]
fn no_se_puede_acunar_dos_veces() {
    let (env, _admin, client) = setup(0);
    let ana = Address::generate(&env);
    client.mint(&ana);
    assert_eq!(client.try_mint(&ana), Err(Ok(Error::AlreadyMinted)));
}

#[test]
fn respeta_max_supply() {
    let (env, _admin, client) = setup(1);
    client.mint(&Address::generate(&env));
    assert_eq!(
        client.try_mint(&Address::generate(&env)),
        Err(Ok(Error::SoldOut))
    );
}

#[test]
fn mint_cerrado_pero_airdrop_funciona() {
    let (env, _admin, client) = setup(0);
    client.set_open(&false);
    let ana = Address::generate(&env);
    assert_eq!(client.try_mint(&ana), Err(Ok(Error::MintClosed)));
    assert_eq!(client.airdrop(&ana), 1);
}

#[test]
fn token_inexistente() {
    let (_env, _admin, client) = setup(0);
    assert_eq!(client.try_owner_of(&99), Err(Ok(Error::TokenNotFound)));
    assert_eq!(client.try_token_uri(&99), Err(Ok(Error::TokenNotFound)));
}

#[test]
fn sin_firma_falla() {
    let env = Env::default(); // 👈 sin mock_all_auths
    let admin = Address::generate(&env);
    let contract_id = env.register(
        PoapGdg,
        (
            admin,
            String::from_str(&env, "GDG"),
            String::from_str(&env, "GDG"),
            String::from_str(&env, URI),
            0u32,
        ),
    );
    let client = PoapGdgClient::new(&env, &contract_id);
    assert!(client.try_mint(&Address::generate(&env)).is_err());
}

// ---------------------------------------------------------------
// Permisos del admin y seguridad
// ---------------------------------------------------------------

use soroban_sdk::{
    testutils::{Events as _, MockAuth, MockAuthInvoke, storage::Persistent as _},
    IntoVal,
};

fn setup_sin_mocks() -> (Env, Address, Address, PoapGdgClient<'static>) {
    let env = Env::default();
    let admin = Address::generate(&env);
    let contract_id = env.register(
        PoapGdg,
        (
            admin.clone(),
            String::from_str(&env, "GDG"),
            String::from_str(&env, "GDG"),
            String::from_str(&env, URI),
            0u32,
        ),
    );
    let client = PoapGdgClient::new(&env, &contract_id);
    (env, admin, contract_id, client)
}

#[test]
fn airdrop_lo_firma_el_admin_no_el_asistente() {
    let (env, admin, client) = setup(0);
    let ana = Address::generate(&env);
    client.airdrop(&ana);
    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, admin);
    assert_eq!(client.owner_of(&1), ana);
}

#[test]
fn intruso_no_puede_cerrar_el_mint() {
    let (env, _admin, contract_id, client) = setup_sin_mocks();
    let intruso = Address::generate(&env);
    // El intruso firma… pero el contrato exige la firma del admin
    let res = client
        .mock_auths(&[MockAuth {
            address: &intruso,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "set_open",
                args: (false,).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_set_open(&false);
    assert!(res.is_err());
    assert!(client.is_open());
}

#[test]
fn intruso_no_puede_hacer_airdrop() {
    let (env, _admin, contract_id, client) = setup_sin_mocks();
    let intruso = Address::generate(&env);
    let res = client
        .mock_auths(&[MockAuth {
            address: &intruso,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "airdrop",
                args: (intruso.clone(),).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_airdrop(&intruso);
    assert!(res.is_err());
    assert_eq!(client.total_supply(), 0);
}

#[test]
fn nadie_puede_acunar_a_nombre_de_otro() {
    let (env, _admin, contract_id, client) = setup_sin_mocks();
    let ana = Address::generate(&env);
    let impostor = Address::generate(&env);
    // El impostor firma, pero pide el badge para `ana`
    let res = client
        .mock_auths(&[MockAuth {
            address: &impostor,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "mint",
                args: (ana.clone(),).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_mint(&ana);
    assert!(res.is_err());
    assert_eq!(client.balance(&ana), 0);
}

#[test]
fn admin_puede_reabrir_el_mint() {
    let (env, _admin, client) = setup(0);
    client.set_open(&false);
    assert!(!client.is_open());
    client.set_open(&true);
    assert!(client.is_open());
    assert_eq!(client.mint(&Address::generate(&env)), 1);
}

#[test]
fn badge_of_y_balance_sin_badge() {
    let (env, _admin, client) = setup(0);
    let nadie = Address::generate(&env);
    assert_eq!(client.badge_of(&nadie), None);
    assert_eq!(client.balance(&nadie), 0);
}

#[test]
fn max_supply_exacto() {
    let (env, _admin, client) = setup(3);
    for i in 1..=3u32 {
        assert_eq!(client.mint(&Address::generate(&env)), i);
    }
    assert_eq!(client.total_supply(), 3);
    assert_eq!(client.max_supply(), 3);
    assert_eq!(client.try_airdrop(&Address::generate(&env)), Err(Ok(Error::SoldOut)));
}

#[test]
fn mint_emite_evento() {
    let (env, _admin, client) = setup(0);
    client.mint(&Address::generate(&env));
    assert_eq!(env.events().all().events().len(), 1);
}

#[test]
fn mint_extiende_ttl() {
    let (env, _admin, client) = setup(0);
    let ana = Address::generate(&env);
    client.mint(&ana);
    env.as_contract(&client.address, || {
        let ttl = env.storage().persistent().get_ttl(&DataKey::BadgeOf(ana.clone()));
        assert!(ttl >= TTL_THRESHOLD, "ttl = {ttl}");
    });
}

#[test]
fn admin_actualiza_uri() {
    let (env, admin, client) = setup(0);
    client.mint(&Address::generate(&env));
    let nueva = String::from_str(&env, "https://clavely.github.io/poap-gdg/metadata.json");
    client.set_uri(&nueva);
    assert_eq!(env.auths()[0].0, admin);
    assert_eq!(client.token_uri(&1), nueva);
}

#[test]
fn intruso_no_puede_cambiar_uri() {
    let (env, _admin, contract_id, client) = setup_sin_mocks();
    let intruso = Address::generate(&env);
    let falsa = String::from_str(&env, "https://phishing.example");
    let res = client
        .mock_auths(&[MockAuth {
            address: &intruso,
            invoke: &MockAuthInvoke {
                contract: &contract_id,
                fn_name: "set_uri",
                args: (falsa.clone(),).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_set_uri(&falsa);
    assert!(res.is_err());
}
