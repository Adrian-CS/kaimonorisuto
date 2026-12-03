/**
 * Qué «suele tocar» hoy, a partir de cuándo se ha comprado cada cosa:
 * - cada cuánto: lo que se compra cada ~N días y hace N o más de la última vez;
 * - qué días: lo que casi siempre se compra en días como hoy (±1 día).
 * Hace falta un mínimo de compras para fiarse; con menos, no se dice nada.
 */

export type Pattern = {
  /** Cada cuántos días se suele comprar (si es por eso). */
  every?: number;
  /** Días desde la última compra. */
  since: number;
  /** Días de la semana en que se suele comprar (0 = domingo), si es por eso. */
  weekdays?: number[];
};

const DAY = 86400000;
/** Compras (días distintos) que hacen falta para buscar un patrón. */
export const MIN_PURCHASES = 3;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * `tzOffset` es el de `Date.getTimezoneOffset()` del móvil (Japón: -540):
 * los días y los días de la semana son los de allí, no los de UTC.
 */
export function duePatterns(
  dates: Map<string, number[]>,
  nowMs: number,
  tzOffset: number,
): Record<string, Pattern> {
  const dayOf = (t: number) => Math.floor((t - tzOffset * 60000) / DAY);
  // 1970-01-01 fue jueves (4).
  const weekday = (d: number) => (((d + 4) % 7) + 7) % 7;
  const today = dayOf(nowMs);
  const w = weekday(today);
  const near = new Set([(w + 6) % 7, w, (w + 1) % 7]);

  const out: Record<string, Pattern> = {};
  for (const [key, times] of dates) {
    const days = [...new Set(times.map(dayOf))].filter((d) => d <= today).sort((a, b) => a - b);
    if (days.length < MIN_PURCHASES) continue;
    const since = today - days[days.length - 1];
    if (since < 1) continue; // comprado hoy

    const p: Pattern = { since };

    // Cada cuánto: si ya ha pasado lo de siempre (pero no muchísimo más:
    // entonces ya no se compra con esa frecuencia).
    const every = median(days.slice(1).map((d, i) => d - days[i]));
    if (every >= 2 && since >= Math.round(every) && since <= every * 4 + 7) p.every = Math.round(every);

    // Qué días: al menos 4 compras, 2 de cada 3 en días como hoy (al azar
    // serían 3 de cada 7) y concentradas en 3 días de la semana como mucho.
    if (days.length >= 4 && since >= 2) {
      const counts = new Array(7).fill(0);
      for (const d of days) counts[weekday(d)]++;
      const inWindow = [...near].reduce((n, x) => n + counts[x], 0);
      const usual = counts
        .map((n, i) => ({ i, n }))
        .filter((x) => x.n / days.length >= 0.2)
        .map((x) => x.i);
      if (inWindow / days.length >= 0.65 && usual.length <= 3) p.weekdays = usual;
    }

    if (p.every || p.weekdays) out[key] = p;
  }
  return out;
}
