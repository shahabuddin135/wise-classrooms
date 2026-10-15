import { describe, expect, it } from "vitest";
import { planZoneRetime, type RetimeSession } from "./retime";

const NOW = Date.parse("2026-09-16T12:00:00Z");
const s = (id: string, starts_at: string): RetimeSession => ({ id, title: id, starts_at });

describe("planZoneRetime", () => {
  it("keeps the clock time: 8pm typed as UTC becomes 8pm in Karachi", () => {
    // The real case: 30 classes entered as "20:00" while the classroom was set
    // to UTC, by a teacher who meant 8 in the evening, Karachi time.
    const moves = planZoneRetime({
      sessions: [s("five", "2026-09-19T20:00:00Z"), s("six", "2026-09-20T20:00:00Z")],
      fromZone: "UTC",
      toZone: "Asia/Karachi",
      now: NOW,
    });
    expect(moves.map((m) => m.to)).toEqual(["2026-09-19T15:00:00.000Z", "2026-09-20T15:00:00.000Z"]);
    expect(moves[0]!.from).toBe("2026-09-19T20:00:00.000Z");
  });

  it("leaves past and in-progress classes exactly where they are", () => {
    const moves = planZoneRetime({
      sessions: [s("held", "2026-09-05T20:00:00Z"), s("now", "2026-09-16T12:00:00Z"), s("next", "2026-09-19T20:00:00Z")],
      fromZone: "UTC",
      toZone: "Asia/Karachi",
      now: NOW,
    });
    expect(moves.map((m) => m.id)).toEqual(["next"]);
  });

  it("writes nothing when the zone hasn't changed, or isn't set", () => {
    const sessions = [s("a", "2026-09-19T20:00:00Z")];
    expect(planZoneRetime({ sessions, fromZone: "UTC", toZone: "UTC", now: NOW })).toEqual([]);
    expect(planZoneRetime({ sessions, fromZone: "", toZone: "Asia/Karachi", now: NOW })).toEqual([]);
  });

  it("writes nothing when both zones are at the same offset", () => {
    // Karachi and Tashkent are both +05:00 with no daylight saving.
    const moves = planZoneRetime({
      sessions: [s("a", "2026-09-19T15:00:00Z")],
      fromZone: "Asia/Karachi",
      toZone: "Asia/Tashkent",
      now: NOW,
    });
    expect(moves).toEqual([]);
  });

  it("uses each class's own offset, so a daylight-saving change doesn't drift", () => {
    // London is +01:00 on 20 Oct and +00:00 on 20 Nov; New York is -04:00 then
    // -05:00. 18:00 London stays 18:00 New York across both.
    const moves = planZoneRetime({
      sessions: [s("oct", "2026-10-20T17:00:00Z"), s("nov", "2026-11-20T18:00:00Z")],
      fromZone: "Europe/London",
      toZone: "America/New_York",
      now: NOW,
    });
    expect(moves.map((m) => m.to)).toEqual(["2026-10-20T22:00:00.000Z", "2026-11-20T23:00:00.000Z"]);
  });

  it("shifts a class past a spring-forward gap in the new zone", () => {
    // London jumps 01:00 GMT -> 02:00 BST on 29 March 2026, so a class at
    // 01:30 has no London time that day: it lands the missing hour later.
    const moves = planZoneRetime({
      sessions: [s("gap", "2026-03-28T20:30:00Z")], // 01:30 in Karachi
      fromZone: "Asia/Karachi",
      toZone: "Europe/London",
      now: NOW - 400 * 86_400_000,
    });
    expect(moves[0]!.to).toBe("2026-03-29T01:30:00.000Z"); // 02:30 BST
  });
});
