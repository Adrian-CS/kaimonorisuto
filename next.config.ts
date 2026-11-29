import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La app no usa next/image (las fotos ya se comprimen en el navegador y se
  // sirven desde R2), así que se apaga el optimizador de imágenes: sin él no
  // existe el endpoint /_next/image, que ha tenido fallos graves (SSRF, RCE
  // con SVG). Menos superficie expuesta.
  images: { unoptimized: true },
  // Versión de este build (el commit en CI). El cliente la compara con la del
  // servidor para saber que hay una versión nueva: las PWA de iOS vuelven del
  // segundo plano sin recargar y se quedarían con el código viejo.
  env: { NEXT_PUBLIC_BUILD_ID: process.env.GITHUB_SHA?.slice(0, 7) ?? "dev" },
};

export default nextConfig;

// Permite usar los bindings de Cloudflare (D1, R2) durante `next dev`.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
// Sin bindings remotos: Workers AI siempre lo es, y en local o en CI no hay
// credenciales (la IA solo funciona desplegada).
initOpenNextCloudflareForDev({ remoteBindings: false });
