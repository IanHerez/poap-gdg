import "./polyfills.js";
import { SmartAccountKit, IndexedDBStorage } from "smart-account-kit";
import { scValToNative, rpc } from "@stellar/stellar-sdk";
import {
  ACCOUNT_WASM_HASH,
  APP_NAME,
  EXPLORER,
  NATIVE_TOKEN_CONTRACT,
  NETWORK_PASSPHRASE,
  POAP_CONTRACT_ID,
  RPC_URL,
  WEBAUTHN_VERIFIER_ADDRESS,
} from "./config.js";
import { badgeOf, buildMint, explainError, isOpen, server, totalSupply } from "./poap.js";
import "./style.css";

// ---------------------------------------------------------------------------
// Smart Account Kit: cada asistente obtiene una smart wallet (contrato C...)
// controlada por un passkey (huella / Face ID). El relayer paga las comisiones.
// ---------------------------------------------------------------------------
const kit = new SmartAccountKit({
  rpcUrl: RPC_URL,
  networkPassphrase: NETWORK_PASSPHRASE,
  accountWasmHash: ACCOUNT_WASM_HASH,
  webauthnVerifierAddress: WEBAUTHN_VERIFIER_ADDRESS,
  relayerUrl: "/api/send", // nuestro proxy agrega la API key del relayer
  storage: new IndexedDBStorage(),
  rpName: APP_NAME,
  timeoutInSeconds: 60,
});

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const short = (a: string) => `${a.slice(0, 5)}…${a.slice(-5)}`;

function status(html: string, kind: "" | "ok" | "err" = "") {
  const el = $("status");
  el.className = `status ${kind}`;
  el.innerHTML = html;
}

function busy(on: boolean) {
  document.querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.disabled = on));
}

function userDismissedPasskey(err: unknown): boolean {
  const names = ["NotAllowedError", "AbortError"];
  const e = err as { name?: string; cause?: { name?: string } } | null;
  return !!(e && (names.includes(e.name ?? "") || names.includes(e.cause?.name ?? "")));
}

function show(view: "login" | "wallet") {
  $("view-login").hidden = view !== "login";
  $("view-wallet").hidden = view !== "wallet";
}

async function refreshTotal() {
  try {
    $("total").textContent = String(await totalSupply());
  } catch {
    /* sin red: se reintenta en el siguiente ciclo */
  }
}

async function renderWallet(contractId: string) {
  show("wallet");
  $("addr").textContent = short(contractId);
  ($("addr-link") as HTMLAnchorElement).href = `${EXPLORER}/contract/${contractId}`;
  const mine = await badgeOf(contractId).catch(() => null);
  if (mine) {
    $("btn-claim").hidden = true;
    $("done").hidden = false;
    $("done-id").textContent = `#${mine}`;
    status("");
  } else {
    $("btn-claim").hidden = false;
    $("done").hidden = true;
    if (!(await isOpen().catch(() => true))) status("El mint está cerrado por ahora.", "err");
  }
}

kit.events.on("walletConnected", ({ contractId }) => void renderWallet(contractId));
kit.events.on("walletDisconnected", () => show("login"));

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------
$("btn-create").addEventListener("click", async () => {
  const name = ($("name") as HTMLInputElement).value.trim() || "Asistente GDG";
  busy(true);
  status("Crea tu passkey con tu huella, Face ID o PIN del dispositivo… 🔐");
  try {
    const { submitResult, fundResult } = await kit.createWallet(APP_NAME, name, {
      autoSubmit: true,
      autoFund: true,
      nativeTokenContract: NATIVE_TOKEN_CONTRACT,
    });
    if (!submitResult?.success) {
      throw submitResult?.error ?? new Error("No se pudo desplegar tu wallet");
    }
    if (fundResult && !fundResult.success) console.warn("[fund]", fundResult.error);
    status("¡Wallet creada en Stellar! Ahora reclama tu NFT 👇", "ok");
  } catch (err) {
    if (userDismissedPasskey(err)) status("Cancelaste el passkey. Inténtalo de nuevo cuando quieras.");
    else {
      console.error("[create]", err);
      status(explainError(err), "err");
    }
  } finally {
    busy(false);
  }
});

$("btn-login").addEventListener("click", async () => {
  busy(true);
  status("Elige tu passkey… 🔐");
  try {
    const result = await kit.connectWallet({ prompt: true });
    if (!result) status("No encontramos una wallet. Crea una nueva arriba.");
    else status("");
  } catch (err) {
    if (userDismissedPasskey(err)) status("");
    else {
      console.error("[login]", err);
      status(
        "No pudimos encontrar tu wallet. Si la acabas de crear, espera unos segundos e inténtalo otra vez.",
        "err",
      );
    }
  } finally {
    busy(false);
  }
});

$("btn-claim").addEventListener("click", async () => {
  const me = kit.contractId;
  if (!me) return show("login");
  busy(true);
  try {
    status("Preparando la transacción…");
    const tx = await buildMint(me);
    status("Confirma con tu passkey ✍️");
    const result = await kit.signAndSubmit(tx);
    if (!result.success) throw result.error;

    status("Esperando confirmación de la red… ⏳");
    const final = await server.pollTransaction(result.hash, { attempts: 30 });
    if (final.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
      throw new Error(`La transacción terminó en estado ${final.status}`);
    }
    const id = final.returnValue ? Number(scValToNative(final.returnValue)) : await badgeOf(me);
    status(
      `🎉 ¡Badge <b>#${id}</b> acuñado! <a target="_blank" rel="noopener" href="${EXPLORER}/tx/${result.hash}">Ver transacción</a>`,
      "ok",
    );
    await renderWallet(me);
    void refreshTotal();
  } catch (err) {
    console.error("[claim]", err);
    status(explainError(err), "err");
  } finally {
    busy(false);
  }
});

$("btn-logout").addEventListener("click", async () => {
  await kit.disconnect();
  status("");
});

// ---------------------------------------------------------------------------
// Arranque: restaurar sesión sin pedir el passkey
// ---------------------------------------------------------------------------
($("contract-link") as HTMLAnchorElement).href = `${EXPLORER}/contract/${POAP_CONTRACT_ID}`;
if (!window.PublicKeyCredential) {
  status("Tu navegador no soporta passkeys. Prueba con Chrome, Safari o Edge actualizados.", "err");
}
show("login");
void refreshTotal();
setInterval(refreshTotal, 5000);
kit.connectWallet().catch((err) => console.warn("[restore]", err));
