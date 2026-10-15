import { describe, expect, it } from "vitest";
import { capResult, compact, shortWhen } from "./compact";

describe("compact", () => {
  it("drops what says nothing, at any depth", () => {
    expect(
      compact({
        title: "Loops",
        summary: null,
        topic: "",
        overdue: false,
        tags: [],
        extra: {},
        xp: 0,
        rows: [{ a: 1, b: null }, null, { c: "" }],
        nested: { keep: "yes", gone: undefined },
      })
    ).toEqual({ title: "Loops", xp: 0, rows: [{ a: 1 }], nested: { keep: "yes" } });
  });

  it("keeps zero and true, which are facts", () => {
    expect(compact({ handed_in: 0, pinned: true })).toEqual({ handed_in: 0, pinned: true });
  });
});

describe("shortWhen", () => {
  const now = Date.parse("2026-09-21T10:00:00Z");

  it("writes the day and 24-hour time in the classroom's zone", () => {
    // 15:00 UTC is 20:00 in Karachi.
    expect(shortWhen("2026-09-12T15:00:00Z", "Asia/Karachi", now)).toMatch(/^Sat 12 Sept? 20:00$/);
  });

  it("adds the year only when it is not this year", () => {
    expect(shortWhen("2027-01-09T15:00:00Z", "Asia/Karachi", now)).toMatch(/^Sat 9 Jan 2027 20:00$/);
  });

  it("returns null for nothing or nonsense", () => {
    expect(shortWhen(null, "UTC")).toBeNull();
    expect(shortWhen("not a date", "UTC")).toBeNull();
  });

  it("is much shorter than the full form it replaces", () => {
    const short = shortWhen("2026-09-12T15:00:00Z", "Asia/Karachi", now)!;
    expect(short.length).toBeLessThan("Saturday 12 September 2026, 8:00 pm".length);
  });
});

describe("capResult", () => {
  it("passes a small result through untouched", () => {
    expect(capResult({ a: 1 })).toEqual({ json: '{"a":1}', truncated: false });
  });

  it("keeps whole rows of a long list and says how many it left out", () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({ title: `Class ${i}`, topic: "x".repeat(60) }));
    const { json, truncated } = capResult(rows, 2000);
    expect(truncated).toBe(true);
    expect(json.length).toBeLessThanOrEqual(2000);
    const parsed = JSON.parse(json) as { items: unknown[]; more: number };
    expect(parsed.items.length + parsed.more).toBe(200);
    expect(parsed.more).toBeGreaterThan(0);
  });

  it("shortens the longest text of a big object, keeping the rest", () => {
    const lesson = { title: "Loops", body: "b".repeat(9000), practice: "p".repeat(300) };
    const { json, truncated } = capResult(lesson, 3000);
    expect(truncated).toBe(true);
    expect(json.length).toBeLessThanOrEqual(3000);
    const parsed = JSON.parse(json) as typeof lesson;
    expect(parsed.title).toBe("Loops");
    expect(parsed.practice).toBe("p".repeat(300));
    expect(parsed.body.endsWith("…")).toBe(true);
  });

  it("always returns valid JSON", () => {
    for (const value of ["s".repeat(10_000), Array.from({ length: 50 }, () => "r".repeat(500)), { a: { b: { c: "d".repeat(20_000) } } }]) {
      const { json } = capResult(value, 1500);
      expect(() => JSON.parse(json)).not.toThrow();
      expect(json.length).toBeLessThanOrEqual(1500);
    }
  });
});
