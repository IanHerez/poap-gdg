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
import { TANGEM_LOGO } from "./tangem-logo.js";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const short = (h: string, n = 24) => (h.length > n * 2 ? `${h.slice(0, n)}…${h.slice(-8)}` : h);
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const fmt = (n: number) => n.toLocaleString("es-MX");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const btn = (id: string) => $<HTMLButtonElement>(id);

/* ================= Componentes ================= */

/** Pasos numerados que se encienden uno por uno. */
function stepper(id: string, labels: string[]) {
  const el = $(id);
  el.innerHTML = labels.map((l, i) => `<div class="st"><span class="dot">${i + 1}</span><span class="lbl">${l}</span></div>`).join("");
  const items = [...el.children] as HTMLElement[];
  const set = (i: number, fail = false) =>
    items.forEach((s, j) => {
      const state = j < i ? "done" : j === i ? (fail ? "fail" : "active") : "";
      s.className = `st ${state}`;
      s.querySelector(".dot")!.textContent = state === "done" ? "✓" : state === "fail" ? "✗" : String(j + 1);
    });
  return { set, done: () => set(labels.length), reset: () => set(-1) };
}

/** Dibuja bytes como una cuadrícula de cuadros; el tono depende del valor del byte. */
type GridArgs = { bytes: Uint8Array | null; size: number; prev?: Uint8Array | null; hot?: number; animate?: boolean };
const gridState = new Map<HTMLCanvasElement, GridArgs>();
function drawGrid(cv: HTMLCanvasElement, args: GridArgs) {
  gridState.set(cv, { ...args, animate: false });
  const dark = !!cv.closest(".dark");
  const cols = Number(cv.dataset.cols), rows = Math.ceil(args.size / cols);
  const w = cv.clientWidth || 300, cell = w / cols, h = Math.ceil(rows * cell);
  const dpr = devicePixelRatio || 1;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = `${h}px`;
  const ctx = cv.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const gap = cell > 9 ? 2 : cell > 5 ? 1 : 0.5;
  const paint = (upto: number) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < args.size; i++) {
      const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
      const v = args.bytes && i < upto ? args.bytes[i] : -1;
      if (v < 0) ctx.fillStyle = dark ? "#2a2b31" : "#ddd8cc";
      else if (i === args.hot || (args.prev && args.prev[i] !== v)) ctx.fillStyle = "#e5484d";
      else ctx.fillStyle = `hsl(${46 + (v / 255) * 10}, 96%, ${dark ? 18 + (v / 255) * 52 : 26 + (v / 255) * 50}%)`;
      ctx.fillRect(x + gap / 2, y + gap / 2, cell - gap, cell - gap);
    }
    if (args.hot !== undefined && args.hot >= 0) {
      const x = (args.hot % cols) * cell, y = Math.floor(args.hot / cols) * cell;
      ctx.strokeStyle = dark ? "#fff" : "#121316"; ctx.lineWidth = 2;
      ctx.strokeRect(x - 3, y - 3, cell + 6, cell + 6);
    }
  };
  if (!args.animate || !args.bytes) return paint(args.size);
  const t0 = performance.now(), dur = Math.min(900, 250 + args.size / 4);
  const tick = (t: number) => { const k = Math.min(1, (t - t0) / dur); paint(Math.floor(k * args.size)); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
addEventListener("resize", () => gridState.forEach((a, cv) => drawGrid(cv, a)));

const stamp = (id: string, ok: boolean, title: string, sub = "") =>
  ($(id).innerHTML = `<div class="stamp ${ok ? "good" : "bad"}">${title}${sub ? `<small>${sub}</small>` : ""}</div>`);

/* ================= Navegación ================= */
const slides = [...document.querySelectorAll<HTMLElement>(".slide")];

// Ajuste a pantalla: todo el contenido de la sección se envuelve en .fit y,
// si no cabe en la altura de la pantalla, se reduce con zoom hasta que quepa.
const fits = slides.map((sl) => {
  const w = document.createElement("div");
  w.className = "fit";
  w.style.justifyContent = sl.style.justifyContent;
  while (sl.firstChild) w.append(sl.firstChild);
  sl.append(w);
  return w;
});
const fitOne = (sl: HTMLElement, w: HTMLElement) => {
  if (innerWidth <= 700) { w.style.zoom = ""; return; }
  w.style.zoom = "1"; w.style.flex = "none"; w.style.height = "auto";
  const cs = getComputedStyle(sl);
  const availH = sl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const availW = sl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const k = Math.min(1, availH / w.scrollHeight, availW / w.scrollWidth);
  w.style.flex = ""; w.style.height = "";
  w.style.zoom = k < 0.995 ? String(Math.max(0.45, k)) : "";
};
let fitTimer = 0;
const fitAll = () => { cancelAnimationFrame(fitTimer); fitTimer = requestAnimationFrame(() => slides.forEach((sl, i) => fitOne(sl, fits[i]))); };
addEventListener("resize", fitAll);
document.fonts?.ready.then(fitAll);
addEventListener("load", fitAll);
// Las demos agregan contenido (gráficas, ecuaciones, wallets): reajusta esa sección.
slides.forEach((sl, i) => {
  let t = 0;
  new MutationObserver(() => { clearTimeout(t); t = window.setTimeout(() => fitOne(sl, fits[i]), 60); })
    .observe(fits[i], { childList: true, subtree: true, characterData: true });
});
fitAll();
slides.forEach((s, i) => {
  const num = s.querySelector(".folio span:last-child");
  if (num && /^\d+$/.test(num.textContent!.trim())) num.textContent = String(i + 1).padStart(2, "0");
});
// Logo de Tangem en el encabezado de cada sección, excepto «Quién te habla».
slides.forEach((s) => {
  if (s.id === "yo") return;
  const folio = s.querySelector(".folio");
  const last = folio?.lastElementChild;
  if (!folio || !last) return;
  const right = document.createElement("span");
  right.className = "folio-r";
  folio.replaceChild(right, last);
  right.insertAdjacentHTML("afterbegin", `<span class="folio-tg">${TANGEM_LOGO}</span>`);
  right.append(last);
});
document.querySelectorAll("[data-tg]").forEach((el) => (el.innerHTML = TANGEM_LOGO));

// QR de Tangem siempre a la mano: botón flotante y tecla T
const overlay = $("tg-overlay");
const toggleQR = (show = overlay.hidden) => (overlay.hidden = !show);
$("tg-fab").onclick = () => toggleQR(true);
overlay.onclick = () => toggleQR(false);
const QR_SLIDES = new Set(["portada", "empieza", "nft", "cierre"]);
let current = 0;
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target as HTMLElement;
    el.classList.add("seen");
    current = slides.indexOf(el);
    $("tg-fab").classList.toggle("hide", QR_SLIDES.has(el.id));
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
  if (e.key === "t" || e.key === "T") { toggleQR(); return; }
  if (e.key === "Escape") { toggleQR(false); return; }
  if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(current + 1); }
  if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go(current - 1); }
});

