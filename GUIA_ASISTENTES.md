# 🎟️ Guía del asistente · Blockchain 101 · GDG Tec CDMX

## Nivel 1 · Reclama tu NFT con tu huella (2 min, desde el celular)

1. Escanea el QR de la pantalla.
2. Escribe tu nombre y toca **Crear mi wallet con passkey**.
3. Confirma con tu huella, Face ID o el PIN de tu dispositivo.
   - Se crea una *smart wallet* en Stellar, controlada por ese passkey. Sin frase secreta y sin extensiones.
4. Toca **Reclamar mi NFT** y confirma otra vez. Nosotros pagamos la comisión.
5. ¡Listo! Busca tu número en la pantalla del proyector 🎉

¿Cambiaste de navegador? Toca **Ya tengo wallet · Entrar** y elige tu passkey.

### Alternativa: con la extensión Freighter

1. Instala la extensión **Freighter**: https://www.freighter.app (Chrome / Brave / Firefox).
2. Crea una wallet nueva. **Guarda tu frase secreta.** Nunca se la compartas a nadie.
3. En Freighter: ⚙️ **Settings → Network → Testnet**. ⚠️ *Es el error más común.*
4. Escanea el QR de la pantalla (o abre el link que te compartan).
5. Da clic en **Conectar Freighter** y luego en **Acuñar mi badge**.
   - Si tu cuenta es nueva, la página te pide XLM de prueba a *Friendbot* automáticamente.
6. Firma en Freighter. ¡Listo! Busca tu badge en la pantalla del proyector 🎉

👉 Da clic en "Ver transacción" para verla en el explorador de bloques.

---

## Nivel 2 · Despliega TU propio POAP (25 min)

1. Abre el repo en GitHub → botón verde **Code → Codespaces → Create codespace**.
2. Espera a que termine la instalación (verás `✅ Listo`).
3. En la terminal:

```bash
# Crea tu identidad y fondéala con XLM de prueba
stellar keys generate yo --network testnet --fund
stellar keys address yo

# Corre los tests
cargo test

# Compila el contrato a WebAssembly
stellar contract build

# Despliega TU POAP (cambia el nombre 👇)
stellar contract deploy \
  --wasm target/wasm32v1-none/release/poap_gdg.wasm \
  --source-account yo --network testnet --alias mipoap \
  -- \
  --admin yo --name "POAP de <tu nombre>" --symbol "MIPOAP" \
  --uri "https://example.com/metadata.json" --max_supply 10

# Acuña tu propio badge
stellar contract invoke --id mipoap --source-account yo --network testnet \
  -- mint --to yo

# Consulta
stellar contract invoke --id mipoap --source-account yo --network testnet -- total_supply
stellar contract invoke --id mipoap --source-account yo --network testnet -- owner_of --token_id 1
```

4. Intenta acuñar dos veces. ¿Qué error obtienes? Búscalo en `contracts/poap/src/lib.rs`.

### Acuñar en el POAP oficial del evento desde la terminal
```bash
stellar contract invoke --id CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ --source-account yo --network testnet \
  -- mint --to yo
```

---

## Nivel 3 · Retos

1. 🟡 Agrega una función `burn` para destruir tu propio badge.
2. 🔴 Haz que solo se pueda acuñar durante el workshop usando `env.ledger().timestamp()`.
3. 🔴 Agrega un código secreto que se diga en voz alta (pista: `env.crypto().sha256`).

Escribe un test para cada reto en `contracts/poap/src/test.rs` y corre `cargo test`.

---

### 📚 ¿Quieres seguir aprendiendo?
- https://developers.stellar.org
- https://lab.stellar.org
- https://stellar.expert/explorer/testnet
