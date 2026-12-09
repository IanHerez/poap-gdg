// Lógica del proxy hacia el relayer de OpenZeppelin (Stellar Channels).
// La usan la función de Vercel (api/send.ts) y el servidor de desarrollo de Vite.
//
// El relayer paga las comisiones de los asistentes. Para que nadie use nuestra
// API key para patrocinar cualquier cosa, solo reenviamos:
//   1. Invocaciones a `mint` de NUESTRO contrato POAP.
//   2. Despliegues de smart wallets (createContract) que hace Smart Account Kit.
import { Address, xdr } from "@stellar/stellar-sdk";
import { ACCOUNT_WASM_HASH, POAP_CONTRACT_ID } from "../src/config.js";

const DEFAULT_RELAYER_BASE_URL = "https://channels.openzeppelin.com/testnet";

type Env = Record<string, string | undefined>;

function json(status: number, body: unknown): Response {
  return Response.json(body, { status });
}

/** Devuelve null si la función se puede patrocinar, o el motivo del rechazo. */
export function checkHostFunction(funcB64: string): string | null {
  let hf: xdr.HostFunction;
  try {
    hf = xdr.HostFunction.fromXDR(funcB64, "base64");
  } catch {
    return "func no es un HostFunction válido";
  }

  switch (hf.type) {
    case "hostFunctionTypeInvokeContract": {
      const ic = hf.invokeContract;
      const target = Address.fromScAddress(ic.contractAddress).toString();
      const fn = ic.functionName.toString();
      if (target === POAP_CONTRACT_ID && fn === "mint") return null;
      return `solo se patrocina mint del POAP (recibido ${target}.${fn})`;
    }
    case "hostFunctionTypeCreateContract":
    case "hostFunctionTypeCreateContractV2": {
      const exe =
        hf.type === "hostFunctionTypeCreateContractV2"
          ? hf.createContractV2.executable
          : hf.createContract.executable;
      if (exe.type === "contractExecutableWasm") {
        const hash = Buffer.from(exe.wasmHash.value).toString("hex");
        if (hash === ACCOUNT_WASM_HASH) return null;
        return `solo se patrocinan smart wallets (wasm ${hash})`;
      }
      return "tipo de despliegue no permitido";
    }
    default:
      return `tipo de función no permitido: ${hf.type}`;
  }
}

export async function handleRelay(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json(405, { success: false, error: "method not allowed" });

  // Primera línea de defensa: solo aceptamos peticiones de nuestra propia página.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) {
    return json(403, { success: false, error: "origin mismatch" });
  }

  const apiKey = env.RELAYER_API_KEY;
  if (!apiKey) return json(500, { success: false, error: "RELAYER_API_KEY no configurada" });
  const baseUrl = env.RELAYER_BASE_URL || DEFAULT_RELAYER_BASE_URL;

  const body = (await request.json().catch(() => null)) as
    | { func?: string; auth?: string[]; xdr?: string }
    | null;
  if (!body || typeof body !== "object") {
    return json(400, { success: false, error: "el body debe ser JSON" });
  }
  const { func, auth, xdr: envelope } = body;

  // Solo aceptamos { func, auth }: un sobre firmado { xdr } podría ser cualquier cosa.
  if (envelope || !func) {
    return json(400, { success: false, error: "solo se acepta { func, auth }" });
  }
  if (auth !== undefined && (!Array.isArray(auth) || auth.some((a) => typeof a !== "string"))) {
    return json(400, { success: false, error: "auth debe ser un arreglo de strings" });
  }

  const rejection = checkHostFunction(func);
  if (rejection) {
    console.warn("[relay] rechazado:", rejection);
    return json(403, { success: false, error: rejection });
  }

  try {
    const res = await fetch(`${baseUrl}/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ params: { func, auth: auth ?? [] } }),
    });
    const data = await res.json().catch(() => ({ success: false, error: "respuesta inválida del relayer" }));
    // El kit solo da por buena una respuesta ok con `success: true`; la pasamos tal cual.
    return json(res.ok ? 200 : res.status, data);
  } catch (err) {
    console.error("[relay]", err);
    return json(502, { success: false, error: err instanceof Error ? err.message : "relayer no disponible" });
  }
}
