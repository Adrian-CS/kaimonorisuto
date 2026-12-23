import type { Ai, D1Database, R2Bucket, Fetcher } from "@cloudflare/workers-types";

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database;
      PHOTOS: R2Bucket;
      ASSETS: Fetcher;
      /** Workers AI (leer tickets). Opcional: sin él la opción no aparece. */
      AI?: Ai;
      /** Claves VAPID para las notificaciones (secrets; opcionales). */
      VAPID_PUBLIC_KEY?: string;
      VAPID_PRIVATE_KEY?: string;
      VAPID_SUBJECT?: string;
      /** Código para crear listas nuevas (secret). Sin él no se pueden crear listas, solo unirse a una. */
      SIGNUP_CODE?: string;
    }
  }

  interface CloudflareEnv extends Cloudflare.Env {}
}

export {};
