// Prueba end-to-end del proxy /api/send contra testnet.
// Uso: con `npm run dev` corriendo →  npm run test:relay [http://localhost:5173]
//
// Un asistente simulado (llave Ed25519 nueva) firma solo su autorización
// de `mint`; el relayer arma la transacción y paga la comisión.
import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  authorizeEntry,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

const BASE = process.argv[2] ?? "http://localhost:5173";
const RPC_URL = "https://soroban-testnet.stellar.org";
const PASS = "Test SDF Network ; September 2015";
const POAP = "CCZHFUXQT5RLIFY664YA6BBNY6HDJOULJ45V3YTLMLPK3HJB53RQ4YWQ";
const server = new rpc.Server(RPC_URL);
const DUMMY = new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0");

let failures = 0;
function check(name: string, ok: boolean, extra = "") {
  console.log(`${ok ? "✅" : "❌"} ${name}${extra ? " — " + extra : ""}`);
  if (!ok) failures++;
}

async function buildPayload(signer: Keypair, method: string, args: xdr.ScVal[]) {
  const tx = new TransactionBuilder(DUMMY, { fee: BASE_FEE, networkPassphrase: PASS })
    .addOperation(new Contract(POAP).call(method, ...args))
    .setTimeout(60)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) throw new Error(`simulación falló: ${sim.error}`);
  const latest = await server.getLatestLedger();
  const auth = await Promise.all(
    (sim.result?.auth ?? []).map((e) => authorizeEntry(e, signer, latest.sequence + 100, PASS)),
  );
  const op = tx.operations[0] as unknown as { func: xdr.HostFunction };
  return {
    func: op.func.toXDR("base64"),
    auth: auth.map((a) => a.toXDR("base64")),
  };
}

async function post(body: unknown, origin = BASE) {
  const res = await fetch(`${BASE}/api/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json().catch(() => null)) as any };
}

const user = Keypair.random();
// Una cuenta G debe existir para validar su firma (una smart wallet C... no lo necesita).
// Aun así, la comisión la paga el relayer, no esta cuenta.
await fetch(`https://friendbot.stellar.org?addr=${user.publicKey()}`);
console.log("Asistente simulado:", user.publicKey());

// 1. Mint patrocinado por el relayer
const payload = await buildPayload(user, "mint", [new Address(user.publicKey()).toScVal()]);
const r1 = await post(payload);
check("mint vía relayer aceptado", r1.status === 200 && r1.json?.success === true, JSON.stringify(r1.json).slice(0, 200));
const hash: string | undefined = r1.json?.data?.hash;
if (hash) {
  const final = await server.pollTransaction(hash, { attempts: 30 });
  const id = final.status === "SUCCESS" && final.returnValue ? scValToNative(final.returnValue) : null;
  check("transacción confirmada en testnet", final.status === "SUCCESS", `badge #${id} · ${hash}`);
}

// 2. Funciones que NO deben patrocinarse
const bad = await buildPayload(user, "total_supply", []);
const r2 = await post(bad);
check("otra función del POAP rechazada (403)", r2.status === 403, r2.json?.error);

// 3. Origen ajeno
const r3 = await post(payload, "https://sitio-malicioso.example");
check("origen ajeno rechazado (403)", r3.status === 403, r3.json?.error);

// 4. Sobre firmado arbitrario
const r4 = await post({ xdr: "AAAA" });
check("{ xdr } rechazado (400)", r4.status === 400, r4.json?.error);

// 5. Basura
const r5 = await post({ func: "no-es-xdr" });
check("func inválido rechazado (403)", r5.status === 403, r5.json?.error);

console.log(failures ? `\n${failures} prueba(s) fallaron` : "\nTodas las pruebas pasaron");
process.exit(failures ? 1 : 0);
