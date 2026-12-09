import "../polyfills.js";
import "./charla.css";
import { ed25519 } from "@noble/curves/ed25519.js";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import { EXPLORER } from "../config.js";
import { totalSupply } from "../poap.js";
import { pqWalletMint } from "./pq-chain.js";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const short = (h: string, n = 24) => (h.length > n * 2 ? `${h.slice(0, n)}…${h.slice(-8)}` : h);
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const fmt = (n: number) => n.toLocaleString("es-MX");

/* ---------- Navegación ---------- */
const slides = [...document.querySelectorAll<HTMLElement>(".slide")];
let current = 0;
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target as HTMLElement;
    el.classList.add("seen");
    current = slides.indexOf(el);
    $("pos").textContent = `${current + 1} / ${slides.length}`;
    $("progress").style.width = `${((current + 1) / slides.length) * 100}%`;
  }
}, { threshold: 0.55 });
slides.forEach((s) => io.observe(s));
const go = (i: number) => slides[Math.max(0, Math.min(slides.length - 1, i))].scrollIntoView();
$("prev").onclick = () => go(current - 1);
$("next").onclick = () => go(current + 1);
addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).tagName === "INPUT") return;
  if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(current + 1); }
  if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go(current - 1); }
});

/* ---------- Contador de badges ---------- */
async function refreshTotal() {
  try { $("total").textContent = String(await totalSupply()); } catch { /* red lenta: reintenta */ }
}
refreshTotal();
setInterval(refreshTotal, 6000);

/* ---------- 08 · Ed25519 ---------- */
{
  const sk = ed25519.utils.randomSecretKey();
  const pk = ed25519.getPublicKey(sk);
  let signed: { msg: string; sig: Uint8Array } | null = null;
  const render = () => {
    const msg = $<HTMLInputElement>("ed-msg").value;
    if (!signed) {
      $("ed-out").innerHTML = `llave pública  ${bytesToHex(pk)}\n<span class="mute">Escribe un mensaje y fírmalo.</span>`;
      return;
    }
    const ok = ed25519.verify(signed.sig, utf8ToBytes(msg), pk);
    $("ed-out").innerHTML =
      `mensaje firmado  "${esc(signed.msg)}"\n` +
      `mensaje actual   "${esc(msg)}"\n` +
      `firma (64 B)     ${short(bytesToHex(signed.sig))}\n\n` +
      (ok ? `<span class="badge-ok">✓ FIRMA VÁLIDA</span>` : `<span class="badge-bad">✗ NO COINCIDE: alguien cambió el mensaje</span>`);
  };
  $("ed-sign").onclick = () => {
    const msg = $<HTMLInputElement>("ed-msg").value;
    const t = performance.now();
    signed = { msg, sig: ed25519.sign(utf8ToBytes(msg), sk) };
    $("ed-time").textContent = `firmado en ${(performance.now() - t).toFixed(1)} ms`;
    render();
  };
  $("ed-tamper").onclick = () => {
    const inp = $<HTMLInputElement>("ed-msg");
    inp.value = inp.value.replace(/\d+/, (d) => String(Number(d) * 100)) || inp.value + "!";
    if (inp.value === signed?.msg) inp.value += "!";
    render();
  };
  $("ed-msg").addEventListener("input", render);
  render();
}

/* ---------- 09 · SHA-256 ---------- */
{
  let prev = "";
  const render = () => {
    const h = bytesToHex(sha256(utf8ToBytes($<HTMLInputElement>("h-in").value)));
    const marked = h.split("").map((c, i) => (prev && prev[i] !== c ? `<span class="hl">${c}</span>` : c)).join("");
    const changed = prev ? h.split("").filter((c, i) => prev[i] !== c).length : 0;
    $("h-out").innerHTML = `SHA-256\n<span style="font-size:1.25em">${marked}</span>` + (prev ? `\n\n<span class="mute">${changed} de 64 caracteres cambiaron</span>` : "");
    prev = h;
  };
  $("h-in").addEventListener("input", render);
  render();
}

