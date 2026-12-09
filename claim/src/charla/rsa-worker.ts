// Factoriza fuera del hilo principal para que la página no se congele.
import { modInv, modPow, pollardBrent, rsaKey } from "./rsa-math.js";

self.onmessage = (ev: MessageEvent<{ bits: number }>) => {
  const { bits } = ev.data;
  const key = rsaKey(bits);
  self.postMessage({ type: "key", n: key.n.toString(), bits });
  const t0 = performance.now();
  let last = 0;
  const p = pollardBrent(key.n, (steps) => {
    const now = performance.now();
    if (now - last > 120) { last = now; self.postMessage({ type: "progress", steps, ms: now - t0 }); }
  });
  const ms = performance.now() - t0;
  const q = key.n / p;
  const d = modInv(key.e, (p - 1n) * (q - 1n));
  // Falsificamos una firma: m^d mod n, y la verificamos con la llave pública.
  const m = 424242n % key.n;
  const sig = modPow(m, d, key.n);
  const valid = modPow(sig, key.e, key.n) === m;
  self.postMessage({ type: "done", p: p.toString(), q: q.toString(), d: d.toString(), ms, sig: sig.toString(), valid });
};
