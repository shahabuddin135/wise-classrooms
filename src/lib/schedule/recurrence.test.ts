import { describe, expect, it } from "vitest";
import { describeRule, expandSeries, formatRule, parseRule, utcToZonedParts, zonedTimeToUtc, type Rule } from "./recurrence";

const iso = (ms: number) => new Date(ms).toISOString();
const rule = (text: string): Rule => {
  const r = parseRule(text);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe("parseRule", () => {
  it("reads weekly and daily rules and round-trips them", () => {
    const r = rule("FREQ=WEEKLY;BYDAY=SU,SA;UNTIL=20261218");
    expect(r).toEqual({ freq: "WEEKLY", interval: 1, byDay: ["SA", "SU"], until: "2026-12-18", count: null });
    expect(formatRule(r)).toBe("FREQ=WEEKLY;BYDAY=SA,SU;UNTIL=20261218");
    expect(rule("RRULE:FREQ=DAILY;INTERVAL=2;COUNT=5").interval).toBe(2);
  });

  it("refuses what it doesn't fully understand", () => {
    for (const bad of [
      "FREQ=MONTHLY;COUNT=3",
      "FREQ=WEEKLY;COUNT=3",
      "FREQ=WEEKLY;BYDAY=XX;COUNT=3",
      "FREQ=WEEKLY;BYDAY=MO",
      "FREQ=WEEKLY;BYDAY=MO;COUNT=2;UNTIL=20261201",
      "FREQ=WEEKLY;BYDAY=MO;COUNT=999",
      "FREQ=WEEKLY;BYDAY=MO;BYHOUR=9;COUNT=2",
      "FREQ=WEEKLY;BYDAY=MO;UNTIL=20260231",
      "FREQ=DAILY;BYDAY=MO;COUNT=2",
      "FREQ=WEEKLY;FREQ=DAILY;BYDAY=MO;COUNT=2",
    ]) {
      expect(parseRule(bad).ok, bad).toBe(false);
    }
  });
});

describe("zonedTimeToUtc", () => {
  it("converts a wall-clock time in a fixed-offset zone", () => {
    expect(iso(zonedTimeToUtc("2026-09-19", "20:00", "UTC"))).toBe("2026-09-19T20:00:00.000Z");
    expect(iso(zonedTimeToUtc("2026-09-19", "20:00", "Asia/Karachi"))).toBe("2026-09-19T15:00:00.000Z");
  });

  it("keeps the same local time across daylight saving", () => {
    // London: BST (UTC+1) until 25 Oct 2026, then GMT.
    expect(iso(zonedTimeToUtc("2026-10-24", "20:00", "Europe/London"))).toBe("2026-10-24T19:00:00.000Z");
    expect(iso(zonedTimeToUtc("2026-10-31", "20:00", "Europe/London"))).toBe("2026-10-31T20:00:00.000Z");
  });

  it("lands just after a time that doesn't exist, and on the first of a repeated one", () => {
    // New York springs forward at 02:00 on 8 Mar 2026: 02:30 doesn't exist.
    expect(iso(zonedTimeToUtc("2026-03-08", "02:30", "America/New_York"))).toBe("2026-03-08T07:30:00.000Z");
    // Falls back at 02:00 on 1 Nov 2026: 01:30 happens twice; take the first (EDT).
    expect(iso(zonedTimeToUtc("2026-11-01", "01:30", "America/New_York"))).toBe("2026-11-01T05:30:00.000Z");
  });
});

describe("expandSeries", () => {
  it("builds the Voyagers Academy term: Sat and Sun 20:00 UTC, 5 Sep to 18 Dec", () => {
    const r = expandSeries({ rule: rule("FREQ=WEEKLY;BYDAY=SA,SU;UNTIL=20261218"), startDate: "2026-09-05", startTime: "20:00", timeZone: "UTC" });
    if (!r.ok) throw new Error(r.error);
    const starts = r.value.starts.map(iso);
    expect(starts[0]).toBe("2026-09-05T20:00:00.000Z"); // a Saturday
    expect(starts[1]).toBe("2026-09-06T20:00:00.000Z");
    expect(starts.at(-1)).toBe("2026-12-13T20:00:00.000Z"); // last Sunday before 18 Dec
    expect(starts).toHaveLength(30);
    expect(r.value.truncated).toBe(false);
  });

  it("stays on local wall-clock time through a DST change", () => {
    const r = expandSeries({ rule: rule("FREQ=WEEKLY;BYDAY=SA;COUNT=3"), startDate: "2026-10-17", startTime: "18:00", timeZone: "Europe/London" });
    if (!r.ok) throw new Error(r.error);
    expect(r.value.starts.map(iso)).toEqual([
      "2026-10-17T17:00:00.000Z",
      "2026-10-24T17:00:00.000Z",
      "2026-10-31T18:00:00.000Z",
    ]);
  });

  it("honours intervals and counts", () => {
    const fortnightly = expandSeries({ rule: rule("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=4"), startDate: "2026-09-02", startTime: "09:00", timeZone: "UTC" });
    if (!fortnightly.ok) throw new Error(fortnightly.error);
    // Starts on a Wednesday: that week's Wed, then two weeks later Mon + Wed, then Mon.
    expect(fortnightly.value.starts.map((ms) => iso(ms).slice(0, 10))).toEqual(["2026-09-02", "2026-09-14", "2026-09-16", "2026-09-28"]);

    const daily = expandSeries({ rule: rule("FREQ=DAILY;INTERVAL=3;COUNT=3"), startDate: "2026-09-01", startTime: "07:15", timeZone: "UTC" });
    if (!daily.ok) throw new Error(daily.error);
    expect(daily.value.starts.map(iso)).toEqual(["2026-09-01T07:15:00.000Z", "2026-09-04T07:15:00.000Z", "2026-09-07T07:15:00.000Z"]);
  });

  it("caps an open-ended series and rejects impossible ones", () => {
    const big = expandSeries({ rule: rule("FREQ=DAILY;UNTIL=20271231"), startDate: "2026-01-01", startTime: "10:00", timeZone: "UTC" });
    expect(big.ok && big.value.starts.length === 200 && big.value.truncated).toBe(true);
    expect(expandSeries({ rule: rule("FREQ=WEEKLY;BYDAY=MO;UNTIL=20260101"), startDate: "2026-02-01", startTime: "10:00", timeZone: "UTC" }).ok).toBe(false);
    expect(expandSeries({ rule: rule("FREQ=WEEKLY;BYDAY=MO;COUNT=1"), startDate: "2026-02-01", startTime: "25:00", timeZone: "UTC" }).ok).toBe(false);
    expect(expandSeries({ rule: rule("FREQ=WEEKLY;BYDAY=MO;COUNT=1"), startDate: "2026-02-01", startTime: "10:00", timeZone: "Mars/Olympus" }).ok).toBe(false);
  });
});

describe("utcToZonedParts", () => {
  it("is the inverse of zonedTimeToUtc", () => {
    for (const [date, time, tz] of [["2026-09-19", "20:00", "Asia/Karachi"], ["2026-10-31", "20:00", "Europe/London"], ["2026-01-01", "00:05", "America/Los_Angeles"]] as const) {
      expect(utcToZonedParts(zonedTimeToUtc(date, time, tz), tz)).toEqual({ date, time });
    }
  });
});

describe("describeRule", () => {
  it("reads naturally", () => {
    expect(describeRule(rule("FREQ=WEEKLY;BYDAY=SA,SU;COUNT=2"), "20:00")).toBe("Every Sat and Sun at 20:00");
    expect(describeRule(rule("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE,FR;COUNT=2"), "18:30")).toBe("Every 2 weeks on Mon, Wed and Fri at 18:30");
    expect(describeRule(rule("FREQ=DAILY;COUNT=2"), "09:00")).toBe("Every day at 09:00");
  });
});
