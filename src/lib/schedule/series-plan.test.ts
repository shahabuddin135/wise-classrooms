import { describe, expect, it } from "vitest";
import { planSeriesUpdate, type PlanSession } from "./series-plan";

const H = 3_600_000;
const NOW = Date.parse("2026-10-01T12:00:00Z");
const at = (hours: number) => new Date(NOW + hours * H).toISOString();
const MEET = "https://meet.google.com/old";
const s = (id: string, hours: number, extra: Partial<PlanSession> = {}): PlanSession => ({
  id,
  starts_at: at(hours),
  duration_minutes: 90,
  meet_url: MEET,
  status: "scheduled",
  detached: false,
  ...extra,
});
const base = { now: NOW, durationMinutes: 90, oldMeetUrl: MEET, newMeetUrl: MEET, hasContent: () => false };

describe("planSeriesUpdate", () => {
  it("does nothing when the rule produces the same classes", () => {
    const sessions = [s("a", 24), s("b", 48)];
    const plan = planSeriesUpdate({ ...base, sessions, newStarts: [NOW + 24 * H, NOW + 48 * H] });
    expect(plan).toEqual({ retime: [], insert: [], remove: [], detach: [], untouched: [] });
  });

  it("re-times future classes in order when the time changes", () => {
    const plan = planSeriesUpdate({ ...base, sessions: [s("a", 24), s("b", 48)], newStarts: [NOW + 25 * H, NOW + 49 * H] });
    expect(plan.retime).toEqual([
      { id: "a", starts_at: at(25), meet_url: MEET },
      { id: "b", starts_at: at(49), meet_url: MEET },
    ]);
  });

  it("never touches past, cancelled, moved or hand-edited classes", () => {
    const sessions = [
      s("past", -24),
      s("cancelled", 24, { status: "cancelled" }),
      s("moved", 30, { status: "rescheduled" }),
      s("edited", 36, { detached: true }),
      s("free", 48),
    ];
    const plan = planSeriesUpdate({ ...base, sessions, newStarts: [NOW + 50 * H] });
    expect(plan.untouched.sort()).toEqual(["cancelled", "edited", "moved", "past"]);
    expect(plan.retime).toEqual([{ id: "free", starts_at: at(50), meet_url: MEET }]);
  });

  it("adds classes for extra times, and ignores times already in the past", () => {
    const plan = planSeriesUpdate({ ...base, sessions: [s("a", 24)], newStarts: [NOW - 5 * H, NOW + 24 * H, NOW + 72 * H] });
    expect(plan.insert).toEqual([at(72)]);
    expect(plan.retime).toEqual([]);
  });

  it("removes classes the rule no longer needs, but keeps and detaches ones with work attached", () => {
    const sessions = [s("a", 24), s("b", 48), s("c", 72)];
    const plan = planSeriesUpdate({ ...base, sessions, newStarts: [NOW + 24 * H], hasContent: (id) => id === "c" });
    expect(plan.remove).toEqual(["b"]);
    expect(plan.detach).toEqual(["c"]);
  });

  it("moves classes on the old series link to the new one, but keeps a class's own link", () => {
    const sessions = [s("series-link", 24), s("own-link", 48, { meet_url: "https://zoom.us/j/1" })];
    const plan = planSeriesUpdate({ ...base, newMeetUrl: "https://meet.google.com/new", sessions, newStarts: [NOW + 24 * H, NOW + 48 * H] });
    expect(plan.retime).toEqual([{ id: "series-link", starts_at: at(24), meet_url: "https://meet.google.com/new" }]);
  });
});
