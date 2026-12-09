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
- [ ] Abrir un Codespace desde cero y cronometrar `setup.sh`. Si tarda, activa Prebuilds (Settings → Codespaces).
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
| El Codespace | Seguir el código en la pantalla; el nivel 2 se puede hacer en casa |

## Guion sugerido (~70 min)

| Min | Bloque | Qué hacer |
|---|---|---|
| 0–5 | Presentación | Quién eres y puente con la parte de Manuel |
| 5–20 | Wallet y badge | QR → todos reclaman → proyector en vivo → flujo end-to-end |
| 20–35 | El contrato | Recorrer `mint` en `lib.rs` y la decisión soulbound |
| 35–55 | Manos al código | Codespace → `cargo test` → desplegar su propio POAP |
| 55–70 | Cierre | Historia, adopción, salarios y preguntas |

## Volver a desplegar

```bash
./scripts/deploy.sh clavely https://poap-gdg-claim.vercel.app/metadata.json 0
```
Después actualiza el `CONTRACT_ID` en `claim/src/config.ts`, `claim/public/proyector/config.js` y `docs/config.js`, y despliega la app (ver [`claim/README.md`](claim/README.md)).
