import { describe, it, expect } from "vitest";
import {
  annotateSchedule,
  countdownParts,
  findFocusSession,
  humanCountdown,
  isJoinable,
  meetingProvider,
  sessionPhase,
  urgencyOf,
  wasMoved,
  type ClassSessionLike,
} from "./class-schedule";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Fixed reference instant so these tests never depend on the wall clock. */
const NOW = Date.parse("2026-09-05T12:00:00.000Z");

function session(
  offsetMs: number,
  overrides: Partial<ClassSessionLike> & { id?: string } = {}
): ClassSessionLike & { id: string } {
  return {
    id: overrides.id ?? `s-${offsetMs}`,
    starts_at: new Date(NOW + offsetMs).toISOString(),
    duration_minutes: 60,
    status: "scheduled",
    meet_url: "https://meet.google.com/abc-defg-hij",
    ...overrides,
  };
}

describe("sessionPhase — the clock decides", () => {
  it("marks a finished class as done without anyone ticking a box", () => {
    expect(sessionPhase(session(-2 * HOUR), NOW)).toBe("done");
  });

  it("marks a class in progress as live", () => {
    expect(sessionPhase(session(-10 * MIN), NOW)).toBe("live");
    // Exactly at the start time counts as live.
    expect(sessionPhase(session(0), NOW)).toBe("live");
  });

  it("marks a future class as upcoming", () => {
    expect(sessionPhase(session(3 * DAY), NOW)).toBe("upcoming");
  });

  it("treats the end of a class as the boundary, not the start", () => {
    const s = session(-60 * MIN, { duration_minutes: 60 });
    expect(sessionPhase(s, NOW)).toBe("done"); // ended exactly now
    expect(sessionPhase(s, NOW - 1)).toBe("live");
  });

  it("lets explicit statuses override the clock", () => {
    expect(sessionPhase(session(3 * DAY, { status: "cancelled" }), NOW)).toBe("cancelled");
    expect(sessionPhase(session(3 * DAY, { status: "completed" }), NOW)).toBe("done");
    expect(sessionPhase(session(-3 * DAY, { status: "cancelled" }), NOW)).toBe("cancelled");
  });

  it("runs a moved class on the clock at its new time: it can be next, live and joinable", () => {
    const moved = session(2 * MIN, { status: "rescheduled", moved_from: new Date(NOW - DAY).toISOString() });
    expect(sessionPhase(moved, NOW)).toBe("upcoming");
    expect(annotateSchedule([moved], NOW)[0]!.phase).toBe("next");
    expect(isJoinable(moved, NOW, 5)).toBe(true);
    expect(sessionPhase(moved, NOW + 10 * MIN)).toBe("live");
  });

  it("only calls a class moved when it really left an earlier slot", () => {
    const at = session(DAY);
    expect(wasMoved({ ...at, status: "rescheduled", moved_from: new Date(NOW).toISOString() })).toBe(true);
    // Hand-entered data: moved_from equal to the start time is not a move.
    expect(wasMoved({ ...at, status: "rescheduled", moved_from: at.starts_at })).toBe(false);
    expect(wasMoved({ ...at, status: "scheduled", moved_from: new Date(NOW).toISOString() })).toBe(false);
  });
});

