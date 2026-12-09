# 🔐 Claim con passkey — POAP GDG Tec CDMX

Los asistentes reclaman su NFT **sin instalar nada**:

1. Tocan «Crear mi wallet con passkey» → huella / Face ID / PIN.
2. Smart Account Kit despliega una **smart wallet** (contrato `C...` de OpenZeppelin) controlada por ese passkey y la fondea con Friendbot.
3. Tocan «Reclamar mi NFT» → firman con el passkey → el **relayer de OpenZeppelin paga la comisión**.

El contrato POAP no cambió: `mint(to)` acepta cualquier `Address`, y `to.require_auth()` funciona igual con una cuenta `G...` que con una smart wallet `C...`, cuya autorización se valida en su `__check_auth` con la firma WebAuthn.

```
navegador ──passkey──▶ Smart Account Kit ──{func, auth}──▶ /api/send (Vercel)
                                                              │ + API key (secreta)
                                                              ▼
                                         OpenZeppelin Relayer (Stellar Channels, testnet)
                                                              ▼
                                                   Stellar testnet → POAP.mint
```

## Seguridad del proxy (`api/_relay.ts`)

La API key del relayer nunca llega al navegador. El proxy solo patrocina:

- `mint` de **nuestro** contrato POAP.
- Despliegues `CreateContractV2` del wasm de Smart Account (`c514d35e…`).

Rechaza todo lo demás: otras funciones u otros contratos, sobres `{ xdr }`, XDR inválido y peticiones de otro origen. Es testnet; para mainnet harían falta además rate limiting y monitoreo.

## Desarrollo local

```bash
cp .env.example .env.local     # pega una key de https://channels.openzeppelin.com/testnet/gen
npm install
npm run dev                    # http://localhost:5173 (los passkeys funcionan en localhost)
npm run test:relay             # en otra terminal: prueba E2E del proxy contra testnet
```

## Despliegue (Vercel)

```bash
npx vercel link
npx vercel env add RELAYER_API_KEY production
npx vercel deploy --prod
npm run test:relay -- https://TU-PROYECTO.vercel.app
```

## Pruebas hechas

- `npm run build` sin errores de TypeScript.
- `test:relay`: un mint patrocinado y confirmado en testnet (badge #3) y 4 rechazos esperados.
- El flujo con passkey solo se puede probar en un navegador real con autenticador: pruébalo en tu teléfono antes del evento.