/* ================= Contador de badges ================= */
async function refreshTotal() {
  try { $("total").textContent = String(await totalSupply()); } catch { /* red lenta: reintenta */ }
}
refreshTotal();
setInterval(refreshTotal, 6000);

/* ================= Firma Ed25519 (mensaje → huella → firma → verificar) ================= */
{
  const sk = ed25519.utils.randomSecretKey();
  const pk = ed25519.getPublicKey(sk);
  const steps = stepper("ed-steps", ["Mensaje", "Huella SHA-256", "Firma", "Verificar"]);
  const hashCv = $<HTMLCanvasElement>("ed-hash"), sigCv = $<HTMLCanvasElement>("ed-sig");
  const input = $<HTMLInputElement>("ed-msg");
  const lit = (i: number) => [0, 1, 2, 3].forEach((j) => $(`ed-s${j}`).classList.toggle("lit", j === i));
  const arrows = (on: number[]) => [0, 1, 2].forEach((j) => $(`ed-a${j}`).classList.toggle("go", on.includes(j)));
  let prevHash: Uint8Array | null = null;
  let sig: Uint8Array | null = null;

  const rehash = (showDiff: boolean) => {
    const h = sha256(utf8ToBytes(input.value));
    const changed = prevHash ? h.filter((b, i) => b !== prevHash![i]).length : 0;
    drawGrid(hashCv, { bytes: h, size: 32, prev: showDiff ? prevHash : null });
    $("ed-hash-note").innerHTML = showDiff && prevHash
      ? `<span class="bad">${changed} de 32 bytes cambiaron</span>`
      : `${bytesToHex(h).slice(0, 16)}…`;
    prevHash = h;
    return h;
  };
  const verify = () => {
    if (!sig) return;
    const ok = ed25519.verify(sig, sha256(utf8ToBytes(input.value)), pk);
    ok ? stamp("ed-stamp", true, "✓ VÁLIDA", "la llave pública la acepta") : stamp("ed-stamp", false, "✗ NO VALE", "el mensaje cambió");
    ok ? steps.done() : steps.set(3, true);
    lit(ok ? -1 : 3);
  };

  drawGrid(sigCv, { bytes: null, size: 64 });
  rehash(false);
  input.addEventListener("input", () => { rehash(true); verify(); });

  btn("ed-sign").onclick = async () => {
    btn("ed-sign").disabled = true;
    $("ed-stamp").innerHTML = `<span class="mute mini pulse">calculando…</span>`;
    steps.set(0); lit(0); arrows([]);
    await sleep(350);
    steps.set(1); lit(1); arrows([0]);
    prevHash = null;
    const h = sha256(utf8ToBytes(input.value));
    drawGrid(hashCv, { bytes: h, size: 32, animate: true });
    $("ed-hash-note").textContent = `${bytesToHex(h).slice(0, 16)}…`;
    prevHash = h;
    await sleep(700);
    steps.set(2); lit(2); arrows([1]);
    const t = performance.now();
    sig = ed25519.sign(h, sk);
    $("ed-sig-note").textContent = `firmado en ${(performance.now() - t).toFixed(1)} ms`;
    drawGrid(sigCv, { bytes: sig, size: 64, animate: true });
    await sleep(800);
    steps.set(3); lit(3); arrows([2]);
    await sleep(500);
    arrows([]);
    verify();
    btn("ed-sign").disabled = false;
  };
  btn("ed-tamper").onclick = () => {
    const before = input.value;
    input.value = before.replace(/\d+/, (d) => String(Number(d) * 100));
    if (input.value === before) input.value += "!";
    rehash(true);
    verify();
  };
}

