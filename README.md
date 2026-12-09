# 🎟️ POAP GDG Tec CDMX — NFT de asistencia en Stellar Soroban

Workshop **Blockchain 101** · GDG Tecnológico de Monterrey CDMX
Teoría: **Manuel Flores** · Práctica: **Ian Hernández (Clavely)**

Cada asistente acuña un **NFT de asistencia soulbound** (intransferible) en la testnet de Stellar.

## 🚀 Estado del despliegue (8 dic 2026)

| | |
|---|---|
| Red | Stellar **Testnet** (protocolo 30) |
| Contrato | `CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ` |
| Explorador | https://stellar.expert/explorer/testnet/contract/CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ |
| Admin (`clavely`) | `GBBNEGWTK47U5ESHJUH3S6QZRST7IGZPTPW5UQH3EWNA7QBKCGQKRCFU` |
| Toolchain | Rust 1.100.1 · soroban-sdk 30 · stellar-cli 30.0.1 |
| Tests | ✅ 19/19 unitarios · ✅ pruebas E2E en testnet |
| Badges ya acuñados | #1 y #2 (cuentas de prueba) |

> La llave del admin vive en `~/.config/stellar/identity/clavely.toml`. No la subas a GitHub.

## 🔐 Claim con passkey (sin Freighter)

**https://poap-gdg-claim.vercel.app**: los asistentes crean una smart wallet con su huella o Face ID y reclaman el NFT; el relayer de OpenZeppelin paga la comisión. El código está en [`claim/`](claim/README.md) y el QR en `docs/qr-claim.svg`. Proyector en vivo: **https://poap-gdg-claim.vercel.app/proyector?modo=proyector** (también sirve como plan B con Freighter). Metadata on-chain: https://poap-gdg-claim.vercel.app/metadata.json.

```
poap-gdg/
├── contracts/poap/src/lib.rs   ← el contrato (comentado para enseñar)
├── contracts/poap/src/test.rs  ← tests
├── docs/                       ← página para acuñar + modo proyector
├── scripts/deploy.sh           ← despliegue a testnet
├── scripts/admin.sh            ← airdrop / cerrar mint / contar
├── .devcontainer/              ← GitHub Codespaces listo para usar
└── GUIA_ASISTENTES.md          ← paso a paso para el público
```

## El contrato en 30 segundos

| Función | Quién | Qué hace |
|---|---|---|
| `__constructor(admin, name, symbol, uri, max_supply)` | al desplegar | Configura el POAP (`max_supply = 0` → ilimitado) |
| `mint(to)` | el asistente (firma) | Acuña su badge. Máximo 1 por dirección |
| `airdrop(to)` | admin | Regala un badge (ej. alguien sin laptop) |
| `set_open(bool)` | admin | Abre/cierra el mint |
| `set_uri(uri)` | admin | Cambia la URL de la metadata |
| `owner_of(id)`, `badge_of(addr)`, `balance(addr)`, `token_uri(id)`, `total_supply()`, `name()`, `symbol()` | cualquiera | Lecturas gratuitas |

Errores: `1 AlreadyMinted` · `2 MintClosed` · `3 SoldOut` · `4 TokenNotFound`
Evento: `["mint", to] → { token_id }`

---

## ✅ Checklist para hoy en la noche

### 1. Instalar herramientas en tu Mac
```bash
xcode-select --install                     # linker que necesita Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"
rustup target add wasm32v1-none
brew install stellar-cli                   # o: cargo install --locked stellar-cli
```

### 2. Correr los tests
```bash
cd poap-gdg
cargo test
```
> El código se escribió para `soroban-sdk 30`. Si testnet ya está en otro protocolo, ajusta la versión en `Cargo.toml` (la versión mayor del SDK = la versión del protocolo; puedes verla en https://lab.stellar.org).

### 3. Subir a GitHub y activar Pages
1. Crea el repo `poap-gdg` (público) y haz push.
2. Settings → Pages → Deploy from branch → `main` / carpeta `/docs`.
3. Edita `docs/metadata.json` → cambia `TU_USUARIO` en `image`.

### 4. Desplegar el contrato
```bash
./scripts/deploy.sh clavely https://TU_USUARIO.github.io/poap-gdg/metadata.json 0
```
Copia el `CONTRACT_ID` a `docs/config.js`, haz commit y push.

### 5. Probar todo de punta a punta
- [ ] Abre la página de Pages, conecta Freighter en **Testnet** y acuña un badge con una cuenta nueva.
- [ ] Abre `.../?modo=proyector` y confirma que el badge aparece solo.
- [ ] Intenta acuñar dos veces → debe decir "Ya tienes tu badge".
- [ ] `./scripts/admin.sh airdrop G...` con otra cuenta.
- [ ] **Abre un Codespace desde cero** y cronometra cuánto tarda `setup.sh`. Si tarda mucho, activa *Prebuilds* (Settings → Codespaces).
- [ ] Genera un QR con la URL de Pages para la diapositiva.

### Plan B
- Si falla el wifi del Tec, usa tu hotspot para la demo en vivo y ten grabado un video de 1 min del flujo completo.
- Si Freighter le falla a alguien, usa `./scripts/admin.sh airdrop <su dirección G...>`.
- Si se cae la página, los asistentes del nivel 2 pueden acuñar desde la CLI (ver guía).

---

## 🗓️ Guion sugerido (~70 min)

| Min | Bloque | Qué decir / hacer |
|---|---|---|
| 0–5 | Puente | "Manuel nos contó *por qué* existe blockchain; ahora vamos a escribir en una." |
| 5–15 | Wallet | Freighter → Testnet → copiar dirección → explicar llave pública vs privada |
| 15–25 | **Momento wow** | QR → todos acuñan → proyector con `?modo=proyector` mostrando los badges en vivo |
| 25–40 | El código | Recorrer `lib.rs`: constructor, `require_auth`, storage, errores, evento, TTL. Abrir la tx en stellar.expert |
| 40–60 | Manos al código | Codespace → `cargo test` → modificar → desplegar **su propio** POAP |
| 60–70 | Cierre | Q&A, retos para casa, recursos |

### Retos para el nivel 2/3
1. 🟢 Cambia el nombre y símbolo y despliega tu propio POAP.
2. 🟡 Agrega `burn(owner)` para que alguien pueda destruir su badge (pista: `require_auth` + `remove`).
3. 🟡 Agrega un `max_supply` y prueba el error `SoldOut` en un test.
4. 🔴 Agrega una ventana de tiempo: solo se puede acuñar entre dos timestamps (`env.ledger().timestamp()`).
5. 🔴 Agrega un "código secreto" que se dice en voz alta: guarda su hash con `env.crypto().sha256(...)` y verifícalo en `mint`.

### Recursos
- Docs: https://developers.stellar.org/docs/build/smart-contracts/getting-started
- Stellar Lab: https://lab.stellar.org
- Explorador: https://stellar.expert/explorer/testnet
- OpenZeppelin Stellar Contracts (NFT, tokens auditados): https://developers.stellar.org/docs/tools/openzeppelin-contracts