/* ---------- 10 · Curva elíptica (y² = x³ − 2x + 2, en los reales) ---------- */
{
  const svg = $("curve-svg");
  const W = 560, H = 460, sx = 70, sy = 46, ox = 230, oy = 230;
  const X = (x: number) => ox + x * sx, Y = (y: number) => oy - y * sy;
  const f = (x: number) => x ** 3 - 2 * x + 2;
  let up = "", down = "";
  for (let x = -1.77; x <= 4.4; x += 0.01) {
    const v = f(x);
    if (v < 0) continue;
    const y = Math.sqrt(v);
    up += `${up ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`;
    down += `${down ? "L" : "M"}${X(x).toFixed(1)} ${Y(-y).toFixed(1)}`;
  }
  // Suma de puntos: P + Q = −R
  const P = { x: -1.5, y: Math.sqrt(f(-1.5)) };
  const Q = { x: 0, y: Math.sqrt(f(0)) };
  const m = (Q.y - P.y) / (Q.x - P.x);
  const rx = m * m - P.x - Q.x;
  const ry = P.y + m * (rx - P.x);
  const pt = (p: { x: number; y: number }, label: string, fill: string) =>
    `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="9" fill="${fill}" stroke="#121316" stroke-width="2"/>` +
    `<text x="${X(p.x) + 14}" y="${Y(p.y) - 12}" font-size="20" fill="#121316">${label}</text>`;
  svg.innerHTML =
    `<line x1="0" y1="${oy}" x2="${W}" y2="${oy}" stroke="#c9c3b5"/><line x1="${ox}" y1="0" x2="${ox}" y2="${H}" stroke="#c9c3b5"/>` +
    `<path d="${up}" fill="none" stroke="#121316" stroke-width="4"/><path d="${down}" fill="none" stroke="#121316" stroke-width="4"/>` +
    `<line class="draw" x1="${X(P.x - 0.3)}" y1="${Y(P.y - 0.3 * m)}" x2="${X(rx + 0.3)}" y2="${Y(ry + 0.3 * m)}" stroke="#5f5e5a" stroke-width="2" stroke-dasharray="6 6"/>` +
    `<line class="draw" style="--i:1" x1="${X(rx)}" y1="${Y(ry)}" x2="${X(rx)}" y2="${Y(-ry)}" stroke="#5f5e5a" stroke-width="2" stroke-dasharray="6 6"/>` +
    pt(P, "G", "#fdda24") + pt(Q, "2G", "#eeebe3") + pt({ x: rx, y: ry }, "", "#eeebe3") + pt({ x: rx, y: -ry }, "G + 2G = 3G", "#121316") +
    `<text x="10" y="${H - 14}" font-size="17" fill="#5f5e5a">y² = x³ − 2x + 2 (versión de juguete)</text>`;
}

/* ---------- 11 · RSA ---------- */
{
  const opts = [32, 48, 64, 80, 96];
  let bits = 64;
  const btns = opts.map((b) => {
    const el = document.createElement("button");
    el.innerHTML = `<span>${b} bits</span>`;
    el.onclick = () => { bits = b; btns.forEach((x, i) => x.classList.toggle("on", opts[i] === b)); };
    $("rsa-bits").append(el);
    return el;
  });
  btns[opts.indexOf(bits)].classList.add("on");
  let worker: Worker | null = null;
  $("rsa-go").onclick = () => {
    worker?.terminate();
    worker = new Worker(new URL("./rsa-worker.ts", import.meta.url), { type: "module" });
    const out = $("rsa-out");
    let n = "";
    $<HTMLButtonElement>("rsa-go").disabled = true;
    out.innerHTML = `<span class="pulse">generando dos primos…</span>`;
    worker.onmessage = (ev) => {
      const d = ev.data;
      if (d.type === "key") { n = d.n; out.innerHTML = `N = ${n}\n<span class="pulse">factorizando con Pollard rho…</span>`; }
      if (d.type === "progress") out.innerHTML = `N = ${n}\n<span class="pulse">factorizando… ${fmt(d.steps)} pasos · ${(d.ms / 1000).toFixed(1)} s</span>`;
      if (d.type === "done") {
        $<HTMLButtonElement>("rsa-go").disabled = false;
        out.innerHTML =
          `N = ${n}\n` +
          `  = <span class="y">${d.p}</span>\n  × <span class="y">${d.q}</span>\n\n` +
          `roto en <b>${d.ms < 1000 ? d.ms.toFixed(0) + " ms" : (d.ms / 1000).toFixed(2) + " s"}</b>\n` +
          `llave privada d = ${short(d.d, 20)}\n` +
          `firma falsificada: ${d.valid ? '<span class="badge-ok">✓ LA LLAVE PÚBLICA LA ACEPTA</span>' : "falló"}`;
        // Escala: cada ~16 bits extra multiplica el trabajo de rho por ~16.
        const ms = Math.max(d.ms, 0.5);
        const est = (b: number) => ms * 2 ** ((b - bits) / 4);
        const human = (t: number) => {
          const s = t / 1000, y = s / 31_557_600;
          if (y > 1e9) return `${(y / 1e9).toExponential(1)} mil millones de años`;
          if (y > 1) return `${fmt(Math.round(y))} años`;
          if (s > 86400) return `${fmt(Math.round(s / 86400))} días`;
          return `${s.toFixed(1)} s`;
        };
        $("rsa-hist").textContent =
          `Con este mismo método, en esta laptop:\n  128 bits ≈ ${human(est(128))}\n  256 bits ≈ ${human(est(256))}\n  2048 bits ≈ ${human(est(2048))}\n(los récords usan métodos mucho mejores, como la criba de campo de números, y aun así RSA-2048 sigue en pie)`;
        worker?.terminate();
      }
    };
    worker.postMessage({ bits });
  };
}

