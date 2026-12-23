/**
 * Leer un ticket con IA (Workers AI): la foto entra, sale el mismo texto que
 * se pega a mano en «Pegar precios» (ver lib/receipt.ts), así que la revisión,
 * las asociaciones aprendidas y todo lo demás es igual.
 *
 * El modelo solo lee: devuelve las líneas tal cual (precio impreso, si lleva
 * la marca de tipo reducido, descuentos). Las cuentas (impuesto, precio por
 * unidad) se hacen aquí, que no se equivoca sumando.
 */

/** Modelos con visión, en orden de preferencia. Si uno falla (retirado, solo
 * de pago, o no saca nada legible), se prueba el siguiente. */
export const VISION_MODELS = [
  "@cf/meta/llama-4-scout-17b-16e-instruct",
  "@cf/mistralai/mistral-small-3.1-24b-instruct",
  "@cf/google/gemma-3-12b-it",
] as const;

/** Tope de tickets al día por persona: muy por debajo de la cuota gratuita. */
export const AI_DAILY_LIMIT = 15;
/** Intentos al día (también los que fallan): margen para repetir fotos movidas. */
export const AI_DAILY_ATTEMPTS = AI_DAILY_LIMIT * 2;

export type AiLine = {
  name: string;
  /** Precio impreso de una unidad (antes de descuentos). */
  unit_price: number;
  qty?: number;
  /** Lleva la marca del tipo reducido (※, ＊, 軽): comida, 8 %. */
  reduced?: boolean;
  /** Descuento total de la línea (値引, 割引, su parte de まとめ買い), en positivo. */
  discount?: number;
};

export type AiReceipt = {
  store?: string | null;
  date?: string | null;
  /** "excluded": precios sin impuesto (外税, 税抜); "included": ya con él (内税, 税込). */
  tax?: "excluded" | "included";
  items: AiLine[];
  /** Subtotal impreso (小計) antes de impuestos, para comprobar. */
  subtotal?: number | null;
};

export function buildPrompt(names: string[], stores: string[]): string {
  return `You are reading a photo of a Japanese shop receipt. Reply with ONLY a JSON object, no prose, no code fences:
{"store": string|null, "date": "YYYY-MM-DD"|null, "tax": "excluded"|"included", "subtotal": number|null,
 "items": [{"name": string, "unit_price": number, "qty": number, "reduced": boolean, "discount": number}]}

Rules:
- "store": the shop chain. If it matches one of these names, use that exact name: ${JSON.stringify(stores)}. Otherwise the chain name in Japanese (e.g. 西友, ライフ, まいばすけっと, カルディ, ウエルシア).
- "date": the purchase date printed on the receipt.
- "tax": "excluded" if prices are before tax (外税, 税抜, 税抜金額対象), "included" if prices already include tax (内税, 税込 only).
- "subtotal": the printed 小計 / 税抜金額 before tax, if any.
- One entry per product line. "unit_price" is the printed price of ONE unit as an integer in yen (for "¥109 x 2  ¥218" use unit_price 109 and qty 2). Prices may be printed on the line below the name; match them carefully, the item count must agree with the printed 点 count.
- "reduced": true if the line has the reduced-rate mark (※, ＊, *, 軽), false otherwise.
- "discount": total discount for that line in yen as a positive integer (値引, 割引, クーポン, 値下 shows the new price: use the new price as unit_price and discount 0). A group discount like "まとめ買い値引 2点360円 -¥36" is split evenly among the lines marked まとめ買い. 0 if none.
- Do NOT include totals, 小計, 合計, tax lines, お預り, お釣り, points, payment lines, or shopping bags (レジ袋).
- "name": short and generic, without brand, size, weight or codes, in Japanese (e.g. 国産豚こま切れ肉 特売 → 豚こま, ブタニクコマギレLL → 豚こま, MOギュウニュウ → 牛乳, チョウジュクヤマガタ → 食パン). Meat: 豚こま, 豚バラ, 豚もも, 豚ひき, 鶏もも, 鶏むね, 鶏ひき, 牛こま, 牛ひき, 合いびき. If the product is one of these shopping-list names, use that exact name: ${JSON.stringify(names)}.`;
}

/** Saca el JSON de la respuesta del modelo (con o sin ```json, con o sin texto alrededor). */
export function parseAiReceipt(raw: unknown): AiReceipt | null {
  let data: unknown = raw;
  if (typeof raw === "string") {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      data = JSON.parse(raw.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (!Array.isArray(d.items)) return null;
  const num = (v: unknown) => {
    const n = typeof v === "string" ? Number(v.replace(/[^\d.-]/g, "")) : Number(v);
    return Number.isFinite(n) ? n : NaN;
  };
  const items: AiLine[] = [];
  for (const it of d.items) {
    if (!it || typeof it !== "object") continue;
    const r = it as Record<string, unknown>;
    const name = typeof r.name === "string" ? r.name.replace(/\s+/g, " ").trim() : "";
    const unit = num(r.unit_price);
    if (!name || !(unit > 0)) continue;
    const qty = num(r.qty);
    const discount = num(r.discount);
    items.push({
      name: name.slice(0, 60),
      unit_price: Math.round(unit),
      qty: qty >= 1 ? Math.round(qty) : 1,
      reduced: r.reduced === true || r.reduced === "true",
      discount: discount > 0 ? Math.round(discount) : 0,
    });
  }
  const sub = num(d.subtotal);
  return {
    store: typeof d.store === "string" && d.store.trim() ? d.store.trim().slice(0, 40) : null,
    date: typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date.trim()) ? d.date.trim() : null,
    tax: d.tax === "included" ? "included" : "excluded",
    subtotal: sub > 0 ? Math.round(sub) : null,
    items,
  };
}

/**
 * El texto para «Pegar precios»: precio por unidad, con impuesto y con el
 * descuento ya restado. El mismo nombre a precios distintos se distingue con
 * un número (en el historial, dos entradas iguales del mismo día son una).
 *
 * `check` es la suma sin impuesto frente al subtotal impreso, si lo hay.
 */
export function receiptText(r: AiReceipt): { text: string; check: { sum: number; printed: number } | null } {
  const lines: string[] = [];
  const seen = new Map<string, number>();
  const seenPrice = new Set<string>();
  let sum = 0;
  for (const it of r.items) {
    const qty = it.qty ?? 1;
    const net = it.unit_price * qty - (it.discount ?? 0);
    sum += net;
    const perUnit = net / qty;
    const rate = r.tax === "included" ? 1 : it.reduced ? 1.08 : 1.1;
    const price = Math.round(perUnit * rate);
    // El mismo producto en dos líneas al mismo precio es comprar dos: una
    // línea basta. A otro precio (otro tamaño), se distingue con un número.
    if (seenPrice.has(`${it.name}\u0000${price}`)) continue;
    seenPrice.add(`${it.name}\u0000${price}`);
    const n = (seen.get(it.name) ?? 0) + 1;
    seen.set(it.name, n);
    lines.push(`${n > 1 ? `${it.name} ${n}` : it.name} ${price}`);
  }
  const header = ["🧾", r.store, r.date].filter(Boolean).join(" ");
  return {
    text: [header, ...lines].join("\n"),
    check: r.subtotal && r.tax === "excluded" ? { sum, printed: r.subtotal } : null,
  };
}

/** Cuota gratuita del día agotada. */
export function isQuotaError(err: unknown): boolean {
  const m = String((err as Error)?.message ?? err);
  return /\b(429|3036)\b|daily|allocation|neurons/i.test(m);
}
