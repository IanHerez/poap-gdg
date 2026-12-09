# POAP GDG Tec CDMX · Tu primer NFT en Stellar

Material del workshop **Blockchain 101** del GDG Tecnológico de Monterrey CDMX.
Teoría: Manuel Flores · Práctica: Ian Hernández ([@IanClavely](https://x.com/IanClavely))

En este repo está todo lo que usamos en el taller: una **smart wallet post-cuántica** en Soroban (Rust), un contrato que entrega un NFT de asistencia como recuerdo y la app para reclamarlo con tu huella, todo en la testnet de Stellar.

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
| [2 · Wallet post-cuántica](#nivel-2--tu-wallet-post-cuántica) | Creas una wallet con firma ML-DSA y acuñas con ella | Laptop con Node y Rust | 15 min |
| [3 · Retos](#nivel-3--retos) | Ideas para el hackathon | Ganas de construir | Para el hackathon |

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

## Nivel 2 · Tu wallet post-cuántica

Una smart wallet en Stellar controlada por una llave **ML-DSA-44** (FIPS 204), un esquema de firma diseñado para resistir computadoras cuánticas. La red la verifica de forma nativa desde el protocolo 30 ([CAP-0087](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0087.md)). Con ella acuñas el POAP del evento.

### 1. Prepara tu máquina

Necesitas Node 22+, Rust y `stellar-cli`:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32v1-none
brew install stellar-cli        # o: cargo install --locked stellar-cli
git clone https://github.com/IanHerez/poap-gdg && cd poap-gdg
```
En macOS también necesitas `xcode-select --install`. Si prefieres no instalar nada, abre un Codespace (botón verde **Code → Codespaces**): ya trae Rust, `stellar-cli` y Node.

### 2. Crea tu llave y despliega la wallet

```bash
stellar keys generate yo --network testnet --fund   # cuenta que paga el despliegue
cd pq && npm install && npm run keygen && cd ..     # llave ML-DSA-44 en pq/.llave-pq.json
./scripts/deploy-pq.sh yo                           # despliega tu wallet (contrato C...)
```

### 3. Acuña con firma post-cuántica

```bash
cd pq && npm run mint
```

Verás algo así:

```
Firma ML-DSA-44: 2420 bytes (Ed25519 usa 64) en 8 ms
Instrucciones de CPU (incluye verificar ML-DSA): 2,872,524
Badge #7 acuñado con firma post-cuántica.
```

Prueba también `ALTERAR_FIRMA=1 npm run mint` con una wallet nueva: la red rechaza la firma con `Error(Auth, InvalidAction)`.

| | Ed25519 | ML-DSA-44 |
|---|---|---|
| Llave pública | 32 bytes | 1,312 bytes |
| Firma | 64 bytes | 2,420 bytes |

El contrato está en [`contracts/pq-account/src/lib.rs`](contracts/pq-account/src/lib.rs): guarda tu llave pública y su `__check_auth` llama a `env.crypto().ml_dsa_44_verify(...)`. Tu llave privada nunca sale de `pq/.llave-pq.json`, que no se sube a git.

---

## Nivel 3 · Retos

| Dificultad | Reto | Pista |
|---|---|---|
| Medio | Agrega `burn()` al POAP para destruir tu propio badge | `require_auth` del dueño y `remove` de `Owner` y `BadgeOf` |
| Medio | Wallet híbrida: exige firma Ed25519 **y** ML-DSA | `ed25519_verify` + `ml_dsa_44_verify` en `__check_auth` |
| Difícil | Límite de gasto diario en la wallet post-cuántica | Revisa `auth_contexts` y guarda lo gastado por día |
| Difícil | Recuperación: una segunda llave que puede reemplazar la principal | Una función `rotate` que solo autoriza la llave de respaldo |
| Track Tangem | Reglas entre un agente de IA y la firma con la tarjeta | Construye sobre el MCP de Tangem: `mcp.tangem.org/mcp` |

Escribe tests en `contracts/*/src/test.rs` y corre `cargo test`.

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
├── contracts/poap/      El contrato del POAP en Rust y sus 19 tests
├── contracts/pq-account/ Smart wallet post-cuántica (ML-DSA-44) y sus tests
├── pq/                  Scripts para crear la llave ML-DSA y firmar con ella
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
