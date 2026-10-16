import { describe, expect, it } from "vitest";
import { courseWeek, duePill, latestActivity, tallySubmissions, type ActivityItem } from "./dashboard";

const NOW = Date.parse("2026-10-16T12:00:00.000Z");
const day = (n: number) => new Date(NOW + n * 86_400_000).toISOString();
const cls = (starts_at: string, status: "scheduled" | "cancelled" = "scheduled") => ({ starts_at, duration_minutes: 60, status });

describe("courseWeek", () => {
  const term = [cls(day(-14)), cls(day(-13)), cls(day(-7)), cls(day(0)), cls(day(7))];

  it("counts weeks from the first class", () => {
    expect(courseWeek(term, term[0]!)).toBe(1);
    expect(courseWeek(term, term[1]!)).toBe(1);
    expect(courseWeek(term, term[2]!)).toBe(2);
    expect(courseWeek(term, term[4]!)).toBe(4);
  });

  it("ignores a cancelled first class", () => {
    const sessions = [cls(day(-7), "cancelled"), cls(day(0)), cls(day(7))];
    expect(courseWeek(sessions, sessions[2]!)).toBe(2);
  });

  it("has nothing to say without a schedule", () => {
    expect(courseWeek([], cls(day(0)))).toBeNull();
  });
});

describe("tallySubmissions", () => {
  it("counts hand-ins and what waits for review, never drafts", () => {
    const t = tallySubmissions([
      { assignment_id: "a", status: "submitted" },
      { assignment_id: "a", status: "under_review" },
      { assignment_id: "a", status: "approved" },
      { assignment_id: "a", status: "draft" },
      { assignment_id: "b", status: "needs_changes" },
    ]);
    expect(t.get("a")).toEqual({ submitted: 3, toReview: 2 });
    expect(t.get("b")).toEqual({ submitted: 1, toReview: 0 });
  });
});

describe("duePill", () => {
  it("tells a teacher what is waiting for them first", () => {
    expect(duePill({ isAdmin: true, dueAt: day(2), now: NOW, tally: { submitted: 5, toReview: 2 } })).toEqual({ label: "2 to review", tone: "warning" });
    expect(duePill({ isAdmin: true, dueAt: day(2), now: NOW })).toEqual({ label: "Upcoming", tone: "brand" });
    expect(duePill({ isAdmin: true, dueAt: day(-1), now: NOW }).label).toBe("Past due");
    expect(duePill({ isAdmin: true, dueAt: null, now: NOW }).label).toBe("No due date");
  });

  it("tells a student where their own work stands", () => {
    expect(duePill({ isAdmin: false, dueAt: day(2), now: NOW, mine: null }).label).toBe("To do");
    expect(duePill({ isAdmin: false, dueAt: day(-1), now: NOW, mine: null })).toEqual({ label: "Late", tone: "danger" });
    expect(duePill({ isAdmin: false, dueAt: day(-1), now: NOW, mine: "submitted" }).label).toBe("Submitted");
    expect(duePill({ isAdmin: false, dueAt: day(2), now: NOW, mine: "needs_changes" }).tone).toBe("warning");
    expect(duePill({ isAdmin: false, dueAt: day(2), now: NOW, mine: "approved" }).tone).toBe("success");
  });
});

describe("latestActivity", () => {
  const item = (id: string, at: string): ActivityItem => ({ id, kind: "announcement", actor: null, avatarUrl: null, verb: "New announcement:", object: id, at, href: null });

  it("keeps the newest few, newest first, each once", () => {
    const out = latestActivity([item("a", day(-3)), item("b", day(-1)), item("c", day(-2)), item("b", day(-1)), item("d", "not a date")], 3);
    expect(out.map((i) => i.id)).toEqual(["b", "c", "a"]);
  });
});