/* ---------- 12 · ECDSA con k repetido ---------- */
{
  const n = secp256k1.Point.Fn.ORDER, G = secp256k1.Point.BASE;
  const mod = (a: bigint) => ((a % n) + n) % n;
  const inv = (a: bigint) => { let [t, nt, r, nr] = [0n, 1n, n, mod(a)]; while (nr) { const q = r / nr; [t, nt] = [nt, t - q * nt]; [r, nr] = [nr, r - q * nr]; } return mod(t); };
  const big = (b: Uint8Array) => BigInt("0x" + bytesToHex(b));
  const hex = (x: bigint) => x.toString(16).padStart(64, "0");
  type Sig = { m: string; z: bigint; r: bigint; s: bigint };
  let state: { d: bigint; pub: Uint8Array; a: Sig; b: Sig } | null = null;
  $("ec-sign").onclick = () => {
    const sk = secp256k1.utils.randomSecretKey();
    const d = big(sk), pub = secp256k1.getPublicKey(sk);
    const k = big(secp256k1.utils.randomSecretKey()); // el error: el mismo k dos veces
    const sign = (m: string): Sig => {
      const z = mod(big(sha256(utf8ToBytes(m))));
      const r = mod(G.multiply(k).toAffine().x);
      return { m, z, r, s: mod(inv(k) * (z + r * d)) };
    };
    const a = sign("Pago 1 BTC a Ana"), b = sign("Pago 1 BTC a Beto");
    const ok = (x: Sig) => secp256k1.verify(hexToBytes(hex(x.r) + hex(x.s)), sha256(utf8ToBytes(x.m)), pub, { prehash: false, lowS: false });
    state = { d, pub, a, b };
    $("ec-out").innerHTML =
      `llave pública  ${short(bytesToHex(pub))}\n\n` +
      `"${a.m}"\n  r  = <span class="hl">${short(hex(a.r), 16)}</span>\n  s₁ = ${short(hex(a.s), 16)}  ${ok(a) ? '<span class="ok">✓ válida</span>' : "✗"}\n` +
      `"${b.m}"\n  r  = <span class="hl">${short(hex(b.r), 16)}</span>\n  s₂ = ${short(hex(b.s), 16)}  ${ok(b) ? '<span class="ok">✓ válida</span>' : "✗"}\n\n` +
      `<span class="mute">Las dos son firmas reales y válidas… pero tienen la misma r.</span>`;
    $<HTMLButtonElement>("ec-break").disabled = false;
  };
  $("ec-break").onclick = () => {
    if (!state) return;
    const { a, b, d } = state;
    const t = performance.now();
    const k = mod((a.z - b.z) * inv(a.s - b.s));
    const rec = mod((a.s * k - a.z) * inv(a.r));
    const ms = performance.now() - t;
    $("ec-out").innerHTML +=
      `\n\nk recuperado    ${short(hex(k), 16)}\n` +
      `llave privada   <span class="bad">${short(hex(rec), 16)}</span>\n` +
      `en ${ms.toFixed(2)} ms\n\n` +
      (rec === d ? `<span class="badge-bad">LLAVE ROBADA · coincide con la original</span>` : "no coincide");
    $<HTMLButtonElement>("ec-break").disabled = true;
  };
}

/* ---------- 14 · Tamaños ---------- */
{
  const rows: [string, number, number, string][] = [
    ["Ed25519", 32, 64, "Stellar, Solana hoy"],
    ["Falcon-512", 897, 666, "FN-DSA, en estandarización"],
    ["ML-DSA-44", 1312, 2420, "FIPS 204 · verificación nativa en Stellar"],
    ["SLH-DSA-128s", 32, 7856, "FIPS 205 · basada solo en hashes"],
  ];
  $("sizes").innerHTML = rows.map(([name, pk, sig, note]) => {
    const cells = (b: number, cls: string) => `<i class="${cls}"></i>`.repeat(Math.max(1, Math.round(b / 32)));
    return `<div style="align-items:flex-start"><span class="k" style="width:170px">${name}</span>` +
      `<div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:6px">` +
      `<div class="blocks ${name === "ML-DSA-44" ? "y" : ""}">${cells(pk, "pk")}${cells(sig, "")}</div>` +
      `<span class="mono mute" style="font-size:clamp(13px,1vw,16px)">llave ${fmt(pk)} B · firma ${fmt(sig)} B · ${note}</span></div></div>`;
  }).join("");
}

