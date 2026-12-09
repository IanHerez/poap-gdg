// Prueba E2E del flujo post-cuántico de /charla contra testnet (mismo código que corre en el navegador).
//   node --experimental-strip-types scripts/test-pq-chain.ts [--tamper]
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import { pqWalletMint } from "../src/charla/pq-chain.ts";

const keys = ml_dsa44.keygen(crypto.getRandomValues(new Uint8Array(32)));
const tamper = process.argv.includes("--tamper");
try {
  const r = await pqWalletMint(keys, (st, m, d) => console.log(`· [${st}]`, m, d ? JSON.stringify(d) : ""), { tamper });
  console.log(tamper ? "FALLA: la firma alterada fue aceptada" : "OK", r);
  if (tamper) process.exit(1);
} catch (e) {
  console.log(tamper ? "OK, rechazada:" : "ERROR:", String(e).slice(0, 200));
  if (!tamper) process.exit(1);
}
