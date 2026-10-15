import { describe, expect, it } from "vitest";
import { currentPeriod, daysUntil, dueState, periodLabel, receiptLabel, shiftPeriod, todayIn } from "./periods";

describe("the classroom's own calendar", () => {
  // 2026-10-31 21:30 UTC is already 1 November in Karachi (UTC+5).
  const lateOctoberUtc = Date.UTC(2026, 9, 31, 21, 30);

  it("uses the classroom's day and month, not UTC's", () => {
    expect(todayIn("UTC", lateOctoberUtc)).toBe("2026-10-31");
    expect(todayIn("Asia/Karachi", lateOctoberUtc)).toBe("2026-11-01");
    expect(currentPeriod("Asia/Karachi", lateOctoberUtc)).toBe("2026-11");
  });

  it("falls back to UTC for a missing or broken timezone", () => {
    expect(todayIn(null, lateOctoberUtc)).toBe("2026-10-31");
    expect(todayIn("Not/AZone", lateOctoberUtc)).toBe("2026-10-31");
  });
});

describe("periods", () => {
  it("labels months and the one-time fee", () => {
    expect(periodLabel("2026-10")).toBe("October 2026");
    expect(periodLabel("once")).toBe("Course fee");
  });

  it("moves across a year boundary", () => {
    expect(shiftPeriod("2026-12", 1)).toBe("2027-01");
    expect(shiftPeriod("2027-01", -1)).toBe("2026-12");
    expect(shiftPeriod("once", 1)).toBe("once");
  });

  it("counts days to a due date", () => {
    expect(daysUntil("2026-10-10", "2026-10-07")).toBe(3);
    expect(daysUntil("2026-10-10", "2026-10-12")).toBe(-2);
  });

  it("shows receipt numbers the same way everywhere", () => {
    expect(receiptLabel(42)).toBe("R-0042");
    expect(receiptLabel(null)).toBe("");
  });
});

describe("dueState", () => {
  const base = { status: "open" as const, amountMinor: 500000, confirmedMinor: 0, pendingClaims: 0, dueOn: "2026-10-10", today: "2026-10-05" };

  it("is due before the date and overdue after it", () => {
    expect(dueState(base)).toBe("due");
    expect(dueState({ ...base, today: "2026-10-10" })).toBe("due");
    expect(dueState({ ...base, today: "2026-10-11" })).toBe("overdue");
  });

  it("puts money before the calendar", () => {
    expect(dueState({ ...base, confirmedMinor: 200000, today: "2026-10-20" })).toBe("part");
    expect(dueState({ ...base, confirmedMinor: 500000, today: "2026-10-20" })).toBe("paid");
    expect(dueState({ ...base, status: "paid" })).toBe("paid");
  });

  it("says when a claim is waiting for the teacher", () => {
    expect(dueState({ ...base, pendingClaims: 1, today: "2026-10-20" })).toBe("waiting");
    expect(dueState({ ...base, pendingClaims: 1, confirmedMinor: 500000 })).toBe("paid");
  });

  it("lets the teacher's decision win", () => {
    expect(dueState({ ...base, status: "waived", today: "2026-12-01" })).toBe("waived");
    expect(dueState({ ...base, status: "cancelled", confirmedMinor: 0 })).toBe("cancelled");
  });
});