/* ================= Curva elíptica ================= */
{
  // Sobre los reales: y² = x³ − 2x + 2, suma de puntos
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
  const P = { x: -1.5, y: Math.sqrt(f(-1.5)) }, Q = { x: 0, y: Math.sqrt(f(0)) };
  const m = (Q.y - P.y) / (Q.x - P.x), rx = m * m - P.x - Q.x, ry = P.y + m * (rx - P.x);
  const pt = (p: { x: number; y: number }, label: string, fill: string, dx = 14) =>
    `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="9" fill="${fill}" stroke="#121316" stroke-width="2"/>` +
    `<text x="${X(p.x) + dx}" y="${Y(p.y) - 14}" font-size="20" fill="#121316">${label}</text>`;
  svg.innerHTML =
    `<line x1="0" y1="${oy}" x2="${W}" y2="${oy}" stroke="#c9c3b5"/><line x1="${ox}" y1="0" x2="${ox}" y2="${H}" stroke="#c9c3b5"/>` +
    `<path d="${up}" fill="none" stroke="#121316" stroke-width="4"/><path d="${down}" fill="none" stroke="#121316" stroke-width="4"/>` +
    `<line class="draw" x1="${X(P.x - 0.3)}" y1="${Y(P.y - 0.3 * m)}" x2="${X(rx + 0.3)}" y2="${Y(ry + 0.3 * m)}" stroke="#5f5e5a" stroke-width="2" stroke-dasharray="6 6"/>` +
    `<line class="draw" style="--i:1" x1="${X(rx)}" y1="${Y(ry)}" x2="${X(rx)}" y2="${Y(-ry)}" stroke="#5f5e5a" stroke-width="2" stroke-dasharray="6 6"/>` +
    pt(P, "G", "#fdda24", -30) + pt(Q, "2G", "#eeebe3") + pt({ x: rx, y: ry }, "", "#eeebe3") + pt({ x: rx, y: -ry }, "G + 2G = 3G", "#121316") +
    `<text x="10" y="${H - 14}" font-size="17" fill="#5f5e5a">Recta por G y 2G → corta la curva → se refleja: 3G</text>`;

  // Módulo 97: y² = x³ + 7 (la ecuación de secp256k1, con un primo diminuto)
  const p = 97;
  const md = (a: number) => ((a % p) + p) % p;
  const inv = (a: number) => { let r = 1, b = md(a), e = p - 2; while (e) { if (e & 1) r = (r * b) % p; b = (b * b) % p; e >>= 1; } return r; };
  type Pt = [number, number] | null;
  const add = (A: Pt, B: Pt): Pt => {
    if (!A) return B; if (!B) return A;
    if (A[0] === B[0] && md(A[1] + B[1]) === 0) return null;
    const l = A[0] === B[0] ? md(3 * A[0] * A[0] * inv(2 * A[1])) : md((B[1] - A[1]) * inv(B[0] - A[0]));
    const x = md(l * l - A[0] - B[0]);
    return [x, md(l * (A[0] - x) - A[1])];
  };
  const pts: [number, number][] = [];
  for (let x = 0; x < p; x++) for (let y = 0; y < p; y++) if (md(y * y - x * x * x - 7) === 0) pts.push([x, y]);
  const orderOf = (g: Pt) => { let q = g, n = 1; while (q) { q = add(q, g); n++; } return n; };
  const G = pts.reduce((best, c) => (orderOf(c) > orderOf(best) ? c : best), pts[0]);
  const N = orderOf(G);
  const fsvg = $("field-svg");
  const FX = (x: number) => 40 + (x / p) * 500, FY = (y: number) => 420 - (y / p) * 400;
  const base =
    `<rect x="40" y="20" width="500" height="400" fill="none" stroke="#c9c3b5"/>` +
    pts.map(([x, y]) => `<circle cx="${FX(x)}" cy="${FY(y)}" r="3.2" fill="#b9b3a5"/>`).join("") +
    `<circle cx="${FX(G[0])}" cy="${FY(G[1])}" r="8" fill="#fdda24" stroke="#121316" stroke-width="2"/><text x="${FX(G[0]) + 12}" y="${FY(G[1]) - 10}" font-size="18" fill="#121316">G</text>` +
    `<text x="40" y="448" font-size="15" fill="#5f5e5a">y² = x³ + 7 (mod 97) · ${pts.length} puntos · G tiene orden ${N}</text>`;
  const layer = document.createElementNS("http://www.w3.org/2000/svg", "g");
  fsvg.innerHTML = base; fsvg.append(layer);
  let secretK = 0, target: Pt = null, busy = false;
  const out = $("cv-out");

  const show = (real: boolean) => {
    svg.style.display = real ? "" : "none";
    fsvg.style.display = real ? "none" : "";
    $("cv-actions").style.display = real ? "none" : "";
    btn("cv-real").classList.toggle("on", real);
    btn("cv-mod").classList.toggle("on", !real);
    out.innerHTML = real ? "" : `<span class="mute">Mismos puntos, pero ahora todo es módulo 97: la curva se vuelve una nube.</span>`;
  };
  btn("cv-real").onclick = () => show(true);
  btn("cv-mod").onclick = () => show(false);

  btn("cv-walk").onclick = async () => {
    if (busy) return; busy = true;
    btn("cv-walk").disabled = btn("cv-guess").disabled = true;
    layer.innerHTML = "";
    secretK = Math.floor(N * 0.45 + Math.random() * N * 0.5);
    let q: Pt = G, prev: Pt = G;
    const delay = Math.max(12, 2200 / secretK);
    for (let i = 2; i <= secretK; i++) {
      q = add(q, G);
      if (!q || !prev) break;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(FX(prev[0]))); line.setAttribute("y1", String(FY(prev[1])));
      line.setAttribute("x2", String(FX(q[0]))); line.setAttribute("y2", String(FY(q[1])));
      line.setAttribute("stroke", "#121316"); line.setAttribute("stroke-width", "1.4"); line.setAttribute("opacity", "0.5");
      layer.append(line);
      [...layer.querySelectorAll("line")].forEach((l, j, all) => l.setAttribute("opacity", String(0.08 + 0.6 * ((j + 1) / all.length) ** 3)));
      out.innerHTML = `sumando G… <b>${i}</b> · G`;
      prev = q;
      await sleep(delay);
    }
    target = q;
    if (target) layer.insertAdjacentHTML("beforeend",
      `<circle cx="${FX(target[0])}" cy="${FY(target[1])}" r="12" fill="#121316"/><circle cx="${FX(target[0])}" cy="${FY(target[1])}" r="20" fill="none" stroke="#121316" stroke-width="2" class="pulse"/>` +
      `<text x="${FX(target[0]) + (target[0] > 60 ? -16 : 16)}" y="${FY(target[1]) + (target[1] > 80 ? 34 : -24)}" text-anchor="${target[0] > 60 ? "end" : "start"}" font-size="18" fill="#121316" paint-order="stroke" stroke="#f8f6f1" stroke-width="5">k · G = (${target[0]}, ${target[1]})</text>`);
    out.innerHTML = `k secreto = <b>${secretK}</b> → llave pública <b>(${target?.[0]}, ${target?.[1]})</b>\n<span class="mute">Ir fue fácil. ¿Puedes adivinar k viendo solo el punto negro?</span>`;
    btn("cv-walk").disabled = btn("cv-guess").disabled = false; busy = false;
  };

  btn("cv-guess").onclick = async () => {
    if (busy || !target) return; busy = true;
    btn("cv-walk").disabled = btn("cv-guess").disabled = true;
    const probe = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    probe.setAttribute("r", "9"); probe.setAttribute("fill", "#e5484d");
    layer.append(probe);
    let q: Pt = G, tries = 1;
    while (q && !(q[0] === target[0] && q[1] === target[1])) {
      q = add(q, G); tries++;
      if (q) { probe.setAttribute("cx", String(FX(q[0]))); probe.setAttribute("cy", String(FY(q[1]))); }
      out.innerHTML = `probando k = ${tries}…`;
      await sleep(Math.max(8, 1800 / secretK));
    }
    out.innerHTML = `Encontrado: k = <b>${tries}</b> después de ${tries} intentos.\n<span class="bad">Aquí había ${N} opciones. En secp256k1 hay ≈ 1.16 × 10⁷⁷: probando mil millones por segundo, tardarías 10⁶⁰ años.</span>`;
    btn("cv-walk").disabled = false; busy = false;
  };
}

