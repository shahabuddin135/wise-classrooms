import { describe, expect, it } from "vitest";
import { LruCache, normalizeQuery } from "./client-cache";
import { createSearchHistory } from "./history";

describe("LruCache", () => {
  it("expires entries after the TTL", () => {
    let t = 0;
    const c = new LruCache<number>(10, 1000, () => t);
    c.set("a", 1);
    t = 999;
    expect(c.get("a")).toBe(1);
    t = 2001;
    expect(c.get("a")).toBeUndefined();
  });

  it("evicts the least recently used entry", () => {
    const c = new LruCache<number>(2, 60_000);
    c.set("a", 1);
    c.set("b", 2);
    c.get("a"); // a is now most recent
    c.set("c", 3);
    expect(c.get("b")).toBeUndefined();
    expect(c.get("a")).toBe(1);
    expect(c.size).toBe(2);
  });

  it("normalizes queries", () => {
    expect(normalizeQuery("  Python   Lists ")).toBe("python lists");
  });
});

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

describe("search history", () => {
  it("keeps recent queries newest first, deduplicated, capped", () => {
    const s = memoryStorage();
    const h = createSearchHistory("p1", s);
    for (let i = 0; i < 12; i++) h.addQuery(`query ${i}`, i);
    h.addQuery("QUERY 11", 99);
    const qs = h.queries();
    expect(qs).toHaveLength(8);
    expect(qs[0]).toEqual({ q: "QUERY 11", at: 99 });
    expect(qs.filter((x) => x.q.toLowerCase() === "query 11")).toHaveLength(1);
  });

  it("is per classroom and ignores one-letter queries", () => {
    const s = memoryStorage();
    createSearchHistory("p1", s).addQuery("python");
    createSearchHistory("p1", s).addQuery("p");
    expect(createSearchHistory("p2", s).queries()).toEqual([]);
    expect(createSearchHistory("p1", s).queries().map((x) => x.q)).toEqual(["python"]);
  });

  it("never offers a stored link that leaves the classroom paths", () => {
    const s = memoryStorage();
    s.setItem("wp-search-opened:p1", JSON.stringify([
      { title: "ok", href: "/p/x/a/1", kind: "assignment", at: 1 },
      { title: "evil", href: "https://evil.example", kind: "assignment", at: 2 },
      { title: "evil2", href: "//evil.example", kind: "assignment", at: 3 },
      { title: "js", href: "javascript:alert(1)", kind: "assignment", at: 4 },
    ]));
    expect(createSearchHistory("p1", s).items().map((x) => x.title)).toEqual(["ok"]);
  });

  it("survives corrupt or missing storage", () => {
    const s = memoryStorage();
    s.setItem("wp-search-queries:p1", "{not json");
    expect(createSearchHistory("p1", s).queries()).toEqual([]);
    const none = createSearchHistory("p1", null);
    none.addQuery("still fine");
    expect(none.queries()).toEqual([]);
  });
});
