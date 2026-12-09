// El SDK de Stellar usa Buffer (API de Node). En el navegador no existe:
// lo definimos antes de cargar cualquier otro módulo.
import { Buffer } from "buffer";

const g = globalThis as unknown as { Buffer?: typeof Buffer; global?: typeof globalThis };
g.Buffer ??= Buffer;
g.global ??= globalThis;
