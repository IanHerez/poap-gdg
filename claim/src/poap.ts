// Lecturas y escrituras al contrato POAP.
import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  TransactionBuilder,
  contract,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, POAP_CONTRACT_ID, RPC_URL } from "./config.js";

export const server = new rpc.Server(RPC_URL);
const poap = new Contract(POAP_CONTRACT_ID);
// Cuenta ficticia: las simulaciones no necesitan una cuenta real ni firmas.
const READER = new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0");

async function read<T>(method: string, ...args: Parameters<Contract["call"]>[1][]): Promise<T> {
  const tx = new TransactionBuilder(READER, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(poap.call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) throw new Error(`No se pudo leer ${method}`);
  return scValToNative(sim.result.retval) as T;
}

export const totalSupply = () => read<number>("total_supply");
export const isOpen = () => read<boolean>("is_open");
export const badgeOf = async (owner: string) =>
  (await read<number | null | undefined>("badge_of", new Address(owner).toScVal())) ?? null;
export const ownerOf = (id: number) => read<string>("owner_of", nativeToScVal(id, { type: "u32" }));

/** Construye (y simula) la invocación `mint(to)` lista para que el kit la firme. */
export async function buildMint(to: string) {
  const client = await contract.Client.from({
    contractId: POAP_CONTRACT_ID,
    networkPassphrase: NETWORK_PASSPHRASE,
    rpcUrl: RPC_URL,
  });
  // Los métodos del cliente se generan a partir de la especificación del contrato.
  const mint = (client as unknown as Record<string, (args: { to: string }) => Promise<contract.AssembledTransaction<unknown>>>).mint;
  return mint({ to });
}

const CONTRACT_ERRORS: Record<string, string> = {
  "1": "Ya tienes tu badge 🙌 (solo uno por persona).",
  "2": "El mint ya está cerrado.",
  "3": "Se acabaron los badges.",
  "4": "Ese badge no existe.",
};

export function explainError(e: unknown): string {
  const text = e instanceof Error ? e.message : typeof e === "string" ? e : JSON.stringify(e);
  const m = text.match(/Error\(Contract, #(\d+)\)/);
  if (m) return CONTRACT_ERRORS[m[1]] ?? `Error del contrato #${m[1]}`;
  return text;
}
