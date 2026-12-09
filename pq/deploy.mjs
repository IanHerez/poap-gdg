// Despliega tu smart wallet post-cuántica con tu llave pública ML-DSA-44.
// Solo necesitas Node: el Wasm del contrato (contracts/pq-account) ya está instalado en testnet.
//
//   npm run deploy            (usa pq/.llave-pq.json y guarda ahí la dirección de tu wallet)
import { Address, Keypair, Networks, Operation, TransactionBuilder, rpc, xdr } from "@stellar/stellar-sdk";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const WASM_HASH = process.env.PQ_WASM_HASH ?? "ec1ab7b3068ac06edc2b3128daa54211bb5c8d42f41df5d8a8350642bcaffbc0";
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const keyFile = new URL(".llave-pq.json", import.meta.url);
if (!existsSync(keyFile)) {
  console.error("Primero crea tu llave: npm run keygen");
  process.exit(1);
}
const key = JSON.parse(readFileSync(keyFile, "utf8"));

// Cuenta G de prueba que paga la comisión (Friendbot le regala XLM de testnet)
if (!key.feePayer) {
  const kp = Keypair.random();
  const res = await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  if (!res.ok) throw new Error("Friendbot no respondió; intenta de nuevo en unos segundos");
  key.feePayer = kp.secret();
}
const payer = Keypair.fromSecret(key.feePayer);

console.log("Desplegando tu wallet post-cuántica en testnet…");
const tx = new TransactionBuilder(await server.getAccount(payer.publicKey()), { fee: "10000000", networkPassphrase: Networks.TESTNET })
  .addOperation(Operation.createCustomContract({
    address: new Address(payer.publicKey()),
    wasmHash: Buffer.from(WASM_HASH, "hex"),
    constructorArgs: [xdr.ScVal.scvBytes(Buffer.from(key.publicKey, "hex"))],
    salt: randomBytes(32),
  }))
  .setTimeout(120).build();
const sim = await server.simulateTransaction(tx);
if (!rpc.Api.isSimulationSuccess(sim)) throw new Error(sim.error);
const ready = rpc.assembleTransaction(tx, sim).build();
ready.sign(payer);
const sent = await server.sendTransaction(ready);
const res = await server.pollTransaction(sent.hash, { attempts: 40 });
if (res.status !== "SUCCESS") throw new Error(`La transacción terminó en ${res.status}`);

key.wallet = Address.fromScVal(res.returnValue).toString();
writeFileSync(keyFile, JSON.stringify(key, null, 2));
console.log(`\nWallet: ${key.wallet}`);
console.log(`https://stellar.expert/explorer/testnet/contract/${key.wallet}`);
console.log(`\nAhora acuña tu badge con firma post-cuántica: npm run mint`);