/* ================= Romper RSA ================= */
{
  const opts = [32, 48, 64, 80, 96];
  let bits = 64;
  const btns = opts.map((b) => {
    const el = document.createElement("button");
    el.innerHTML = `<span>${b} bits</span>`;
    el.onclick = () => { bits = b; btns.forEach((x, i) => x.classList.toggle("on", opts[i] === b)); };
    $("rsa-bits").insertBefore(el, btn("rsa-go"));
    return el;
  });
  btns[opts.indexOf(bits)].classList.add("on");
  const steps = stepper("rsa-steps", ["Primos", "N público", "Factorizar", "Llave privada", "Firma falsa"]);
  const human = (ms: number) => {
    const s = ms / 1000, y = s / 31_557_600;
    if (y > 1e9) { const e = Math.floor(Math.log10(y / 1e9)); return `≈ 10^${e} mil millones de años`; }
    if (y > 1) return `≈ ${fmt(Math.round(y))} años`;
    if (s > 86400) return `≈ ${fmt(Math.round(s / 86400))} días`;
    if (s > 60) return `≈ ${fmt(Math.round(s / 60))} min`;
    return s < 1 ? `${ms.toFixed(0)} ms` : `${s.toFixed(1)} s`;
  };
  const chart = (measuredBits: number, ms: number) => {
    // Pollard rho necesita ~√p pasos: cada 4 bits extra de N duplican el tiempo.
    const est = (b: number) => Math.max(ms, 0.5) * 2 ** ((b - measuredBits) / 4);
    const rows = [measuredBits, 128, 256, 512, 2048].map((b) => ({ b, t: b === measuredBits ? ms : est(b) }));
    const lo = -1, hi = Math.log10(est(2048));
    const pos = (t: number) => Math.max(1.5, ((Math.log10(Math.max(t, 0.1)) - lo) / (hi - lo)) * 100);
    const uni = pos(4.35e20); // edad del universo en ms
    $("rsa-chart").innerHTML =
      `<span class="k" style="margin-bottom:14px">Mismo método, esta laptop · escala logarítmica</span>` +
      rows.map(({ b, t }) => {
        const w = pos(t), inside = w > 62;
        return `<div class="row"><span>${fmt(b)} bits</span><div class="bar">` +
          (b === 2048 ? `<i class="uni" style="left:${uni}%"></i><i class="unilbl" style="left:${uni}%">edad del universo</i>` : "") +
          `<div class="fillb ${t > 4.35e20 ? "red" : ""}" data-w="${w}"></div>` +
          `<span class="${inside ? "" : "out"}" style="${inside ? "" : `left:calc(${w}% + 8px)`}">${b === measuredBits ? "medido: " : ""}${human(t)}</span></div></div>`;
      }).join("");
    requestAnimationFrame(() => requestAnimationFrame(() =>
      $("rsa-chart").querySelectorAll<HTMLElement>(".fillb").forEach((el) => (el.style.width = `${el.dataset.w}%`))));
  };

  let worker: Worker | null = null;
  btn("rsa-go").onclick = () => {
    worker?.terminate();
    worker = new Worker(new URL("./rsa-worker.ts", import.meta.url), { type: "module" });
    btn("rsa-go").disabled = true;
    $("rsa-split").innerHTML = ""; $("rsa-chart").innerHTML = "";
    $("rsa-n").innerHTML = `<span class="mute mini pulse">buscando dos primos de ${bits / 2} bits…</span>`;
    steps.set(0);
    let n = "", finished = false;
    worker.onmessage = async (ev) => {
      const d = ev.data;
      if (d.type === "key") {
        n = d.n;
        steps.set(1);
        $("rsa-n").innerHTML = `<span class="lbl">N =</span>${n}`;
        await sleep(400);
        if (finished) return;
        steps.set(2);
        $("rsa-meter").classList.add("on");
        $("rsa-count").textContent = "factorizando con Pollard rho…";
      }
      if (d.type === "progress") $("rsa-count").textContent = `${fmt(d.steps)} pasos · ${(d.ms / 1000).toFixed(1)} s`;
      if (d.type === "done") {
        finished = true;
        worker?.terminate();
        await sleep(Math.max(0, 450 - d.ms));
        $("rsa-meter").classList.remove("on");
        steps.set(3);
        $("rsa-split").innerHTML =
          `<div class="factors"><span class="mute mini">=</span><span class="f">${d.p}</span><span class="x">×</span><span class="f" style="animation-delay:.15s">${d.q}</span></div>` +
          `<p class="mini mono">roto en <b class="y">${human(d.ms)}</b> · llave privada d = ${short(d.d, 14)}</p>`;
        await sleep(700);
        steps.done();
        $("rsa-split").insertAdjacentHTML("beforeend", `<div class="stamp-box" style="min-height:0;justify-items:start"><div class="stamp bad">FIRMA FALSIFICADA<small>${d.valid ? "la llave pública la acepta" : "falló"}</small></div></div>`);
        chart(bits, d.ms);
        btn("rsa-go").disabled = false;
      }
    };
    worker.postMessage({ bits });
  };
}

