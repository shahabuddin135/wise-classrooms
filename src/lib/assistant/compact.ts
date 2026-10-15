/**
 * Tool results, in as few tokens as they can be without losing meaning.
 *
 * A result is read by the model on the step it arrives and re-sent on every
 * step after it, so a verbose one is paid for several times over. Three habits
 * account for most of the waste in practice: fields that are null or empty,
 * dates written out in full on every row, and one big list crowding out the
 * rest of the context. Each has a fix here.
 */

/** Characters one result may take. About 1,500 tokens. */
export const RESULT_CHAR_CAP = 6000;

const isEmpty = (v: unknown) =>
  v === null ||
  v === undefined ||
  v === "" ||
  v === false ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && v !== null && !Array.isArray(v) && Object.keys(v).length === 0);

/**
 * Drop null, undefined, "", false, [] and {} at any depth.
 *
 * False goes too: `overdue: false` on thirty rows says nothing that leaving it
 * out doesn't. Zero stays, because "0 XP" and "0 handed in" are facts.
 */
export function compact<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => compact(v)).filter((v) => !isEmpty(v)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const c = compact(v);
      if (!isEmpty(c)) out[k] = c;
    }
    return out as T;
  }
  return value;
}

const partsCache = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string, withYear: boolean): Intl.DateTimeFormat {
  const key = `${timeZone}|${withYear}`;
  let f = partsCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: withYear ? "numeric" : undefined,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    partsCache.set(key, f);
  }
  return f;
}

/**
 * "Sat 12 Sep 20:00" in the classroom's zone, the year added only when it
 * isn't this year. The zone itself is named once, in the context block, not
 * on every row.
 */
export function shortWhen(iso: string | null | undefined, timeZone: string, now = Date.now()): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const yearOf = (t: number) => new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric" }).format(t);
  const withYear = yearOf(ms) !== yearOf(now);
  return formatter(timeZone, withYear)
    .format(ms)
    .replace(/,/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The longest string anywhere in the value, so it can be clipped first. */
function longestString(value: unknown, path: (string | number)[] = []): { path: (string | number)[]; length: number } | null {
  if (typeof value === "string") return { path, length: value.length };
  let best: { path: (string | number)[]; length: number } | null = null;
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const found = longestString(v, [...path, Array.isArray(value) ? Number(k) : k]);
      if (found && (!best || found.length > best.length)) best = found;
    }
  }
  return best;
}

function setAt(root: unknown, path: (string | number)[], next: string) {
  let node = root as Record<string | number, unknown>;
  for (const key of path.slice(0, -1)) node = node[key] as Record<string | number, unknown>;
  node[path[path.length - 1]!] = next;
}

/**
 * The result as JSON, never longer than `cap` characters.
 *
 * A list keeps as many whole rows as fit and says how many it left out, so the
 * model knows to narrow the question rather than believe it saw everything. A
 * single object has its longest text shortened, a step at a time, which is
 * nearly always a lesson body or a set of instructions.
 */
export function capResult(value: unknown, cap = RESULT_CHAR_CAP): { json: string; truncated: boolean } {
  const json = JSON.stringify(value);
  if (json === undefined) return { json: "null", truncated: false };
  if (json.length <= cap) return { json, truncated: false };

  if (typeof value === "string") return { json: JSON.stringify(`${value.slice(0, cap - 10)}…`), truncated: true };

  if (Array.isArray(value)) {
    let lo = 0;
    let hi = value.length;
    const shape = (k: number) =>
      JSON.stringify({ items: value.slice(0, k), more: value.length - k, note: "More rows than fit. Ask a narrower question to see the rest." });
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (shape(mid).length <= cap) lo = mid;
      else hi = mid - 1;
    }
    return { json: shape(lo), truncated: true };
  }

  const copy = JSON.parse(json) as unknown;
  for (let i = 0; i < 16; i++) {
    const current = JSON.stringify(copy);
    if (current.length <= cap) return { json: current, truncated: true };
    const longest = longestString(copy);
    if (!longest || longest.length <= 80) break;
    const over = current.length - cap;
    const keep = Math.max(80, Math.min(Math.floor(longest.length / 2), longest.length - over - 20));
    let target: unknown = copy;
    for (const key of longest.path) target = (target as Record<string | number, unknown>)[key];
    setAt(copy, longest.path, `${(target as string).slice(0, keep)}…`);
  }
  const final = JSON.stringify(copy);
  if (final.length <= cap) return { json: final, truncated: true };
  return { json: JSON.stringify({ truncated: true, note: "That result was too large. Ask a narrower question." }), truncated: true };
}