describe("annotateSchedule — the roadmap highlights itself", () => {
  it("sorts chronologically, numbers, and names exactly one 'next'", () => {
    const annotated = annotateSchedule(
      [session(2 * DAY, { id: "c" }), session(-4 * DAY, { id: "a" }), session(-1 * DAY, { id: "b" })],
      NOW
    );
    expect(annotated.map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(annotated.map((s) => s.index)).toEqual([1, 2, 3]);
    expect(annotated.map((s) => s.phase)).toEqual(["done", "done", "next"]);
    expect(annotated.filter((s) => s.phase === "next")).toHaveLength(1);
  });

  it("never promotes a cancelled class to 'next'", () => {
    const annotated = annotateSchedule(
      [
        session(1 * DAY, { id: "cancelled", status: "cancelled" }),
        session(2 * DAY, { id: "real" }),
      ],
      NOW
    );
    expect(annotated.find((s) => s.id === "cancelled")?.phase).toBe("cancelled");
    expect(annotated.find((s) => s.id === "real")?.phase).toBe("next");
  });

  it("keeps 'live' rather than downgrading it to 'next'", () => {
    const annotated = annotateSchedule(
      [session(-10 * MIN, { id: "now" }), session(2 * DAY, { id: "later" })],
      NOW
    );
    expect(annotated.find((s) => s.id === "now")?.phase).toBe("live");
    expect(annotated.find((s) => s.id === "later")?.phase).toBe("next");
  });

  it("the scenario from the brief: two held classes, the rest follow on", () => {
    const held = [
      session(-4 * DAY, { id: "sep1" }),
      session(-1 * HOUR - 2 * DAY, { id: "sep3" }),
    ];
    const ahead = [session(3 * DAY, { id: "sep8" }), session(10 * DAY, { id: "sep15" })];
    const annotated = annotateSchedule([...held, ...ahead], NOW);
    expect(annotated.map((s) => s.phase)).toEqual(["done", "done", "next", "upcoming"]);
  });
});

describe("findFocusSession — what the countdown points at", () => {
  it("prefers a live class over the next one", () => {
    const annotated = annotateSchedule([session(-5 * MIN, { id: "live" }), session(DAY, { id: "next" })], NOW);
    expect(findFocusSession(annotated)?.id).toBe("live");
  });

  it("falls back to the next class", () => {
    const annotated = annotateSchedule([session(-5 * DAY), session(DAY, { id: "next" })], NOW);
    expect(findFocusSession(annotated)?.id).toBe("next");
  });

  it("returns null when the term is over", () => {
    expect(findFocusSession(annotateSchedule([session(-5 * DAY)], NOW))).toBeNull();
  });
});

describe("isJoinable — when the Join button opens", () => {
  const s = session(0); // starts now, runs 60 minutes

  it("opens exactly `lead` minutes before the start", () => {
    expect(isJoinable(s, NOW - 6 * MIN, 5)).toBe(false);
    expect(isJoinable(s, NOW - 5 * MIN, 5)).toBe(true);
  });

  it("stays open through the class and a short grace period after", () => {
    expect(isJoinable(s, NOW + 30 * MIN, 5)).toBe(true);
    expect(isJoinable(s, NOW + 70 * MIN, 5)).toBe(true); // 10 min into the grace
    expect(isJoinable(s, NOW + 100 * MIN, 5)).toBe(false); // grace expired
  });

  it("never opens for a cancelled class", () => {
    expect(isJoinable({ ...s, status: "cancelled" }, NOW, 5)).toBe(false);
  });

  it("honours a zero lead time", () => {
    expect(isJoinable(s, NOW - 1000, 0)).toBe(false);
    expect(isJoinable(s, NOW, 0)).toBe(true);
  });
});

describe("countdown formatting", () => {
  it("splits a duration into d/h/m/s", () => {
    const p = countdownParts(NOW + 2 * DAY + 3 * HOUR + 4 * MIN + 5000, NOW);
    expect(p).toMatchObject({ days: 2, hours: 3, minutes: 4, seconds: 5, elapsed: false });
  });

  it("clamps to zero once the moment has passed", () => {
    const p = countdownParts(NOW - 5000, NOW);
    expect(p).toMatchObject({ days: 0, hours: 0, minutes: 0, seconds: 0, elapsed: true });
  });

  it("phrases distances the way a person would", () => {
    expect(humanCountdown(NOW + 45_000, NOW)).toBe("in 45s");
    expect(humanCountdown(NOW + 30 * MIN, NOW)).toBe("in 30m");
    expect(humanCountdown(NOW + 2 * HOUR + 40 * MIN, NOW)).toBe("in 2h 40m");
    expect(humanCountdown(NOW + 3 * DAY, NOW)).toBe("in 3 days");
    expect(humanCountdown(NOW - 5 * MIN, NOW)).toBe("5m ago");
  });
});

describe("meetingProvider", () => {
  it("names the common services so the button can be specific", () => {
    expect(meetingProvider("https://meet.google.com/abc-defg-hij")).toBe("Google Meet");
    expect(meetingProvider("https://us02web.zoom.us/j/123")).toBe("Zoom");
    expect(meetingProvider("https://teams.microsoft.com/l/meetup-join/x")).toBe("Microsoft Teams");
    expect(meetingProvider("https://meet.jit.si/room")).toBe("Jitsi");
  });

  it("falls back to a generic word for anything else", () => {
    expect(meetingProvider("https://school.example.edu/bbb/room")).toBe("meeting");
    expect(meetingProvider(null)).toBe("meeting");
    expect(meetingProvider("not a url")).toBe("meeting");
  });
});

describe("urgencyOf — one rule for every countdown in the app", () => {
  it("tiers by how much time is left", () => {
    expect(urgencyOf(NOW + 5 * DAY, NOW)).toBe("later");
    expect(urgencyOf(NOW + 5 * HOUR, NOW)).toBe("near");
    expect(urgencyOf(NOW + 40 * MIN, NOW)).toBe("soon");
    expect(urgencyOf(NOW + 5 * MIN, NOW)).toBe("imminent");
    expect(urgencyOf(NOW - 1, NOW)).toBe("overdue");
  });

  it("puts each boundary in the tighter tier", () => {
    expect(urgencyOf(NOW + 15 * MIN, NOW)).toBe("imminent");
    expect(urgencyOf(NOW + 15 * MIN + 1, NOW)).toBe("soon");
    expect(urgencyOf(NOW + 60 * MIN, NOW)).toBe("soon");
    expect(urgencyOf(NOW + 60 * MIN + 1, NOW)).toBe("near");
    expect(urgencyOf(NOW + 24 * HOUR, NOW)).toBe("near");
    expect(urgencyOf(NOW + 24 * HOUR + 1, NOW)).toBe("later");
  });

  it("treats the exact moment as overdue, not imminent", () => {
    expect(urgencyOf(NOW, NOW)).toBe("overdue");
  });
});
