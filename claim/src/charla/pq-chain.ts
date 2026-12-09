// Wallet post-cuántica de punta a punta desde el navegador:
// 1) cuenta G de Friendbot que paga comisiones, 2) despliega pq-account con tu
// llave ML-DSA-44, 3) acuña el POAP firmando la autorización con ML-DSA-44.
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import {
  Address, Contract, Keypair, Operation, TransactionBuilder,
  authorizeEntry, rpc, scValToNative, xdr,
  type Transaction,
} from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, POAP_CONTRACT_ID, PQ_ACCOUNT_WASM_HASH, RPC_URL } from "../config.js";

const server = new rpc.Server(RPC_URL);
const hexToBytes = (h: string) => Uint8Array.from(h.match(/../g)!.map((b) => parseInt(b, 16)));

/** stage: 0 comisión · 1 despliegue · 2 simulación · 3 firma ML-DSA · 4 validadores · 5 badge */
export type Step = (stage: number, msg: string, data?: Record<string, string | number>) => void;

async function submit(tx: Transaction, payer: Keypair) {
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) throw new Error(sim.error);
  const ready = rpc.assembleTransaction(tx, sim).build();
  ready.sign(payer);
  const sent = await server.sendTransaction(ready);
  if (sent.status === "ERROR") throw new Error("La red rechazó la transacción");
  const res = await server.pollTransaction(sent.hash, { attempts: 40 });
  if (res.status !== "SUCCESS") throw new Error(`Transacción ${res.status}`);
  return { hash: sent.hash, value: res.returnValue, cpu: Number(sim.transactionData.build().resources.instructions) };
}

const builder = async (payer: Keypair) =>
  new TransactionBuilder(await server.getAccount(payer.publicKey()), { fee: "10000000", networkPassphrase: NETWORK_PASSPHRASE })
    .setTimeout(120);

export async function pqWalletMint(
  keys: { publicKey: Uint8Array; secretKey: Uint8Array },
  step: Step,
  opts: { tamper?: boolean } = {},
) {
  // 1. Quién paga la comisión
  const payer = Keypair.random();
  step(0, "Pidiendo XLM de prueba a Friendbot para pagar comisiones…");
  const fb = await fetch(`https://friendbot.stellar.org/?addr=${payer.publicKey()}`);
  if (!fb.ok) throw new Error("Friendbot no respondió");

  // 2. Desplegar la wallet con tu llave pública ML-DSA-44
  step(1, "Desplegando tu smart wallet post-cuántica…");
  const deployTx = (await builder(payer))
    .addOperation(Operation.createCustomContract({
      address: new Address(payer.publicKey()),
      wasmHash: hexToBytes(PQ_ACCOUNT_WASM_HASH),
      constructorArgs: [xdr.ScVal.scvBytes(Buffer.from(keys.publicKey))],
      salt: crypto.getRandomValues(new Uint8Array(32)),
    }))
    .build();
  const deployed = await submit(deployTx, payer);
  const wallet = Address.fromScVal(deployed.value!).toString();
  step(1, "Wallet desplegada", { wallet, tx: deployed.hash, feePayer: payer.secret() });

  // 3. Acuñar el POAP: la autorización la firma ML-DSA-44
  step(2, "Simulando POAP.mint(tu wallet)…");
  const call = new Contract(POAP_CONTRACT_ID).call("mint", new Address(wallet).toScVal());
  const draft = (await builder(payer)).addOperation(call).build();
  const sim = await server.simulateTransaction(draft);
  if (!rpc.Api.isSimulationSuccess(sim)) throw new Error(sim.error);

  const { sequence } = await server.getLatestLedger();
  const auth = await Promise.all(sim.result!.auth.map((entry) =>
    authorizeEntry(entry, async (_pre, payload) => {
      const t0 = performance.now();
      const sig = ml_dsa44.sign(payload, keys.secretKey);
      if (opts.tamper) sig[100] ^= 0xff;
      step(3, "Autorización firmada con ML-DSA-44", { bytes: sig.length, ms: Math.round(performance.now() - t0) });
      return { signatureScVal: xdr.ScVal.scvBytes(Buffer.from(sig)) };
    }, sequence + 100, NETWORK_PASSPHRASE)));

  step(4, "Enviando a la red: los validadores ejecutan __check_auth…");
  const hostFn = (draft.operations[0] as unknown as { func: xdr.HostFunction }).func;
  const signed = (await builder(payer)).addOperation(Operation.invokeHostFunction({ func: hostFn, auth })).build();
  const minted = await submit(signed, payer);
  const tokenId = Number(scValToNative(minted.value!));
  step(5, "Badge acuñado con firma post-cuántica", { tokenId, tx: minted.hash, cpu: minted.cpu });
  return { wallet, tokenId, tx: minted.hash, cpu: minted.cpu };
}
