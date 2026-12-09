// Genera tu llave ML-DSA-44 y la guarda en pq/.llave-pq.json (no se sube a git).
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

const file = new URL(".llave-pq.json", import.meta.url);
if (existsSync(file) && !process.argv.includes("--force")) {
  console.error("Ya existe pq/.llave-pq.json. Usa --force para reemplazarla.");
  process.exit(1);
}
const seed = randomBytes(32);
const { publicKey } = ml_dsa44.keygen(seed);
const hex = (b) => Buffer.from(b).toString("hex");
writeFileSync(file, JSON.stringify({ scheme: "ML-DSA-44", seed: hex(seed), publicKey: hex(publicKey) }, null, 2));
console.log(`Llave ML-DSA-44 creada. Pública: ${publicKey.length} bytes (la de Ed25519 mide 32).`);
console.log("\nSiguiente paso: npm run deploy");
