/**
 * Search history, per classroom, in this browser only.
 *
 * Two lists: the queries someone ran and the results they actually opened, so
 * the palette can offer both before a word is typed. Stored in localStorage
 * (never sent anywhere) and every access is guarded: storage can be missing,
 * full, or blocked, and search must work regardless.
 */

export type RecentQuery = { q: string; at: number };
export type RecentItem = { title: string; href: string; kind: string; at: number };

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const MAX_QUERIES = 8;
const MAX_ITEMS = 6;

function safeStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function read<T>(storage: StorageLike | null, key: string): T[] {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function write(storage: StorageLike | null, key: string, value: unknown): void {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    /* full or blocked — history is a convenience */
  }
}

export function createSearchHistory(portalId: string, storage: StorageLike | null = safeStorage()) {
  const qKey = `wp-search-queries:${portalId}`;
  const iKey = `wp-search-opened:${portalId}`;
  return {
    queries(): RecentQuery[] {
      return read<RecentQuery>(storage, qKey).filter((x) => typeof x?.q === "string" && x.q.length <= 100);
    },
    items(): RecentItem[] {
      // Only same-site classroom paths are ever offered back as links.
      return read<RecentItem>(storage, iKey).filter((x) => typeof x?.href === "string" && x.href.startsWith("/p/") && !x.href.startsWith("//"));
    },
    addQuery(q: string, now = Date.now()) {
      const clean = q.trim().replace(/\s+/g, " ").slice(0, 100);
      if (clean.length < 2) return;
      const rest = this.queries().filter((x) => x.q.toLowerCase() !== clean.toLowerCase());
      write(storage, qKey, [{ q: clean, at: now }, ...rest].slice(0, MAX_QUERIES));
    },
    addItem(item: Omit<RecentItem, "at">, now = Date.now()) {
      const rest = this.items().filter((x) => x.href !== item.href);
      write(storage, iKey, [{ ...item, title: item.title.slice(0, 160), at: now }, ...rest].slice(0, MAX_ITEMS));
    },
    removeQuery(q: string) {
      write(storage, qKey, this.queries().filter((x) => x.q !== q));
    },
    clear() {
      try {
        storage?.removeItem(qKey);
        storage?.removeItem(iKey);
      } catch {
        /* ignore */
      }
    },
  };
}
