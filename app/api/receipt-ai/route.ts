import { requireMe } from "@/lib/auth";
import type { Me } from "@/lib/types";
import { fail, handler, json } from "@/lib/api";
import { getDb, getEnv } from "@/lib/db";
import {
  AI_DAILY_LIMIT,
  VISION_MODELS,
  buildPrompt,
  isQuotaError,
  parseAiReceipt,
  receiptText,
} from "@/lib/receiptAi";

export const dynamic = "force-dynamic";

const MAX_BYTES = 4 * 1024 * 1024;
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Leer tickets con IA es solo para quien creó el hogar (la primera cuenta):
 * así la cuota gratuita de Workers AI no se reparte.
 */
async function allowed(me: Me): Promise<boolean> {
  const env = await getEnv();
  if (!env.AI) return false;
  const first = await (await getDb())
    .prepare("SELECT id FROM users WHERE household_id = ? ORDER BY created_at, id LIMIT 1")
    .bind(me.householdId)
    .first<{ id: string }>();
  return first?.id === me.userId;
}

async function usedToday(userId: string): Promise<number> {
  const row = await (await getDb())
    .prepare("SELECT count FROM ai_usage WHERE user_id = ? AND day = ?")
    .bind(userId, today())
    .first<{ count: number }>();
  return row?.count ?? 0;
}

/** Si la opción está disponible para quien pregunta, y cuántas lecturas le quedan hoy. */
export const GET = handler(async () => {
  const me = await requireMe();
  if (!(await allowed(me))) return json({ allowed: false });
  return json({ allowed: true, left: Math.max(0, AI_DAILY_LIMIT - (await usedToday(me.userId))) });
});

/** Foto del ticket (campo `photo`) → texto para «Pegar precios». */
export const POST = handler(async (req: Request) => {
  const me = await requireMe();
  if (!(await allowed(me))) return fail("forbidden", 403);
  if ((await usedToday(me.userId)) >= AI_DAILY_LIMIT) return fail("ai_daily_limit", 429);

  const form = await req.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!photo || typeof photo === "string") return fail("photo_required");
  if (photo.size > MAX_BYTES) return fail("photo_too_big", 413);
  const type = photo.type === "image/png" || photo.type === "image/webp" ? photo.type : "image/jpeg";
  const bytes = new Uint8Array(await photo.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const dataUri = `data:${type};base64,${btoa(bin)}`;

  // Nombres de la lista y de «lo de siempre», y las tiendas: el modelo los usa
  // tal cual si reconoce el producto, para que la revisión salga emparejada.
  const db = await getDb();
  const [names, stores] = await Promise.all([
    db
      .prepare(
        `SELECT name FROM items WHERE household_id = ?1
         UNION SELECT name FROM products WHERE household_id = ?1 LIMIT 300`,
      )
      .bind(me.householdId)
      .all<{ name: string }>(),
    db.prepare("SELECT name FROM stores WHERE household_id = ?").bind(me.householdId).all<{ name: string }>(),
  ]);
  const prompt = buildPrompt(
    (names.results ?? []).map((r) => r.name),
    (stores.results ?? []).map((r) => r.name),
  );

  const ai = (await getEnv()).AI!;
  let lastError: unknown = null;
  for (const model of VISION_MODELS) {
    try {
      const out = (await ai.run(model as Parameters<typeof ai.run>[0], {
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: dataUri } },
            ],
          },
        ],
        max_tokens: 2048,
        temperature: 0,
      } as never)) as { response?: unknown };

      const receipt = parseAiReceipt(out?.response ?? out);
      if (!receipt || receipt.items.length === 0) {
        lastError = new Error(`sin líneas (${model})`);
        continue;
      }
      await db
        .prepare(
          `INSERT INTO ai_usage (user_id, day, count) VALUES (?, ?, 1)
           ON CONFLICT (user_id, day) DO UPDATE SET count = count + 1`,
        )
        .bind(me.userId, today())
        .run();
      const { text, check } = receiptText(receipt);
      return json({ text, check, model, left: AI_DAILY_LIMIT - (await usedToday(me.userId)) });
    } catch (err) {
      console.error("receipt-ai", model, err);
      if (isQuotaError(err)) return fail("ai_quota", 429);
      lastError = err;
    }
  }
  console.error("receipt-ai: ningún modelo", lastError);
  return fail("ai_failed", 502);
});
