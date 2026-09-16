/**
 * Recent search results, kept in memory for a short while.
 *
 * Retyping or backspacing to a query you just ran shows its results instantly
 * instead of asking the server again. Entries expire quickly because content
 * changes (and a teacher who just published something should find it), and the
 * cache is cleared whenever the page's data is refreshed.
 */
export class LruCache<V> {
  private map = new Map<string, { value: V; at: number }>();

  constructor(
    private readonly max = 40,
    private readonly ttlMs = 30_000,
    private readonly now: () => number = Date.now
  ) {}

  get(key: string): V | undefined {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (this.now() - hit.at > this.ttlMs) {
      this.map.delete(key);
      return undefined;
    }
    // Refresh recency.
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }

  set(key: string, value: V): void {
    this.map.delete(key);
    this.map.set(key, { value, at: this.now() });
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }
}

/** Queries that differ only in case or spacing share a cache entry. */
export function normalizeQuery(q: string): string {
  return q.trim().replace(/\s+/g, " ").toLowerCase();
}
