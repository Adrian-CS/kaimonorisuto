import { requireMe } from "@/lib/auth";
import { clientId, fail, handler, json, opt } from "@/lib/api";
import { getDb, newId, now } from "@/lib/db";
import { ensureCategory, ownPhotoKey, recallPrice, recordItemEvent, storeIdsFromBody } from "@/lib/queries";
import { notifyHousehold } from "@/lib/notify";
import { sweepOrphanPhotos } from "@/lib/photos";

export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request) => {
  const me = await requireMe();
  const body = (await req.json()) as Record<string, unknown>;

  const name = opt(body.name);
  if (!name) return fail("item_name_required");

  const db = await getDb();
  const t = now();
  // El cliente manda su propio id para poder crear artículos sin conexión.
  // Si ya existe es un reintento de algo que sí llegó: no se duplica.
  const id = clientId(body.id) ?? newId();
  const existing = await db
    .prepare("SELECT price FROM items WHERE id = ? AND household_id = ?")
    .bind(id, me.householdId)
    .first<{ price: number | null }>();
  if (existing) return json({ id, price: existing.price });
  const storeIds = (await storeIdsFromBody(me.householdId, body)) ?? [];
  const rawCategory = opt(body.category);
  const category = rawCategory
    ? (await ensureCategory(me.householdId, rawCategory)).name
    : null;

  // Nuevos artículos arriba del todo.
  const min = await db
    .prepare("SELECT MIN(sort_order) AS m FROM items WHERE household_id = ?")
    .bind(me.householdId)
    .first<{ m: number | null }>();
  const sortOrder = (min?.m ?? 0) - 1;

  // Si ya compramos esto antes, arrastramos el último precio conocido.
  const price =
    typeof body.price === "number"
      ? body.price
      : await recallPrice(me.householdId, name, storeIds[0] ?? null);

  await db
    .prepare(
      `INSERT INTO items
        (id, household_id, name, qty, category, note, store_ids, photo_key, price, done, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    )
    .bind(
      id,
      me.householdId,
      name,
      opt(body.qty),
      category,
      opt(body.note),
      JSON.stringify(storeIds),
      ownPhotoKey(me.householdId, body.photo_key),
      price,
      sortOrder,
      t,
      t,
    )
    .run();

  // Añadir a la lista es que hace falta (para los patrones del repaso).
  await recordItemEvent(me.householdId, name, "needed");

  // Solo avisa si quien añade lo ha pedido expresamente.
  if (body.notify === true) {
    await notifyHousehold(me.householdId, me.userId, {
      itemId: id,
      itemName: name,
      byName: me.userName,
      kind: "added",
    });
  }

  return json({ id, price });
});

/**
 * Borra en bloque todos los artículos ya comprados, y de paso barre las fotos
 * que se hayan quedado sin artículo.
 */
export const DELETE = handler(async (req: Request) => {
  const me = await requireMe();
  const body = (await req.json().catch(() => ({}))) as { ids?: unknown };
  const db = await getDb();

  // Con `ids`, solo esos (los que veía como comprados quien pulsó el botón):
  // si el borrado llega tarde desde la cola, no se lleva lo que se haya
  // marcado mientras. Sin `ids` (clientes antiguos), todos los comprados.
  if (Array.isArray(body.ids)) {
    const ids = body.ids.filter((x): x is string => typeof x === "string").slice(0, 1000);
    const stmt = db.prepare(
      "DELETE FROM items WHERE id = ? AND household_id = ? AND done = 1",
    );
    if (ids.length) await db.batch(ids.map((id) => stmt.bind(id, me.householdId)));
  } else {
    await db
      .prepare("DELETE FROM items WHERE household_id = ? AND done = 1")
      .bind(me.householdId)
      .run();
  }
  await sweepOrphanPhotos(me.householdId);
  return json({ ok: true });
});
