// Acuña el POAP del evento hacia tu smart wallet post-cuántica.
// La autorización la firma tu llave ML-DSA-44; una cuenta G de Friendbot paga la comisión.
//
//   npm run mint -- <dirección C... de tu wallet>   (por defecto, el alias pqwallet)
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import {
  Address, Contract, Keypair, Networks, Operation, TransactionBuilder,
  authorizeEntry, rpc, scValToNative, xdr,
} from "@stellar/stellar-sdk";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const RPC_URL = "https://soroban-testnet.stellar.org";
const PASSPHRASE = Networks.TESTNET;
const POAP = process.env.POAP_CONTRACT ?? "CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ";
const server = new rpc.Server(RPC_URL);

// 1. Tu llave post-cuántica
const keyFile = new URL(".llave-pq.json", import.meta.url);
const key = JSON.parse(readFileSync(keyFile, "utf8"));
const { secretKey } = ml_dsa44.keygen(Buffer.from(key.seed, "hex"));

// 2. Tu wallet (contrato C...)
const wallet = process.argv[2]
  ?? execSync("stellar contract alias show pqwallet --network testnet", { encoding: "utf8" }).trim();

// 3. Quién paga la comisión: una cuenta G de prueba (no es tu identidad, solo paga el fee)
if (!key.feePayer) {
  const kp = Keypair.random();
  await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  key.feePayer = kp.secret();
  writeFileSync(keyFile, JSON.stringify(key, null, 2));
}
const payer = Keypair.fromSecret(key.feePayer);

console.log(`Wallet post-cuántica: ${wallet}`);
const call = new Contract(POAP).call("mint", new Address(wallet).toScVal());
const build = async (op) =>
  new TransactionBuilder(await server.getAccount(payer.publicKey()), { fee: "10000000", networkPassphrase: PASSPHRASE })
    .addOperation(op).setTimeout(120).build();

// 4. Simulamos para saber qué autorización necesita mint(wallet)
const draft = await build(call);
const sim1 = await server.simulateTransaction(draft);
if (!rpc.Api.isSimulationSuccess(sim1)) {
  if (/Error\(Contract, #1\)/.test(sim1.error)) throw new Error("Esta wallet ya tiene su badge (un POAP por dirección). Crea otra con npm run keygen -- --force y ./scripts/deploy-pq.sh");
  throw new Error(sim1.error);
}

// 5. Firmamos esa autorización con ML-DSA-44
const { sequence } = await server.getLatestLedger();
const t0 = performance.now();
const auth = await Promise.all(sim1.result.auth.map((entry) =>
  authorizeEntry(entry, async (_preimage, payload) => {
    const sig = ml_dsa44.sign(payload, secretKey);
    if (process.env.ALTERAR_FIRMA) sig[100] ^= 0xff; // demo: una firma alterada debe ser rechazada
    console.log(`Firma ML-DSA-44: ${sig.length} bytes (Ed25519 usa 64) en ${(performance.now() - t0).toFixed(0)} ms`);
    return { signatureScVal: xdr.ScVal.scvBytes(Buffer.from(sig)) };
  }, sequence + 100, PASSPHRASE)));

// 6. Volvemos a simular con la firma: la red ejecuta __check_auth y mide su costo
const hostFn = draft.operations[0].func;
const signed = await build(Operation.invokeHostFunction({ func: hostFn, auth }));
const sim2 = await server.simulateTransaction(signed);
if (!rpc.Api.isSimulationSuccess(sim2)) throw new Error(sim2.error);
const cpu = sim2.transactionData.build().resources.instructions;
console.log(`Instrucciones de CPU (incluye verificar ML-DSA): ${Number(cpu).toLocaleString("es-MX")}`);

// 7. Enviamos
const tx = rpc.assembleTransaction(signed, sim2).build();
tx.sign(payer);
const sent = await server.sendTransaction(tx);
if (sent.status === "ERROR") throw new Error(JSON.stringify(sent.errorResult));
const res = await server.pollTransaction(sent.hash, { attempts: 30 });
if (res.status !== "SUCCESS") throw new Error(`Falló: ${res.status}`);
console.log(`\nBadge #${scValToNative(res.returnValue)} acuñado con firma post-cuántica.`);
console.log(`https://stellar.expert/explorer/testnet/tx/${sent.hash}`);
