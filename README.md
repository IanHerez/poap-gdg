# POAP GDG Tec CDMX · Tu primer NFT en Stellar

Material del workshop **Blockchain 101** del GDG Tecnológico de Monterrey CDMX.
Teoría: Manuel Flores · Práctica: Ian Hernández ([@IanClavely](https://x.com/IanClavely))

En este repo está todo lo que usamos en el taller: una **smart wallet post-cuántica** en Soroban (Rust), un contrato que entrega un NFT de asistencia como recuerdo y la app para reclamarlo con tu huella, todo en la testnet de Stellar.

<table>
<tr>
<td align="center"><a href="https://join.tangem.com/MsTz/6d72kc9w"><img src="docs/qr-tangem.svg" width="220" alt="QR para obtener tu Tangem Wallet"></a><br><b>Obtén tu Tangem Wallet</b><br><a href="https://join.tangem.com/MsTz/6d72kc9w">join.tangem.com/MsTz/6d72kc9w</a></td>
<td align="center"><img src="docs/qr-claim.svg" width="160" alt="QR para reclamar el NFT"><br><b>Reclama tu NFT</b><br><a href="https://poap-gdg-claim.vercel.app">poap-gdg-claim.vercel.app</a></td>
<td align="center"><img src="docs/qr-repo.svg" width="160" alt="QR de este repositorio"><br><b>Este repositorio</b><br><a href="https://github.com/IanHerez/poap-gdg">github.com/IanHerez/poap-gdg</a></td>
</tr>
</table>

## Tangem Wallet: tu llave en una tarjeta

Este taller es posible gracias a **[Tangem](https://join.tangem.com/MsTz/6d72kc9w)**. Tangem es una hardware wallet del tamaño de una tarjeta:

- **Sin frase secreta.** La llave privada nace dentro del chip y nunca sale de él. Tu respaldo son 2 o 3 tarjetas con la misma wallet.
- **Chip certificado EAL6+**, desarrollado con Samsung Semiconductors. Firmware revisado por Kudelski Security y Riscure.
- **Firmas acercando la tarjeta a tu teléfono por NFC.** Sin batería, sin cables.
- **Más de 100 redes y 20,000 activos**, incluida Stellar.

👉 **[Consigue tu Tangem Wallet aquí](https://join.tangem.com/MsTz/6d72kc9w)** y úsala en el **track Tangem del hackathon** con el [MCP de Tangem](https://mcp.tangem.org/mcp): un agente de IA prepara la transacción y tú la apruebas tocando la tarjeta.

<sub>Datos de tangem.com, diciembre 2026.</sub>

## Elige tu nivel

| Nivel | Qué haces | Necesitas | Tiempo |
|---|---|---|---|
| [0 · Tangem](#tangem-wallet-tu-llave-en-una-tarjeta) | Consigues tu hardware wallet | Escanear el QR | 1 min |
| [1 · Reclama tu NFT](#nivel-1--reclama-tu-nft) | Creas una wallet con tu huella y acuñas tu badge | Tu celular | 2 min |
| [2 · Wallet post-cuántica](#nivel-2--tu-wallet-post-cuántica) | Creas una wallet con firma ML-DSA y acuñas con ella | Laptop con Node (macOS o Windows) | 10 min |
| [3 · Retos](#nivel-3--retos) | Modificas los contratos en Rust | Rust y `stellar-cli` | Para el hackathon |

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

**Solo necesitas Node 22 o superior.** El contrato de la wallet ya está instalado en testnet, así que no hace falta Rust para este nivel.

### 1. Instala Node y descarga el repo

<table>
<tr><th width="50%">macOS</th><th width="50%">Windows</th></tr>
<tr valign="top"><td>

Abre **Terminal** (⌘ + Espacio, escribe «Terminal»).

Instala Node desde [nodejs.org](https://nodejs.org) (botón **LTS**, el `.pkg`) o con Homebrew:

```bash
brew install node
```

Descarga el repo:

```bash
git clone https://github.com/IanHerez/poap-gdg
cd poap-gdg/pq
```

Si macOS te pide instalar las *Command Line Tools* al usar `git`, acepta y repite el comando.

</td><td>

Abre **PowerShell** (tecla Windows, escribe «PowerShell»).

Instala Node desde [nodejs.org](https://nodejs.org) (botón **LTS**, el `.msi`) o con winget:

```powershell
winget install OpenJS.NodeJS.LTS
```

Cierra y vuelve a abrir PowerShell. Descarga el repo:

```powershell
git clone https://github.com/IanHerez/poap-gdg
cd poap-gdg\pq
```

¿No tienes `git`? Usa **Code → Download ZIP** en GitHub, descomprímelo y entra a la carpeta `pq` con `cd`.

</td></tr>
</table>

Comprueba que quedó instalado con `node -v`: debe decir `v22` o más.

> **Windows:** si PowerShell dice que «la ejecución de scripts está deshabilitada» al usar `npm`, corre una vez
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y confirma con `S`.

### 2. Crea tu llave, despliega tu wallet y acuña

Los mismos comandos en macOS y Windows, dentro de la carpeta `pq`:

```bash
npm install          # descarga las librerías (una sola vez)
npm run keygen       # crea tu llave ML-DSA-44 en pq/.llave-pq.json
npm run deploy       # despliega tu smart wallet (contrato C...) en testnet
npm run mint         # acuña tu badge firmando con ML-DSA-44
```

Verás algo así:

```
Wallet post-cuántica: CAEI5XR4…UVIV
Firma ML-DSA-44: 2420 bytes (Ed25519 usa 64) en 8 ms
Instrucciones de CPU (incluye verificar ML-DSA): 2,872,879
Badge #12 acuñado con firma post-cuántica.
```

### 3. Intenta engañar a la red

Crea otra wallet y manda una firma con un byte alterado:

```bash
npm run keygen -- --force
npm run deploy
npm run mint -- --alterar
```

La red la rechaza: `__check_auth` responde `Error(Auth, InvalidAction)`.

| | Ed25519 | ML-DSA-44 |
|---|---|---|
| Llave pública | 32 bytes | 1,312 bytes |
| Firma | 64 bytes | 2,420 bytes |

El contrato está en [`contracts/pq-account/src/lib.rs`](contracts/pq-account/src/lib.rs): guarda tu llave pública y su `__check_auth` llama a `env.crypto().ml_dsa_44_verify(...)`. Tu llave privada nunca sale de `pq/.llave-pq.json`, que no se sube a git.

<details>
<summary><b>Problemas comunes</b></summary>

| Mensaje | Solución |
|---|---|
| `npm: command not found` / `npm no se reconoce` | Node no quedó en el PATH: cierra y abre la terminal, o reinstala desde nodejs.org |
| `Ya existe pq/.llave-pq.json` | Ya tienes llave. Para una nueva: `npm run keygen -- --force` |
| `Esta wallet ya tiene su badge` | Es un POAP por dirección. Crea otra wallet: `npm run keygen -- --force` y `npm run deploy` |
| `Friendbot no respondió` | El faucet de testnet está saturado: espera unos segundos y repite |
| `Cannot find package` | Te faltó `npm install` dentro de la carpeta `pq` |

</details>

---

## Nivel 3 · Retos

| Dificultad | Reto | Pista |
|---|---|---|
| Medio | Agrega `burn()` al POAP para destruir tu propio badge | `require_auth` del dueño y `remove` de `Owner` y `BadgeOf` |
| Medio | Wallet híbrida: exige firma Ed25519 **y** ML-DSA | `ed25519_verify` + `ml_dsa_44_verify` en `__check_auth` |
| Difícil | Límite de gasto diario en la wallet post-cuántica | Revisa `auth_contexts` y guarda lo gastado por día |
| Difícil | Recuperación: una segunda llave que puede reemplazar la principal | Una función `rotate` que solo autoriza la llave de respaldo |
| **Track Tangem** | Reglas entre un agente de IA y la firma con la tarjeta: límites, direcciones permitidas, alertas | Construye sobre el MCP de Tangem (`mcp.tangem.org/mcp`). [Consigue tu tarjeta](https://join.tangem.com/MsTz/6d72kc9w) |

Escribe tests en `contracts/*/src/test.rs` y corre `cargo test`.

### Herramientas para los retos

<table>
<tr><th width="50%">macOS</th><th width="50%">Windows</th></tr>
<tr valign="top"><td>

```bash
xcode-select --install
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32v1-none
brew install stellar-cli
```

</td><td>

1. Instala [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) con **Desarrollo para el escritorio con C++**.
2. Descarga y corre [rustup-init.exe](https://rustup.rs).
3. En una PowerShell nueva:

```powershell
rustup target add wasm32v1-none
winget install --id Stellar.StellarCLI
```

¿Prefieres Linux? `wsl --install` y sigue los pasos de macOS sin `xcode-select` ni `brew` (usa `cargo install --locked stellar-cli`).

</td></tr>
</table>

Prueba que todo funciona con `cargo test` en la raíz del repo y `stellar --version`.

Para desplegar tu propia versión de la wallet: `stellar contract build --package pq-account` y despliega `target/wasm32v1-none/release/pq_account.wasm` con `stellar contract deploy`.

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
├── pq/                  Scripts de Node: crear la llave ML-DSA, desplegar la wallet y acuñar
├── claim/               App web para reclamar con passkey (Vite + TypeScript, en Vercel)
│   ├── src/             Wallet con passkey y llamada a mint
│   ├── api/             Servidor que patrocina la comisión vía el relayer
│   └── public/proyector Pantalla en vivo con los badges acuñados
├── docs/                Página alternativa con Freighter y los códigos QR
├── scripts/             Despliegue y comandos del admin
└── PRESENTADOR.md       Notas para quien da el taller
```

Detalles técnicos de la app de reclamo en [`claim/README.md`](claim/README.md).

## Para seguir aprendiendo

- [developers.stellar.org](https://developers.stellar.org/docs/build/smart-contracts/getting-started): guías de Soroban
- [lab.stellar.org](https://lab.stellar.org): crea cuentas e invoca contratos desde el navegador
- [stellar.expert](https://stellar.expert/explorer/testnet): explorador de bloques
- [OpenZeppelin Stellar Contracts](https://developers.stellar.org/docs/tools/openzeppelin-contracts): tokens y NFTs auditados para producción

¿Dudas o construiste algo? Escríbeme en X o Instagram: **@IanClavely**.

**[Obtén tu Tangem Wallet → join.tangem.com/MsTz/6d72kc9w](https://join.tangem.com/MsTz/6d72kc9w)**
