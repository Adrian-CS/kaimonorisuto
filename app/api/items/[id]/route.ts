import { receiptDate } from "@/lib/prices";
import { requireMe } from "@/lib/auth";
import { fail, handler, json, opt } from "@/lib/api";
import { getDb, now } from "@/lib/db";
import { nameKey } from "@/lib/money";
import { deletePhotoIfUnused } from "@/lib/photos";
import {
  addStoreFromReceipt,
  ensureCategory,
  ownPhotoKey,
  recordPrice,
  recordItemEvent,
  recordPurchase,
  rememberPrice,
  parseIds,
  storeIdsFromBody,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const OPTIONAL_FIELDS = ["qty", "note"] as const;

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const me = await requireMe();
  const { id } = await ctx.params;
  const body = (await req.json()) as Record<string, unknown>;

  const sets: string[] = [];
  const values: (string | number | null)[] = [];

  let renamed: { from: string; to: string } | null = null;
  if ("name" in body) {
    const name = opt(body.name);
    if (!name) return fail("item_name_required");
    sets.push("name = ?");
    values.push(name);
    const old = await (await getDb())
      .prepare("SELECT name FROM items WHERE id = ? AND household_id = ?")
      .bind(id, me.householdId)
      .first<{ name: string }>();
    if (old && nameKey(old.name) !== nameKey(name)) renamed = { from: old.name, to: name };
  }
  for (const f of OPTIONAL_FIELDS) {
    if (f in body) {
      sets.push(`${f} = ?`);
      values.push(opt(body[f]));
    }
  }
  const storeIds = await storeIdsFromBody(me.householdId, body);
  if (storeIds) {
    sets.push("store_ids = ?");
    values.push(JSON.stringify(storeIds));
  }
  if ("photo_key" in body) {
    sets.push("photo_key = ?");
    values.push(ownPhotoKey(me.householdId, body.photo_key));
  }
  if ("category" in body) {
    // Una categoría nueva escrita aquí también entra en la lista del hogar.
    const c = opt(body.category);
    sets.push("category = ?");
    values.push(c ? (await ensureCategory(me.householdId, c)).name : null);
  }
  if ("price" in body) {
    const p = body.price;
    sets.push("price = ?");
    values.push(typeof p === "number" && p >= 0 ? Math.round(p) : null);
  }
  if ("done" in body) {
    sets.push("done = ?");
    values.push(body.done ? 1 : 0);
  }
  if ("sort_order" in body) {
    sets.push("sort_order = ?");
    values.push(Number(body.sort_order) || 0);
  }
  if (!sets.length) return fail("nothing_to_update");

  sets.push("updated_at = ?");
  values.push(now());

  const db = await getDb();

  // Si cambia la foto, la anterior se borra cuando nadie más la use.
  const before =
    "photo_key" in body
      ? await db
          .prepare("SELECT photo_key FROM items WHERE id = ? AND household_id = ?")
          .bind(id, me.householdId)
          .first<{ photo_key: string | null }>()
      : null;

  // Para los patrones del repaso: si de verdad cambia de tachado a no.
  const wasDone =
    "done" in body
      ? await db
          .prepare("SELECT done FROM items WHERE id = ? AND household_id = ?")
          .bind(id, me.householdId)
          .first<{ done: number }>()
      : null;

  const res = await db
    .prepare(
      `UPDATE items SET ${sets.join(", ")} WHERE id = ? AND household_id = ?`,
    )
    .bind(...values, id, me.householdId)
    .run();

  if (!res.meta.changes) return fail("not_found", 404);

  // Renombrar un artículo se lleva su historial de precios al nombre nuevo.
  if (renamed)
    await db
      .prepare("UPDATE price_history SET name_key = ? WHERE household_id = ? AND name_key = ?")
      .bind(nameKey(renamed.to), me.householdId, nameKey(renamed.from))
      .run();

  // Comprado: entra (o se actualiza) en el histórico de frecuentes.
  if ("done" in body && body.done) await recordPurchase(me.householdId, id);
  // Y en los patrones: comprado, o vuelve a hacer falta. Si viene de un
  // ticket con fecha, la compra cuenta ese día (más abajo).
  if (wasDone && Boolean(wasDone.done) !== Boolean(body.done) && !receiptDate(body.price_at)) {
    const row = await db
      .prepare("SELECT name FROM items WHERE id = ?")
      .bind(id)
      .first<{ name: string }>();
    if (row) await recordItemEvent(me.householdId, row.name, body.done ? "bought" : "needed");
  }

  if (before?.photo_key && before.photo_key !== ownPhotoKey(me.householdId, body.photo_key))
    await deletePhotoIfUnused(me.householdId, before.photo_key);

  // Recuerda el precio para la próxima vez que se añada este producto.
  if (typeof body.price === "number" && body.price > 0) {
    const row = await db
      .prepare("SELECT name, store_ids FROM items WHERE id = ?")
      .bind(id)
      .first<{ name: string; store_ids: string }>();
    // Si viene de un ticket, `price_store_id` dice de qué tienda es; si no,
    // el precio va con la tienda principal del artículo.
    const fromReceipt =
      typeof body.price_store_id === "string"
        ? (await storeIdsFromBody(me.householdId, { store_ids: [body.price_store_id] }))?.[0]
        : undefined;
    if (row) {
      const store = fromReceipt ?? parseIds(row.store_ids)[0] ?? null;
      const price = Math.round(body.price);
      // Al historial, con lo que ponía el ticket si viene de uno («豚こま»
      // apuntado en «肉») y el día del ticket: de ahí sale la mediana que se
      // enseña en la lista.
      const label =
        typeof body.price_label === "string" ? body.price_label.trim().slice(0, 80) || null : null;
      const newest = await recordPrice(
        me.householdId, row.name, price, store, label, receiptDate(body.price_at),
      );
      // Un ticket atrasado no pisa el precio que se sugiere la próxima vez.
      if (newest) await rememberPrice(me.householdId, row.name, store, price);
      // Un ticket es una compra: cuenta para los patrones el día del ticket.
      if (typeof body.price_label === "string")
        await recordItemEvent(me.householdId, row.name, "bought", receiptDate(body.price_at) ?? now());
      // Comprado en esa tienda: queda como una de las suyas.
      if (fromReceipt) await addStoreFromReceipt(me.householdId, id, row.name, fromReceipt);
    }
  }

  return json({ ok: true });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const me = await requireMe();
  const { id } = await ctx.params;
  const db = await getDb();

  const row = await db
    .prepare("SELECT photo_key FROM items WHERE id = ? AND household_id = ?")
    .bind(id, me.householdId)
    .first<{ photo_key: string | null }>();
  // Ya no existe: es un reintento (la cola lo vuelve a mandar si la respuesta
  // se perdió, p. ej. al recargar justo después de borrar). Ya está hecho.
  if (!row) return json({ ok: true });

  await db
    .prepare("DELETE FROM items WHERE id = ? AND household_id = ?")
    .bind(id, me.householdId)
    .run();

  // Limpia la foto de R2 si ya no la usa ningún otro artículo.
  await deletePhotoIfUnused(me.householdId, row.photo_key);

  return json({ ok: true });
});
