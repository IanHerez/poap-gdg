// Aritmética para el demo de RSA: primos aleatorios y factorización con Pollard-Brent.
// Funciona en BigInt, sin dependencias, en el navegador o en Node.

export const modPow = (b: bigint, e: bigint, m: bigint): bigint => {
  let r = 1n;
  b %= m;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return r;
};

export const gcd = (a: bigint, b: bigint): bigint => {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
};

export const modInv = (a: bigint, m: bigint): bigint => {
  let [t, nt, r, nr] = [0n, 1n, m, ((a % m) + m) % m];
  while (nr) {
    const q = r / nr;
    [t, nt] = [nt, t - q * nt];
    [r, nr] = [nr, r - q * nr];
  }
  return ((t % m) + m) % m;
};

function randomBits(bits: number): bigint {
  const bytes = new Uint8Array(Math.ceil(bits / 8));
  crypto.getRandomValues(bytes);
  let x = 0n;
  for (const b of bytes) x = (x << 8n) | BigInt(b);
  x &= (1n << BigInt(bits)) - 1n;
  return x | (1n << BigInt(bits - 1)) | 1n; // bit alto encendido e impar
}

export function isProbablePrime(n: bigint): boolean {
  if (n < 2n) return false;
  for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n, s = 0;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let comp = true;
    for (let i = 1; i < s; i++) {
      x = (x * x) % n;
      if (x === n - 1n) { comp = false; break; }
    }
    if (comp) return false;
  }
  return true;
}

export function randomPrime(bits: number): bigint {
  for (;;) {
    const c = randomBits(bits);
    if (isProbablePrime(c)) return c;
  }
}

/** Genera una llave RSA de juguete con módulo de `bits` bits. */
export function rsaKey(bits: number) {
  const e = 65537n;
  for (;;) {
    const p = randomPrime(Math.ceil(bits / 2));
    const q = randomPrime(Math.floor(bits / 2));
    if (p === q) continue;
    const phi = (p - 1n) * (q - 1n);
    if (gcd(e, phi) !== 1n) continue;
    return { n: p * q, e, p, q };
  }
}

/**
 * Pollard rho con la mejora de Brent. Encuentra un factor de n en ~√p pasos,
 * donde p es el factor más pequeño. `onProgress` recibe el número de pasos.
 */
export function pollardBrent(n: bigint, onProgress?: (steps: number) => void): bigint {
  if (n % 2n === 0n) return 2n;
  const m = 128n;
  for (let c = 1n; ; c++) {
    let y = 2n, g = 1n, r = 1n, q = 1n, x = 0n, ys = 0n, steps = 0;
    const f = (v: bigint) => (v * v + c) % n;
    while (g === 1n) {
      x = y;
      for (let i = 0n; i < r; i++) y = f(y);
      let k = 0n;
      while (k < r && g === 1n) {
        ys = y;
        const lim = m < r - k ? m : r - k;
        for (let i = 0n; i < lim; i++) {
          y = f(y);
          const diff = x > y ? x - y : y - x;
          q = (q * diff) % n;
        }
        g = gcd(q, n);
        k += m;
        steps += Number(lim);
      }
      r *= 2n;
      onProgress?.(steps);
    }
    if (g === n) {
      do {
        ys = f(ys);
        g = gcd(x > ys ? x - ys : ys - x, n);
      } while (g === 1n);
    }
    if (g !== n) return g;
  }
}
