// Genera vectores de prueba ML-DSA-44 para los tests en Rust del contrato.
// Sirve también para comprobar que la firma de @noble/post-quantum es la
// misma que verifica la red (host function verify_sig_ml_dsa_44).
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";
import { mkdirSync, writeFileSync } from "node:fs";

const out = new URL("../contracts/pq-account/test-vectors/", import.meta.url);
mkdirSync(out, { recursive: true });

const seed = new Uint8Array(32).fill(7);               // determinista: solo para tests
const { publicKey, secretKey } = ml_dsa44.keygen(seed);
const payload = new Uint8Array(32).map((_, i) => i);   // simula el hash que firma __check_auth
const signature = ml_dsa44.sign(payload, secretKey);

if (!ml_dsa44.verify(signature, payload, publicKey)) throw new Error("la firma no verifica");
writeFileSync(new URL("public_key.bin", out), publicKey);
writeFileSync(new URL("payload.bin", out), payload);
writeFileSync(new URL("signature.bin", out), signature);
console.log(`ML-DSA-44 · llave pública ${publicKey.length} B · firma ${signature.length} B`);
