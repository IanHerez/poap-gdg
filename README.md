# POAP GDG Tec CDMX · Tu primer NFT en Stellar

Material del workshop **Blockchain 101** del GDG Tecnológico de Monterrey CDMX.
Teoría: Manuel Flores · Práctica: Ian Hernández ([@IanClavely](https://x.com/IanClavely))

En este repo está todo lo que usamos en el taller: un contrato inteligente en **Soroban** (Rust) que entrega un NFT de asistencia, la app para reclamarlo con tu huella y los comandos para que despliegues tu propia versión en la testnet de Stellar.

<table>
<tr>
<td align="center"><img src="docs/qr-claim.svg" width="200" alt="QR para reclamar el NFT"><br><b>Reclama tu NFT</b><br><a href="https://poap-gdg-claim.vercel.app">poap-gdg-claim.vercel.app</a></td>
<td align="center"><img src="docs/qr-repo.svg" width="200" alt="QR de este repositorio"><br><b>Este repositorio</b><br><a href="https://github.com/IanHerez/poap-gdg">github.com/IanHerez/poap-gdg</a></td>
</tr>
</table>

## Elige tu nivel

| Nivel | Qué haces | Necesitas | Tiempo |
|---|---|---|---|
| [1 · Reclama tu NFT](#nivel-1--reclama-tu-nft) | Creas una wallet con tu huella y acuñas tu badge | Tu celular | 2 min |
| [2 · Tu propio POAP](#nivel-2--despliega-tu-propio-poap) | Compilas y despliegas el contrato | Cuenta de GitHub y laptop | 25 min |
| [3 · Retos](#nivel-3--retos) | Modificas el contrato y escribes tests | Haber hecho el nivel 2 | Para casa |

No necesitas saber programar para el nivel 1.

---

## Nivel 1 · Reclama tu NFT

1. Escanea el QR de arriba o abre **[poap-gdg-claim.vercel.app](https://poap-gdg-claim.vercel.app)**.
2. Escribe tu nombre y toca **Crear mi wallet con passkey**.
3. Confirma con tu huella, Face ID o el PIN de tu dispositivo.
4. Toca **Reclamar mi NFT** y confirma otra vez.
5. Busca tu número en la pantalla del proyector.

No instalas nada, no hay frase secreta y no pagas comisiones: un *relayer* las paga por ti.
Si cambias de navegador, entra con **Ya tengo wallet · Entrar**.

<details>
<summary><b>¿Qué pasó cuando tocaste «Reclamar»?</b></summary>

1. La app arma la llamada `mint(tu wallet)` al contrato.
2. Un nodo RPC de Stellar la **simula** y dice qué firma hace falta.
3. Tu **passkey** firma. La llave privada nunca sale de tu dispositivo.
4. Nuestro servidor (`/api/send`) revisa que solo sea un `mint` de este contrato.
5. El **relayer de OpenZeppelin** arma la transacción y paga la comisión.
6. Tu smart wallet valida la firma y los **validadores** llegan a consenso.
7. En unos 5 segundos queda escrita en el **ledger**: el badge es tuyo.
8. El proyector lee el evento `mint` y muestra tu badge.

Tu wallet es un contrato (empieza con `C…`) controlado por tu passkey. Puedes verla, junto con tu transacción, en [stellar.expert](https://stellar.expert/explorer/testnet).
</details>

<details>
<summary><b>Alternativa con la extensión Freighter</b></summary>

1. Instala [Freighter](https://www.freighter.app) en Chrome, Brave o Firefox y crea una wallet. Guarda tu frase secreta y no se la compartas a nadie.
2. En Freighter: **Settings → Network → Testnet**. Es el error más común.
3. Abre [poap-gdg-claim.vercel.app/proyector](https://poap-gdg-claim.vercel.app/proyector), toca **Conectar Freighter** y luego **Acuñar mi badge**.
</details>

---

## Nivel 2 · Despliega tu propio POAP

### 1. Abre un Codespace

En esta página: botón verde **Code → Codespaces → Create codespace on main**.
Se instalan Rust y `stellar-cli` solos (uno o dos minutos). Cuando la terminal diga `✅ Listo`, sigue.

<details>
<summary>¿Prefieres tu propia máquina?</summary>

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32v1-none
brew install stellar-cli        # o: cargo install --locked stellar-cli
git clone https://github.com/IanHerez/poap-gdg && cd poap-gdg
```
En macOS también necesitas `xcode-select --install`.
</details>

### 2. Corre los tests

```bash
cargo test
```
Debes ver `19 passed`.

### 3. Crea tu identidad, compila y despliega

```bash
# Tu identidad en testnet, con XLM de prueba de Friendbot
stellar keys generate yo --network testnet --fund

# Compila el contrato a WebAssembly
stellar contract build

# Despliega TU POAP (cambia el nombre y el símbolo)
stellar contract deploy \
  --wasm target/wasm32v1-none/release/poap_gdg.wasm \
  --source-account yo --network testnet --alias mipoap \
  -- \
  --admin yo --name "POAP de Ana" --symbol "ANA" \
  --uri "https://example.com/metadata.json" --max_supply 10
```

### 4. Acuña y consulta

```bash
stellar contract invoke --id mipoap --source-account yo --network testnet -- mint --to yo
stellar contract invoke --id mipoap --source-account yo --network testnet -- total_supply
stellar contract invoke --id mipoap --source-account yo --network testnet -- owner_of --token_id 1
```

Intenta acuñar dos veces. ¿Qué error sale? Búscalo en [`contracts/poap/src/lib.rs`](contracts/poap/src/lib.rs).

También puedes acuñar en el POAP oficial del evento desde la terminal:

```bash
stellar contract invoke --id CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ \
  --source-account yo --network testnet -- mint --to yo
```

---

## Nivel 3 · Retos

Escribe un test para cada uno en [`contracts/poap/src/test.rs`](contracts/poap/src/test.rs) y corre `cargo test`.

| Dificultad | Reto | Pista |
|---|---|---|
| Fácil | Cambia el nombre y el símbolo y despliega tu propio POAP | Nivel 2 |
| Medio | Agrega `burn()` para destruir tu propio badge | `require_auth` del dueño y `remove` de `Owner` y `BadgeOf` |
| Medio | Escribe un test que provoque el error `SoldOut` | Usa un `max_supply` pequeño |
| Difícil | Que solo se pueda acuñar durante el evento | `env.ledger().timestamp()` |
| Difícil | Pedir un código secreto dicho en voz alta | Guarda su hash con `env.crypto().sha256(...)` |

---

## El contrato en un minuto

Archivo: [`contracts/poap/src/lib.rs`](contracts/poap/src/lib.rs), unas 200 líneas comentadas en español.

| Función | Quién la llama | Qué hace |
|---|---|---|
| `__constructor(admin, name, symbol, uri, max_supply)` | Al desplegar | Configura el POAP (`max_supply = 0` es ilimitado) |
| `mint(to)` | El asistente, con su firma | Acuña su badge. Uno por dirección |
| `airdrop(to)` | El admin | Regala un badge a quien no pudo acuñar |
| `set_open(bool)`, `set_uri(uri)` | El admin | Abre o cierra el mint, cambia la metadata |
| `owner_of`, `badge_of`, `balance`, `token_uri`, `total_supply`, `name`, `symbol` | Cualquiera | Lecturas gratuitas |

- **Errores:** `#1 AlreadyMinted` · `#2 MintClosed` · `#3 SoldOut` · `#4 TokenNotFound`
- **Evento:** `["mint", to] → { token_id }`
- **Soulbound:** no existe `transfer`. El badge queda ligado a quien asistió.

Contrato del evento en testnet: [`CCZHFUXQ…4YWQ`](https://stellar.expert/explorer/testnet/contract/CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ)

## Qué hay en este repo

```
poap-gdg/
├── contracts/poap/      El contrato en Rust y sus 19 tests
├── claim/               App web para reclamar con passkey (Vite + TypeScript, en Vercel)
│   ├── src/             Wallet con passkey y llamada a mint
│   ├── api/             Servidor que patrocina la comisión vía el relayer
│   └── public/proyector Pantalla en vivo con los badges acuñados
├── docs/                Página alternativa con Freighter y los códigos QR
├── scripts/             Despliegue y comandos del admin
├── .devcontainer/       Configuración del Codespace
└── PRESENTADOR.md       Notas para quien da el taller
```

Detalles técnicos de la app de reclamo en [`claim/README.md`](claim/README.md).

## Para seguir aprendiendo

- [developers.stellar.org](https://developers.stellar.org/docs/build/smart-contracts/getting-started): guías de Soroban
- [lab.stellar.org](https://lab.stellar.org): crea cuentas e invoca contratos desde el navegador
- [stellar.expert](https://stellar.expert/explorer/testnet): explorador de bloques
- [OpenZeppelin Stellar Contracts](https://developers.stellar.org/docs/tools/openzeppelin-contracts): tokens y NFTs auditados para producción

¿Dudas o construiste algo? Escríbeme en X o Instagram: **@IanClavely**.