/* ================= ECDSA con k repetido ================= */
{
  const n = secp256k1.Point.Fn.ORDER, G = secp256k1.Point.BASE;
  const mod = (a: bigint) => ((a % n) + n) % n;
  const inv = (a: bigint) => { let [t, nt, r, nr] = [0n, 1n, n, mod(a)]; while (nr) { const q = r / nr; [t, nt] = [nt, t - q * nt]; [r, nr] = [nr, r - q * nr]; } return mod(t); };
  const big = (b: Uint8Array) => BigInt("0x" + bytesToHex(b));
  const hex = (x: bigint) => x.toString(16).padStart(64, "0");
  const steps = stepper("ec-steps", ["Firma 1", "Firma 2", "Misma r", "Despejar k", "Llave"]);
  type Sig = { m: string; z: bigint; r: bigint; s: bigint };
  let state: { d: bigint; a: Sig; b: Sig } | null = null;
  const card = (id: string, sig: Sig, ok: boolean) => {
    const c = $(id);
    c.classList.add("lit");
    c.querySelector(".rchip")!.textContent = hex(sig.r).slice(0, 14) + "…";
    c.querySelector(".sval")!.textContent = hex(sig.s).slice(0, 14) + "…";
    c.querySelector(".valid")!.innerHTML = ok ? `<span class="ok">✓ firma válida</span>` : `<span class="bad">✗</span>`;
  };
  const eq = (label: string, v: string, cls = "") => $("ec-eqs").insertAdjacentHTML("beforeend", `<div class="eq ${cls}"><span>${label}</span><span class="v">${v}</span></div>`);

  btn("ec-sign").onclick = async () => {
    btn("ec-sign").disabled = true; btn("ec-break").disabled = true;
    $("ec-eqs").innerHTML = "";
    ["ec-c1", "ec-c2"].forEach((id) => { const c = $(id); c.classList.remove("lit"); c.querySelector(".rchip")!.classList.remove("match"); c.querySelector(".rchip")!.textContent = "—"; c.querySelector(".sval")!.textContent = "—"; c.querySelector(".valid")!.textContent = ""; });
    $("ec-eq").classList.remove("on");
    const sk = secp256k1.utils.randomSecretKey();
    const d = big(sk), pub = secp256k1.getPublicKey(sk);
    const k = big(secp256k1.utils.randomSecretKey()); // el error: el mismo k en las dos firmas
    const sign = (m: string): Sig => {
      const z = mod(big(sha256(utf8ToBytes(m))));
      const r = mod(G.multiply(k).toAffine().x);
      return { m, z, r, s: mod(inv(k) * (z + r * d)) };
    };
    const ok = (x: Sig) => secp256k1.verify(hexToBytes(hex(x.r) + hex(x.s)), sha256(utf8ToBytes(x.m)), pub, { prehash: false, lowS: false });
    const a = sign("Pago 1 BTC a Ana"), b = sign("Pago 1 BTC a Beto");
    state = { d, a, b };
    steps.set(0); card("ec-c1", a, ok(a));
    await sleep(700);
    steps.set(1); card("ec-c2", b, ok(b));
    await sleep(700);
    steps.set(2);
    document.querySelectorAll("#ecdsa .rchip").forEach((c) => c.classList.add("match"));
    $("ec-eq").classList.add("on");
    eq("¡Misma r!", `<span class="bad">las dos firmas usaron el mismo k</span>`);
    btn("ec-break").disabled = false; btn("ec-sign").disabled = false;
  };
  btn("ec-break").onclick = async () => {
    if (!state) return;
    btn("ec-break").disabled = true;
    const { a, b, d } = state;
    steps.set(3);
    eq("z₁, z₂", "huellas SHA-256 de los dos mensajes (públicas)");
    await sleep(500);
    const t = performance.now();
    const k = mod((a.z - b.z) * inv(a.s - b.s));
    const rec = mod((a.s * k - a.z) * inv(a.r));
    const ms = performance.now() - t;
    eq("k = (z₁−z₂)/(s₁−s₂)", short(hex(k), 16));
    await sleep(700);
    steps.set(4);
    eq("llave = (s₁·k−z₁)/r", `<b class="bad">${short(hex(rec), 16)}</b>`, "key");
    await sleep(500);
    eq("original (secreta)", short(hex(d), 16));
    await sleep(300);
    rec === d ? steps.done() : steps.set(4, true);
    eq("", `<div class="stamp bad" style="display:inline-block">LLAVE ROBADA<small>coincide · calculada en ${ms.toFixed(2)} ms</small></div>`);
  };
}

