import { describe, it, expect } from "vitest";
import {
  formatInZone,
  isValidTimeZone,
  offsetMinutes,
  relativeFrom,
  sameWallClock,
  zoneLabel,
} from "./datetime";

// The Voyagers series: Saturday 19 September 2026, 20:00 UTC.
const CLASS = "2026-09-19T20:00:00.000Z";

describe("formatInZone — the same instant, told correctly in each zone", () => {
  it("shows the class at 8 pm in UTC, the zone it was scheduled in", () => {
    expect(formatInZone(CLASS, "UTC", "time")).toBe("8:00 pm");
    expect(formatInZone(CLASS, "UTC", "date")).toContain("Sat");
  });

  it("shows the NEXT day at 1 am for a student in Pakistan (UTC+5)", () => {
    // The bug this replaces rendered this local time under a "UTC" label.
    expect(formatInZone(CLASS, "Asia/Karachi", "time")).toBe("1:00 am");
    expect(formatInZone(CLASS, "Asia/Karachi", "date")).toContain("Sun");
  });

  it("is deterministic: the same inputs give the same text every time", () => {
    const a = formatInZone(CLASS, "America/New_York");
    const b = formatInZone(CLASS, "America/New_York");
    expect(a).toBe(b);
    expect(a).toContain("4:00 pm");
  });

  it("falls back to UTC for a missing or unknown zone instead of throwing", () => {
    expect(formatInZone(CLASS, null, "time")).toBe("8:00 pm");
    expect(formatInZone(CLASS, "Not/AZone", "time")).toBe("8:00 pm");
  });

  it("returns an empty string for an invalid date", () => {
    expect(formatInZone("not a date", "UTC")).toBe("");
  });
});

describe("zone helpers", () => {
  it("labels zones", () => {
    expect(zoneLabel(CLASS, "UTC")).toBe("UTC");
    expect(zoneLabel(CLASS, "Asia/Karachi")).toBe("GMT+5");
  });

  it("computes offsets, including daylight saving", () => {
    expect(offsetMinutes(CLASS, "UTC")).toBe(0);
    expect(offsetMinutes(CLASS, "Asia/Karachi")).toBe(300);
    // New York is on EDT (UTC-4) in September and EST (UTC-5) in December.
    expect(offsetMinutes(CLASS, "America/New_York")).toBe(-240);
    expect(offsetMinutes("2026-12-12T20:00:00Z", "America/New_York")).toBe(-300);
  });

  it("knows when two zones read the same wall clock", () => {
    expect(sameWallClock(CLASS, "UTC", "Europe/London")).toBe(false); // BST in September
    expect(sameWallClock("2026-12-12T20:00:00Z", "UTC", "Europe/London")).toBe(true); // GMT in December
    expect(sameWallClock(CLASS, "UTC", "Asia/Karachi")).toBe(false);
  });

  it("validates zone names", () => {
    expect(isValidTimeZone("Asia/Karachi")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});

describe("relativeFrom", () => {
  const NOW = Date.parse(CLASS);
  it("phrases recent moments briefly", () => {
    expect(relativeFrom(NOW - 10_000, NOW)).toBe("just now");
    expect(relativeFrom(NOW - 5 * 60_000, NOW)).toBe("5m ago");
    expect(relativeFrom(NOW - 3 * 3_600_000, NOW)).toBe("3h ago");
    expect(relativeFrom(NOW - 2 * 86_400_000, NOW)).toBe("2d ago");
  });

  it("switches to a date after a week", () => {
    expect(relativeFrom(NOW - 10 * 86_400_000, NOW, "UTC")).toContain("Sept");
  });
});
