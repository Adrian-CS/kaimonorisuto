import { requireMe } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { now } from "@/lib/db";
import { duePatterns } from "@/lib/patterns";
import { purchaseDates } from "@/lib/queries";

export const dynamic = "force-dynamic";

/**
 * Lo que suele tocar hoy (para resaltarlo en el repaso). `tz` es el
 * `getTimezoneOffset()` del móvil, para contar los días como allí.
 */
export const GET = handler(async (req: Request) => {
  const me = await requireMe();
  const tz = Number(new URL(req.url).searchParams.get("tz"));
  const offset = Number.isFinite(tz) && Math.abs(tz) <= 14 * 60 ? tz : 0;
  return json({ patterns: duePatterns(await purchaseDates(me.householdId), now(), offset) });
});