/* ================= Tamaños ================= */
{
  const rows: [string, number, number, string][] = [
    ["Ed25519", 32, 64, "Stellar, Solana hoy"],
    ["Falcon-512", 897, 666, "FN-DSA, en estandarización"],
    ["ML-DSA-44", 1312, 2420, "FIPS 204 · verificación nativa en Stellar"],
    ["SLH-DSA-128s", 32, 7856, "FIPS 205 · basada solo en hashes"],
  ];
  $("sizes").innerHTML = rows.map(([name, pk, sig, note]) => {
    const cells = (b: number, cls: string) => `<i class="${cls}"></i>`.repeat(Math.max(1, Math.round(b / 32)));
    return `<div style="align-items:flex-start"><span class="k">${name}</span>` +
      `<div style="display:flex;flex-direction:column;gap:6px">` +
      `<div class="blocks ${name === "ML-DSA-44" ? "y" : ""}">${cells(pk, "pk")}${cells(sig, "")}</div>` +
      `<span class="mono mute" style="font-size:clamp(13px,1vw,16px)">llave ${fmt(pk)} B · firma ${fmt(sig)} B · ${note}</span></div></div>`;
  }).join("");
}

/* ================= Wallets guardadas en este navegador ================= */
// Solo testnet. La semilla de 32 bytes regenera la llave ML-DSA-44 completa (FIPS 204 keygen determinista).
type Saved = { scheme: "ML-DSA-44"; seed: string; publicKey: string; wallet: string; feePayer?: string; tokenId?: number; tx?: string; created: string };
const STORE = "poap-gdg:pq-wallets";
const loadWallets = (): Saved[] => { try { return JSON.parse(localStorage.getItem(STORE) ?? "[]"); } catch { return []; } };
const saveWallets = (w: Saved[]) => { localStorage.setItem(STORE, JSON.stringify(w)); renderVault(); };
function upsertWallet(entry: Partial<Saved> & { wallet: string }) {
  const all = loadWallets();
  const i = all.findIndex((w) => w.wallet === entry.wallet);
  if (i >= 0) all[i] = { ...all[i], ...entry }; else all.unshift(entry as Saved);
  saveWallets(all);
}
function renderVault() {
  const all = loadWallets();
  const el = $("vault");
  if (!all.length) { el.innerHTML = ""; return; }
  el.innerHTML =
    `<div class="vault-head"><span class="k">Guardadas en este navegador · ${all.length}</span><span class="mini mute">Solo testnet. Quien tenga la llave privada controla la wallet: no la compartas.</span></div>` +
    `<div class="vlist">` + all.map((w, i) => `<div class="vrow" data-i="${i}">
      <div class="vinfo"><a class="mono" href="${EXPLORER}/contract/${w.wallet}" target="_blank" rel="noopener">${short(w.wallet, 8)}</a>
        <span class="mini mute">${w.tokenId ? `<b class="y">Badge #${w.tokenId}</b> · ` : ""}${new Date(w.created).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</span></div>
      <div class="btns"><button data-a="show">Ver llave privada</button><button data-a="copy">Copiar</button><button data-a="export">Exportar .json</button><button data-a="use">Usar</button><button data-a="del" title="Olvidar">✕</button></div>
      <div class="secret" hidden><span class="k">Semilla ML-DSA-44 (32 bytes) · llave privada</span><code>${w.seed}</code></div>
    </div>`).join("") + `</div>`;
}
document.addEventListener("click", async (ev) => {
  const b = (ev.target as HTMLElement).closest<HTMLButtonElement>("#vault button[data-a]");
  if (!b) return;
  const row = b.closest<HTMLElement>(".vrow")!;
  const all = loadWallets(), w = all[Number(row.dataset.i)];
  const file = JSON.stringify({ scheme: w.scheme, seed: w.seed, publicKey: w.publicKey, wallet: w.wallet, feePayer: w.feePayer }, null, 2);
  switch (b.dataset.a) {
    case "show": {
      const sec = row.querySelector<HTMLElement>(".secret")!;
      sec.hidden = !sec.hidden;
      b.textContent = sec.hidden ? "Ver llave privada" : "Ocultar";
      break;
    }
    case "copy":
      await navigator.clipboard.writeText(w.seed);
      b.textContent = "✓ Copiada"; setTimeout(() => (b.textContent = "Copiar"), 1500);
      break;
    case "export": {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([file], { type: "application/json" }));
      a.download = ".llave-pq.json";
      a.click();
      URL.revokeObjectURL(a.href);
      break;
    }
    case "use":
      pqSeed = hexToBytes(w.seed);
      pqKeys = ml_dsa44.keygen(pqSeed);
      b.textContent = "✓ En uso"; setTimeout(() => (b.textContent = "Usar"), 1500);
      break;
    case "del":
      if (confirm("¿Olvidar esta wallet? Si no exportaste la llave, no podrás volver a firmar con ella.")) { all.splice(Number(row.dataset.i), 1); saveWallets(all); }
      break;
  }
});

/* ================= ML-DSA en el navegador ================= */
let pqSeed: Uint8Array | null = null;
let pqKeys: { publicKey: Uint8Array; secretKey: Uint8Array } | null = null;
const newPqKeys = () => { pqSeed = crypto.getRandomValues(new Uint8Array(32)); pqKeys = ml_dsa44.keygen(pqSeed); return pqKeys; };
{
  const steps = stepper("pq-steps", ["Crear llave", "Firmar", "Verificar"]);
  const pkCv = $<HTMLCanvasElement>("pq-pk"), sigCv = $<HTMLCanvasElement>("pq-sig"), edCv = $<HTMLCanvasElement>("pq-ed");
  drawGrid(pkCv, { bytes: null, size: 1312 });
  drawGrid(sigCv, { bytes: null, size: 2420 });
  drawGrid(edCv, { bytes: null, size: 64 });
  let sig: Uint8Array | null = null, signedMsg = "";
  const msgBytes = () => utf8ToBytes(signedMsg);

  btn("pq-keygen").onclick = () => {
    const t = performance.now();
    const keys = newPqKeys();
    sig = null;
    drawGrid(pkCv, { bytes: keys.publicKey, size: 1312, animate: true });
    drawGrid(sigCv, { bytes: null, size: 2420 });
    drawGrid(edCv, { bytes: null, size: 64 });
    $("pq-stamp").innerHTML = `<span class="mute mini">llave creada en ${(performance.now() - t).toFixed(0)} ms</span>`;
    $("pq-note").textContent = "también se usa en la siguiente sección";
    steps.set(1);
    btn("pq-sign").disabled = false; btn("pq-tamper").disabled = true;
  };
  btn("pq-sign").onclick = async () => {
    if (!pqKeys) return;
    signedMsg = $<HTMLInputElement>("pq-msg").value;
    const t = performance.now();
    sig = ml_dsa44.sign(msgBytes(), pqKeys.secretKey);
    const ms = performance.now() - t;
    drawGrid(sigCv, { bytes: sig, size: 2420, animate: true });
    const edKey = ed25519.utils.randomSecretKey();
    drawGrid(edCv, { bytes: ed25519.sign(msgBytes(), edKey), size: 64, animate: true });
    steps.set(2);
    $("pq-stamp").innerHTML = `<span class="mute mini pulse">verificando…</span>`;
    await sleep(900);
    const ok = ml_dsa44.verify(sig, msgBytes(), pqKeys.publicKey);
    stamp("pq-stamp", ok, ok ? "✓ VÁLIDA" : "✗", `firmada en ${ms.toFixed(0)} ms`);
    $("pq-note").textContent = `${Math.round(sig.length / 64)}× el tamaño de Ed25519`;
    if (ok) steps.done();
    btn("pq-tamper").disabled = false;
  };
  btn("pq-tamper").onclick = () => {
    if (!pqKeys || !sig) return;
    const bad = sig.slice();
    const i = Math.floor(Math.random() * bad.length);
    bad[i] ^= 0x01;
    drawGrid(sigCv, { bytes: bad, size: 2420, hot: i });
    const ok = ml_dsa44.verify(bad, msgBytes(), pqKeys.publicKey);
    stamp("pq-stamp", ok, ok ? "✓" : "✗ RECHAZADA", "cambié 1 bit");
    $("pq-note").innerHTML = `byte #${fmt(i)}: 0x${sig[i].toString(16).padStart(2, "0")} → <span class="bad">0x${bad[i].toString(16).padStart(2, "0")}</span>`;
    steps.set(2, true);
  };
}