/* ---------- 15 · ML-DSA en el navegador ---------- */
let pqKeys: { publicKey: Uint8Array; secretKey: Uint8Array } | null = null;
{
  let sig: Uint8Array | null = null, signedMsg = "";
  const out = $("pq-out");
  const show = (extra = "") => {
    if (!pqKeys) return;
    out.innerHTML =
      `llave pública  ${fmt(pqKeys.publicKey.length)} bytes  ${short(bytesToHex(pqKeys.publicKey), 20)}\n` +
      (sig ? `firma          ${fmt(sig.length)} bytes  ${short(bytesToHex(sig), 20)}\n` : "") + extra;
  };
  $("pq-keygen").onclick = () => {
    const t = performance.now();
    pqKeys = ml_dsa44.keygen(crypto.getRandomValues(new Uint8Array(32)));
    sig = null;
    show(`\n<span class="mute">llave creada en ${(performance.now() - t).toFixed(0)} ms · también se usa en la siguiente sección</span>`);
    $<HTMLButtonElement>("pq-sign").disabled = false;
    $<HTMLButtonElement>("pq-tamper").disabled = true;
  };
  $("pq-sign").onclick = () => {
    if (!pqKeys) return;
    signedMsg = $<HTMLInputElement>("pq-msg").value;
    const t = performance.now();
    sig = ml_dsa44.sign(utf8ToBytes(signedMsg), pqKeys.secretKey);
    const ms = performance.now() - t;
    const ok = ml_dsa44.verify(sig, utf8ToBytes(signedMsg), pqKeys.publicKey);
    show(`\nfirmado en ${ms.toFixed(0)} ms · ${sig.length / 64}× más grande que Ed25519\n\n` + (ok ? `<span class="badge-ok">✓ FIRMA VÁLIDA</span>` : `<span class="badge-bad">✗</span>`));
    $<HTMLButtonElement>("pq-tamper").disabled = false;
  };
  $("pq-tamper").onclick = () => {
    if (!pqKeys || !sig) return;
    const bad = sig.slice();
    const i = Math.floor(Math.random() * bad.length);
    bad[i] ^= 0x01;
    const ok = ml_dsa44.verify(bad, utf8ToBytes(signedMsg), pqKeys.publicKey);
    show(`\ncambié 1 bit del byte #${i} de ${fmt(bad.length)}\n\n` + (ok ? `<span class="badge-ok">✓</span>` : `<span class="badge-bad">✗ FIRMA RECHAZADA</span>`));
  };
}

/* ---------- 16 · Wallet post-cuántica en testnet ---------- */
{
  const log = $("w-log");
  const add = (html: string, cls = "") => { const li = document.createElement("li"); li.innerHTML = html; if (cls) li.className = cls; log.append(li); return li; };
  const link = (kind: "tx" | "contract", id: string) => `<a href="${EXPLORER}/${kind}/${id}" target="_blank" rel="noopener">${short(id, 8)}</a>`;
  const run = async (tamper: boolean) => {
    const btns = [$<HTMLButtonElement>("w-go"), $<HTMLButtonElement>("w-bad")];
    btns.forEach((b) => (b.disabled = true));
    log.innerHTML = "";
    if (!pqKeys) {
      pqKeys = ml_dsa44.keygen(crypto.getRandomValues(new Uint8Array(32)));
      add("Creé una llave ML-DSA-44 nueva en tu navegador");
    } else add("Uso la llave ML-DSA-44 de la sección anterior");
    let pending = null as HTMLLIElement | null;
    try {
      const r = await pqWalletMint(pqKeys, (msg, data) => {
        pending?.classList.remove("pulse");
        let html = esc(msg);
        if (data?.wallet) html += ` · ${link("contract", String(data.wallet))}`;
        if (data?.bytes) html += ` · ${fmt(Number(data.bytes))} bytes en ${data.ms} ms`;
        if (data?.tokenId) html = `<b class="y">Badge #${data.tokenId}</b> acuñado con firma post-cuántica · ${link("tx", String(data.tx))} · ${fmt(Number(data.cpu))} instrucciones`;
        pending = add(html, data ? "" : "pulse");
      }, { tamper });
      pending?.classList.remove("pulse");
      if (tamper) add("La red aceptó una firma alterada (no debería pasar)", "bad");
      void r;
      refreshTotal();
    } catch (e) {
      pending?.classList.remove("pulse");
      const msg = String(e);
      if (tamper && /Auth|InvalidAction/.test(msg)) add(`<span class="badge-bad">✗ RECHAZADA POR LA RED</span> __check_auth no aceptó la firma: Error(Auth, InvalidAction)`);
      else add(`Error: ${esc(msg.slice(0, 200))}`, "bad");
    } finally {
      btns.forEach((b) => (b.disabled = false));
    }
  };
  $("w-go").onclick = () => run(false);
  $("w-bad").onclick = () => run(true);
}
