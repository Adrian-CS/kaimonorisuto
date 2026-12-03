import { PHOTO_PREFIX, getDb, newId, now } from "./db";
import { sameName } from "./names";
import { nameKey } from "./money";
import { summarize } from "./prices";
import type { Category, Item, PriceEntry, PriceStats, Product, Store } from "./types";

export async function listStores(householdId: string): Promise<Store[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      "SELECT id, name, color, sort_order FROM stores WHERE household_id = ? ORDER BY sort_order, name",
    )
    .bind(householdId)
    .all<Store>();
  return results ?? [];
}

export async function listCategories(householdId: string): Promise<Category[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      "SELECT id, name, sort_order FROM categories WHERE household_id = ? ORDER BY sort_order, name COLLATE NOCASE",
    )
    .bind(householdId)
    .all<Category>();
  return results ?? [];
}

/**
 * Devuelve la categoría con ese nombre (sin distinguir mayúsculas ni tildes
 * en mayúscula), creándola al final de la lista si aún no existe. Devuelve el
 * nombre tal y como está guardado, para que los artículos no acaben con
 * «leche» y «Leche». `wantedId` es el id que propone el cliente al crearla
 * sin conexión; un reintento con el mismo id devuelve la misma categoría.
 */
export async function ensureCategory(
  householdId: string,
  name: string,
  wantedId: string | null = null,
): Promise<{ id: string; name: string }> {
  const all = await listCategories(householdId);
  const dup = all.find((c) => c.id === wantedId || sameName(c.name, name));
  if (dup) return { id: dup.id, name: dup.name };

  const db = await getDb();
  const id = wantedId ?? newId();
  await db
    .prepare(
      "INSERT INTO categories (id, household_id, name, sort_order, created_at) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(id, householdId, name, Math.max(0, ...all.map((c) => c.sort_order)) + 1, now())
    .run();
  return { id, name };
}

/** Lista de ids guardada como JSON en D1. */
export function parseIds(raw: unknown): string[] {
  try {
    const v = JSON.parse(String(raw ?? "[]")) as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Tiendas de un artículo a partir de lo que mande el cliente: `store_ids`
 * (lista) o, de clientes antiguos o colas guardadas de antes, `store_id`.
 * Devuelve `undefined` si el cuerpo no toca las tiendas. Solo se quedan las
 * que son de este hogar, sin repetir y en el orden recibido.
 */
export async function storeIdsFromBody(
  householdId: string,
  body: Record<string, unknown>,
): Promise<string[] | undefined> {
  let wanted: unknown[];
  if ("store_ids" in body) wanted = Array.isArray(body.store_ids) ? body.store_ids : [];
  else if ("store_id" in body) wanted = body.store_id ? [body.store_id] : [];
  else return undefined;

  const ids = [...new Set(wanted.filter((x): x is string => typeof x === "string" && !!x))];
  if (!ids.length) return [];
  const db = await getDb();
  const { results } = await db
    .prepare("SELECT id FROM stores WHERE household_id = ?")
    .bind(householdId)
    .all<{ id: string }>();
  const own = new Set((results ?? []).map((r) => r.id));
  return ids.filter((id) => own.has(id));
}

/** Una clave de foto solo vale si es de las fotos de este hogar. */
export function ownPhotoKey(householdId: string, v: unknown): string | null {
  return typeof v === "string" && v.startsWith(`${PHOTO_PREFIX}/${householdId}/`)
    ? v
    : null;
}

/** Histórico de productos, lo más comprado primero. */
export async function listProducts(householdId: string): Promise<Product[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT id, name, qty, category, store_ids, photo_key, times, last_at
       FROM products WHERE household_id = ?
       ORDER BY times DESC, last_at DESC
       LIMIT 500`,
    )
    .bind(householdId)
    .all<Omit<Product, "store_ids"> & { store_ids: string }>();
  return (results ?? []).map((p) => ({ ...p, store_ids: parseIds(p.store_ids) }));
}

/** Marcar y desmarcar seguido no cuenta como varias compras. */
const SAME_PURCHASE_MS = 6 * 60 * 60 * 1000;

/**
 * Al marcar un artículo como comprado, se guarda (o actualiza) en el
 * histórico con sus datos actuales, para poder volver a añadirlo de un toque.
 */
export async function recordPurchase(householdId: string, itemId: string) {
  const db = await getDb();
  const item = await db
    .prepare(
      "SELECT name, qty, category, store_ids, photo_key FROM items WHERE id = ? AND household_id = ?",
    )
    .bind(itemId, householdId)
    .first<Pick<Item, "name" | "qty" | "category" | "photo_key"> & { store_ids: string }>();
  if (!item?.name.trim()) return;
  const t = now();
  await db
    .prepare(
      `INSERT INTO products (id, household_id, name_key, name, qty, category, store_ids, photo_key, times, last_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
       ON CONFLICT (household_id, name_key) DO UPDATE SET
         name = excluded.name, qty = excluded.qty, category = excluded.category,
         store_ids = excluded.store_ids,
         -- Sin foto en el artículo, se conserva la que ya tenía el producto.
         photo_key = COALESCE(excluded.photo_key, products.photo_key),
         times = products.times + (CASE WHEN products.last_at < ? THEN 1 ELSE 0 END),
         last_at = excluded.last_at`,
    )
    .bind(
      newId(),
      householdId,
      nameKey(item.name),
      item.name.trim(),
      item.qty,
      item.category,
      item.store_ids,
      item.photo_key,
      t,
      t - SAME_PURCHASE_MS,
    )
    .run();
}

export async function listItems(householdId: string): Promise<Item[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT id, name, qty, category, note, store_ids, photo_key, price, done,
              sort_order, created_at, updated_at
       FROM items WHERE household_id = ?
       ORDER BY done, sort_order, name COLLATE NOCASE`,
    )
    .bind(householdId)
    .all<Omit<Item, "store_ids"> & { store_ids: string }>();
  return (results ?? []).map((i) => ({ ...i, store_ids: parseIds(i.store_ids) }));
}

/** Guarda el último precio visto de un producto en una tienda. */
export async function rememberPrice(
  householdId: string,
  name: string,
  storeId: string | null,
  price: number,
) {
  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO price_memory (household_id, name_key, store_id, price, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (household_id, name_key, store_id)
       DO UPDATE SET price = excluded.price, updated_at = excluded.updated_at`,
    )
    .bind(householdId, nameKey(name), storeId ?? "", price, now())
    .run();
}

/**
 * Lo comprado en una tienda (según un ticket) está disponible en ella: se suma
 * a las tiendas del artículo y de su producto de «lo de siempre», al final
 * (la principal no cambia). Si ya la tenían, no hace nada.
 */
export async function addStoreFromReceipt(
  householdId: string,
  itemId: string,
  name: string,
  storeId: string,
) {
  const db = await getDb();
  const missing = (table: string) =>
    `NOT EXISTS (SELECT 1 FROM json_each(${table}.store_ids) WHERE value = ?)`;
  await db.batch([
    db
      .prepare(
        `UPDATE items SET store_ids = json_insert(store_ids, '$[#]', ?)
         WHERE id = ? AND household_id = ? AND ${missing("items")}`,
      )
      .bind(storeId, itemId, householdId, storeId),
    db
      .prepare(
        `UPDATE products SET store_ids = json_insert(store_ids, '$[#]', ?)
         WHERE household_id = ? AND name_key = ? AND ${missing("products")}`,
      )
      .bind(storeId, householdId, nameKey(name), storeId),
  ]);
}

/** Tachar y destachar seguidos (o deshacer) no cuenta como dos cosas. */
const UNDO_EVENT_MS = 3 * 60 * 1000;
/** Lo mismo dos veces en poco tiempo es la misma compra. */
const SAME_EVENT_MS = 6 * 60 * 60 * 1000;

/**
 * Apunta que algo se ha comprado (`bought`) o que vuelve a hacer falta
 * (`needed`), para los patrones del repaso. Con `at` (fecha de un ticket),
 * en ese momento; si ya hay una compra ese día, no se repite.
 */
export async function recordItemEvent(
  householdId: string,
  name: string,
  kind: "bought" | "needed",
  at: number | null = null,
) {
  const db = await getDb();
  const key = nameKey(name);
  const t = now();
  if (at === null && kind === "needed") {
    // Destachar justo después de tachar: era un toque equivocado o un
    // deshacer, así que esa compra no cuenta. (Al revés no: añadir algo y
    // tacharlo enseguida en la tienda sí es una compra.)
    const undo = await db
      .prepare(
        `SELECT id FROM item_events WHERE household_id = ? AND name_key = ? AND kind = 'bought' AND at > ?
         ORDER BY at DESC LIMIT 1`,
      )
      .bind(householdId, key, t - UNDO_EVENT_MS)
      .first<{ id: number }>();
    if (undo) {
      await db.prepare("DELETE FROM item_events WHERE id = ?").bind(undo.id).run();
      return;
    }
  }
  const when = at ?? t;
  const window = at === null ? SAME_EVENT_MS : 12 * 60 * 60 * 1000;
  const same = await db
    .prepare(
      `SELECT 1 FROM item_events WHERE household_id = ? AND name_key = ? AND kind = ?
         AND at > ? AND at < ? LIMIT 1`,
    )
    .bind(householdId, key, kind, when - window, when + window)
    .first();
  if (same) return;
  await db
    .prepare("INSERT INTO item_events (household_id, name_key, kind, at) VALUES (?, ?, ?, ?)")
    .bind(householdId, key, kind, when)
    .run();
}

/** Fechas de compra de los últimos 6 meses, por nombre. */
export async function purchaseDates(householdId: string): Promise<Map<string, number[]>> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT name_key, at FROM item_events
       WHERE household_id = ? AND kind = 'bought' AND at > ? ORDER BY at`,
    )
    .bind(householdId, now() - 183 * 86400000)
    .all<{ name_key: string; at: number }>();
  const out = new Map<string, number[]>();
  for (const r of results ?? []) out.set(r.name_key, [...(out.get(r.name_key) ?? []), r.at]);
  return out;
}

/** Cuántas compras recientes cuentan para la mediana. */
const STATS_WINDOW = 10;
/** Corregir un precio enseguida no cuenta como otra compra. */
const SAME_ENTRY_MS = 10 * 60 * 1000;

/**
 * Apunta un precio en el historial del artículo.
 *
 * - Con `at` (la fecha de un ticket), la compra queda en ese día. Si ya hay
 *   una entrada igual (misma línea, tienda y día), se cambia esa: pegar el
 *   mismo ticket dos veces no duplica.
 * - Sin `at`, es de ahora. Si es una corrección (misma línea de ticket y
 *   tienda, hace menos de 10 minutos), cambia esa entrada en vez de añadir otra.
 *
 * Devuelve si es la compra más reciente del artículo (un ticket atrasado no
 * debe pisar el precio que se recuerda).
 */
export async function recordPrice(
  householdId: string,
  name: string,
  price: number,
  storeId: string | null,
  label: string | null,
  at: number | null = null,
): Promise<boolean> {
  const db = await getDb();
  const key = nameKey(name);
  const latest = await db
    .prepare(
      `SELECT id, label, store_id, at FROM price_history
       WHERE household_id = ? AND name_key = ? ORDER BY at DESC LIMIT 1`,
    )
    .bind(householdId, key)
    .first<{ id: string; label: string | null; store_id: string | null; at: number }>();

  let same: { id: string } | null = null;
  if (at !== null) {
    same = await db
      .prepare(
        `SELECT id FROM price_history
         WHERE household_id = ? AND name_key = ? AND at = ?
           AND label IS ? AND store_id IS ? LIMIT 1`,
      )
      .bind(householdId, key, at, label, storeId)
      .first<{ id: string }>();
  } else if (
    latest &&
    now() - latest.at < SAME_ENTRY_MS &&
    latest.label === label &&
    latest.store_id === storeId
  ) {
    same = latest;
  }
  const when = at ?? now();

  if (same)
    await db.prepare("UPDATE price_history SET price = ?, at = ? WHERE id = ?").bind(price, when, same.id).run();
  else
    await db
      .prepare(
        `INSERT INTO price_history (id, household_id, name_key, label, price, store_id, at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(newId(), householdId, key, label, price, storeId, when)
      .run();
  return !latest || when >= latest.at;
}

/**
 * Resumen de precios de cada artículo con historial (mediana de las últimas
 * compras): va con cada refresco de la lista, así que solo lleva cuatro
 * números por artículo. El detalle se pide al abrir la ficha.
 */
export async function listPriceStats(householdId: string): Promise<Record<string, PriceStats>> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT name_key, label, price, store_id, at FROM (
         SELECT *, ROW_NUMBER() OVER (PARTITION BY name_key ORDER BY at DESC) AS rn
         FROM price_history WHERE household_id = ?
       ) WHERE rn <= ? ORDER BY name_key, at DESC`,
    )
    .bind(householdId, STATS_WINDOW)
    .all<PriceEntry & { name_key: string }>();

  const byKey = new Map<string, PriceEntry[]>();
  for (const r of results ?? []) byKey.set(r.name_key, [...(byKey.get(r.name_key) ?? []), r]);
  return Object.fromEntries([...byKey].map(([k, list]) => [k, summarize(list)]));
}

/** Cuántas compras se enseñan como mucho en la ficha. */
const HISTORY_LIMIT = 100;

/** Historial de un artículo, de la compra más reciente a la más antigua. */
export async function priceHistory(householdId: string, name: string): Promise<PriceEntry[]> {
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT label, price, store_id, at FROM price_history
       WHERE household_id = ? AND name_key = ? ORDER BY at DESC LIMIT ?`,
    )
    .bind(householdId, nameKey(name), HISTORY_LIMIT)
    .all<PriceEntry>();
  return results ?? [];
}

/**
 * Precio recordado de un producto: primero el de esa tienda, y si no hay,
 * el más reciente en cualquier otra.
 */
export async function recallPrice(
  householdId: string,
  name: string,
  storeId: string | null,
): Promise<number | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT price FROM price_memory
       WHERE household_id = ? AND name_key = ?
       ORDER BY (store_id = ?) DESC, updated_at DESC
       LIMIT 1`,
    )
    .bind(householdId, nameKey(name), storeId ?? "")
    .first<{ price: number }>();
  return row?.price ?? null;
}
