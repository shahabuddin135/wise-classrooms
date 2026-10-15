import { describe, expect, it } from "vitest";
import { checkInWindow } from "./attendance-window";
import { attendanceStreak, type AttendanceMark } from "./data/attendance";
import type { ClassSessionLike } from "./class-schedule";

const START = Date.parse("2026-10-09T15:00:00.000Z");
const klass = (over: Partial<ClassSessionLike> = {}): ClassSessionLike =>
  ({ starts_at: new Date(START).toISOString(), duration_minutes: 60, status: "scheduled", ...over }) as ClassSessionLike;

const minutes = (n: number) => START + n * 60_000;

describe("the check-in window", () => {
  it("opens 15 minutes before the class and closes 30 after it ends", () => {
    expect(checkInWindow(klass(), minutes(-16)).state).toBe("early");
    expect(checkInWindow(klass(), minutes(-15)).state).toBe("open");
    expect(checkInWindow(klass(), minutes(60 + 30)).state).toBe("open");
    expect(checkInWindow(klass(), minutes(91)).state).toBe("closed");
  });

  it("counts a check-in more than 10 minutes in as late", () => {
    expect(checkInWindow(klass(), minutes(9)).late).toBe(false);
    expect(checkInWindow(klass(), minutes(11)).late).toBe(true);
  });

  it("is shut for a cancelled class, whatever the time", () => {
    const off = checkInWindow(klass({ status: "cancelled" }), minutes(5));
    expect(off.state).toBe("cancelled");
    expect(off.open).toBe(false);
  });

  it("follows the class's own length", () => {
    expect(checkInWindow(klass({ duration_minutes: 120 }), minutes(140)).state).toBe("open");
    expect(checkInWindow(klass({ duration_minutes: 30 }), minutes(140)).state).toBe("closed");
  });
});

describe("the attendance streak", () => {
  const mark = (status: AttendanceMark["status"]): AttendanceMark => ({
    userId: "u1",
    status,
    source: "self",
    note: null,
    markedAt: new Date(START).toISOString(),
  });
  const order = ["c1", "c2", "c3", "c4"];

  it("counts back from the most recent class", () => {
    const byClass = new Map([
      ["c1", mark("present")],
      ["c2", mark("absent")],
      ["c3", mark("present")],
      ["c4", mark("late")],
    ]);
    expect(attendanceStreak(byClass, order)).toBe(2);
  });

  it("breaks on an absence, however good the rest was", () => {
    const byClass = new Map([
      ["c1", mark("present")],
      ["c2", mark("present")],
      ["c3", mark("present")],
      ["c4", mark("absent")],
    ]);
    expect(attendanceStreak(byClass, order)).toBe(0);
  });

  it("skips a class nobody took a register for, rather than ending the streak there", () => {
    const byClass = new Map([
      ["c1", mark("present")],
      ["c3", mark("present")],
      ["c4", mark("present")],
    ]);
    expect(attendanceStreak(byClass, order)).toBe(3);
  });

  it("skips an excused class the same way", () => {
    const byClass = new Map([
      ["c2", mark("present")],
      ["c3", mark("excused")],
      ["c4", mark("present")],
    ]);
    expect(attendanceStreak(byClass, order)).toBe(2);
  });

  it("is zero before anyone has been marked", () => {
    expect(attendanceStreak(new Map(), order)).toBe(0);
  });
});
