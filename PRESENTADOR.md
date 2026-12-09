# Notas para el presentador

Para quien da el taller. Si eres asistente, ve al [README](README.md).

## Estado del despliegue

| | |
|---|---|
| Red | Stellar Testnet (protocolo 30) |
| Contrato | `CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ` (alias local `poap`) |
| Admin | identidad `clavely` · `GBBNEGWTK47U5ESHJUH3S6QZRST7IGZPTPW5UQH3EWNA7QBKCGQKRCFU` |
| App de reclamo | https://poap-gdg-claim.vercel.app |
| Proyector | https://poap-gdg-claim.vercel.app/proyector?modo=proyector |
| Metadata | https://poap-gdg-claim.vercel.app/metadata.json |
| Toolchain | Rust 1.100 · soroban-sdk 30 · stellar-cli 30.0.1 |

La llave del admin vive en `~/.config/stellar/identity/clavely.toml` y la API key del relayer en `claim/.env.local` y en las variables de Vercel. Ninguna se sube a GitHub.

## Antes del taller

- [ ] El repo es **público** (el QR y los Codespaces no funcionan si es privado).
- [ ] Reclamar un NFT de punta a punta desde tu celular con passkey.
- [ ] Abrir el proyector y ver aparecer el badge.
- [ ] Demo post-cuántica lista: `cd pq && npm run keygen -- --force && cd .. && ./scripts/deploy-pq.sh pq-demo`. Cada wallet acuña un solo POAP, así que crea una nueva antes de subir.
- [ ] Plan B de la demo abierto en el navegador: la transacción del badge #6 (ver abajo).
- [ ] Hotspot listo por si falla el wifi.

## Durante el taller

```bash
./scripts/admin.sh total              # cuántos badges van
./scripts/admin.sh airdrop <G… o C…>  # regalar un badge a quien no pudo acuñar
./scripts/admin.sh owner 5            # dueño del badge #5
./scripts/admin.sh cerrar             # cerrar el mint al final (abrir para reabrir)
./scripts/admin.sh uri <url>          # cambiar la metadata
```

## Plan B

| Si falla… | Haz esto |
|---|---|
| El passkey en el celular de alguien | Freighter en `/proyector` sin `?modo=proyector`, o airdrop |
| El relayer o Vercel | Airdrop desde tu terminal |
| El wifi del Tec | Hotspot; la app funciona con datos móviles |
| La demo post-cuántica | Mostrar la transacción ya hecha: https://stellar.expert/explorer/testnet/tx/10f83389db94c18478d75ff4c34dc7f44795a213b5ebed06955dd7e5598d4f44 |

## Guion (40 min)

| Min | Bloque | Diapositivas |
|---|---|---|
| 0–3 | Presentación | Portada, quién soy, agenda |
| 3–11 | Generaciones y usos | Generaciones, cifras, México, por qué Stellar |
| 11–21 | Smart wallets | Cuenta vs contrato, firmantes, agentes de IA y MCP de Tangem |
| 21–28 | NFT de recuerdo | QR → todos reclaman con passkey → flujo end-to-end |
| 28–37 | Post-cuántica | Amenaza, tamaños, CAP-0087, demo en vivo |
| 37–40 | Cierre | Salarios, redes y preguntas |

## Wallet post-cuántica (demo)

| | |
|---|---|
| Contrato | `contracts/pq-account` · ML-DSA-44 vía `ml_dsa_44_verify` (CAP-0087, protocolo 30) |
| Wallet de prueba | `CAM52S6SX6YDVIVEIZFCW4MCQ2SHCRG2SH6HSWHF7NVBVQILRRHNOQPE` (ya tiene el badge #6) |
| Identidad que paga | `pq-demo` |
| Tx de referencia | badge #6 · 2,872,879 instrucciones · sobre de 3,288 bytes |

```bash
cd pq && npm run keygen -- --force   # llave nueva
cd .. && ./scripts/deploy-pq.sh pq-demo
cd pq && npm run mint                # en vivo
ALTERAR_FIRMA=1 npm run mint         # solo con una wallet que aún no acuña: debe fallar
```

## Volver a desplegar

```bash
./scripts/deploy.sh clavely https://poap-gdg-claim.vercel.app/metadata.json 0
```
Después actualiza el `CONTRACT_ID` en `claim/src/config.ts`, `claim/public/proyector/config.js` y `docs/config.js`, y despliega la app (ver [`claim/README.md`](claim/README.md)).

## Charla web (reemplaza el deck)

URL: **https://poap-gdg-claim.vercel.app/charla** · navega con ↑ ↓ / espacio.

> **Prioridad: Tangem.** El QR `join.tangem.com/MsTz/6d72kc9w` aparece en la portada (1), en las secciones 9, 10 y 19, y en el botón amarillo «Obtén tu Tangem» de todas las demás. **Tecla `T`**: muestra el QR en pantalla completa en cualquier momento (Esc para cerrar).

| Min | # | Acto · sección | Qué haces en vivo |
|---|---|---|---|
| 0–3 | 1–3 | Portada (QR Tangem), quién soy, agenda | Invita a escanear desde el inicio |
| 3–8 | 4 | **01 Blockchain 101** · generaciones | Cierra con: «quien tiene la llave controla los fondos» |
| 8–15 | 5 | **02 Firmas** · qué es una firma | «Firmar» → «Cambiar una letra» → ✗ |
| | 6 | · qué es una llave | «Módulo 97» → «Calcular k · G» → «Adivinar k a ciegas» |
| 15–23 | 7 | **03 Tangem** · dónde vive tu llave | Chip vs. papel; animación de la tarjeta |
| | 8 | · qué es Tangem | 0 de 6M hackeadas, EAL6+, sin frase, NFC, 100+ redes |
| | 9 | · cómo empiezas | 4 pasos |
| | 10 | · obtén tu wallet (QR grande) | **Pausa: que todos escaneen.** Menciona el NFT |
| 23–29 | 11 | **04 Smart wallets** · cuentas programables | La tarjeta como firmante + reglas en contrato |
| | 12 | · agentes de IA y MCP | Track Tangem del hackathon |
| 29–36 | 13 | **05 Romper firmas** · RSA | 64 → 96 bits; gráfica hasta 2048 |
| | 14 | · ECDSA con k repetido (PS3) | Botón 1 → botón 2: llave robada. Remata con el hardware auditado |
| | 15 | · Shor | Afecta a toda la industria; la respuesta son nuevas firmas |
| 36–40 | 16 | **06 Post-cuántica** · tamaños | — |
| | 17 | · ML-DSA en vivo | Crear llave → firmar → alterar un bit |
| | 18 | · wallet PQ en Stellar | Desplegar y acuñar (~20 s); firma alterada; exportar llave |
| 40 | 19 | Cierre con QR de Tangem | Termina con el QR en pantalla |

Cada clic en la sección 18 crea una wallet nueva y acuña un badge en el POAP del evento (cuenta en el contador).
La llave exportada (`.llave-pq.json`) se copia a `pq/` y funciona con `npm run mint`.
Prueba E2E desde terminal: `cd claim && node --experimental-strip-types scripts/test-pq-chain.ts [--tamper]`.