/* ================= Wallet post-cuántica en testnet ================= */
{
  const stages: [string, string][] = [
    ["Cuenta que paga la comisión", "Friendbot regala XLM de prueba"],
    ["Desplegar tu smart wallet", "contrato pq-account con tu llave de 1,312 bytes"],
    ["Simular POAP.mint(tu wallet)", "la red dice qué autorización necesita"],
    ["Firmar con ML-DSA-44", "en tu navegador, con tu llave privada"],
    ["Validadores ejecutan __check_auth", "ml_dsa_44_verify dentro del contrato"],
    ["Badge acuñado", "queda escrito en el ledger"],
  ];
  const tl = $("w-tl");
  const render = () => (tl.innerHTML = stages.map(([t, d], i) => `<li><span class="dot">${i + 1}</span><div><div class="t">${t}</div><div class="d">${d}</div></div></li>`).join(""));
  render();
  const items = () => [...tl.children] as HTMLLIElement[];
  const set = (stage: number, fail = false) => items().forEach((li, j) => {
    li.className = j < stage ? "done" : j === stage ? (fail ? "fail" : "active") : "";
    li.querySelector(".dot")!.textContent = j < stage ? "✓" : j === stage && fail ? "✗" : String(j + 1);
  });
  const detail = (stage: number, html: string) => (items()[stage].querySelector(".d")!.innerHTML = html);
  const link = (kind: "tx" | "contract", id: string) => `<a href="${EXPLORER}/${kind}/${id}" target="_blank" rel="noopener">${short(id, 8)}</a>`;

  const run = async (tamper: boolean) => {
    const btns = [btn("w-go"), btn("w-bad")];
    btns.forEach((b) => (b.disabled = true));
    render();
    $("w-result").innerHTML = "";
    if (!pqKeys || !pqSeed) newPqKeys();
    const seed = bytesToHex(pqSeed!), publicKey = bytesToHex(pqKeys!.publicKey);
    let stage = 0, wallet = "";
    try {
      await pqWalletMint(pqKeys!, (st, msg, data) => {
        stage = st;
        set(st);
        if (data?.wallet) {
          wallet = String(data.wallet);
          detail(1, `wallet ${link("contract", wallet)} · guardada en este navegador`);
          upsertWallet({ scheme: "ML-DSA-44", seed, publicKey, wallet, feePayer: String(data.feePayer), created: new Date().toISOString() });
          set(2);
        }
        else if (data?.bytes) detail(3, `${fmt(Number(data.bytes))} bytes en ${data.ms} ms${tamper ? ' · <span class="bad">1 byte alterado a propósito</span>' : ""}`);
        else if (data?.tokenId) {
          detail(4, `${fmt(Number(data.cpu))} instrucciones de CPU`);
          detail(5, `tx ${link("tx", String(data.tx))}`);
          set(6);
          upsertWallet({ wallet, tokenId: Number(data.tokenId), tx: String(data.tx) });
          $("w-result").innerHTML = `<img src="/badge.svg" alt="Badge del POAP" /><div><span class="k">Acuñado con firma post-cuántica</span><div class="big y">Badge #${data.tokenId}</div></div>`;
        } else if (st !== 1 || !msg.startsWith("Wallet")) detail(st, esc(msg));
      }, { tamper });
      refreshTotal();
    } catch (e) {
      const msg = String(e);
      if (tamper && /Auth|InvalidAction/.test(msg)) {
        set(4, true);
        detail(4, "Error(Auth, InvalidAction): la firma no corresponde a la llave");
        $("w-result").innerHTML = `<div class="stamp bad" style="font-size:clamp(20px,2vw,30px)">✗ RECHAZADA POR LA RED<small>nadie puede firmar por tu wallet sin tu llave</small></div>`;
      } else {
        set(stage, true);
        detail(stage, esc(msg.slice(0, 180)));
      }
    } finally {
      btns.forEach((b) => (b.disabled = false));
    }
  };
  renderVault();
  const last = loadWallets()[0];
  if (last) { pqSeed = hexToBytes(last.seed); pqKeys = ml_dsa44.keygen(pqSeed); }
  btn("w-go").onclick = () => run(false);
  btn("w-bad").onclick = () => run(true);
}
