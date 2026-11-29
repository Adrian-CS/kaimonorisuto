// Genera wrangler.local.jsonc: la misma configuración sin Workers AI, para
// probar en local y en CI. La IA siempre va contra Cloudflare (no hay versión
// local) y sin credenciales el servidor local no arranca. Sin ella, la opción
// de leer tickets con IA simplemente no aparece.
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync("wrangler.jsonc", "utf8");
const out = src.replace(/\n[ \t]*\/\/ Workers AI[^\n]*(\n[ \t]*\/\/[^\n]*)*\n[ \t]*"ai": \{[^}]*\},?/, "");
if (out === src && /"ai"\s*:/.test(src)) {
  console.error("wrangler-local: no he encontrado el bloque de Workers AI");
  process.exit(1);
}
writeFileSync("wrangler.local.jsonc", out);
