import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ lessons: vi.fn(), quizzes: vi.fn(), results: vi.fn() }));
vi.mock("@/lib/data/lessons", () => ({
  listLessons: mocks.lessons,
  listLessonQuizzes: mocks.quizzes,
  listMyQuizResults: mocks.results,
}));

import { getPickUp } from "./pick-up";
import { annotateSchedule, type ClassSessionView } from "@/lib/class-schedule";
import type { AssignmentListItem } from "@/lib/data/assignments";

const NOW = Date.parse("2026-10-09T12:00:00.000Z");
const hours = (n: number) => new Date(NOW + n * 3600_000).toISOString();

const session = (over: Partial<ClassSessionView> & { id: string; title: string; starts_at: string }): ClassSessionView => ({
  topic: null,
  duration_minutes: 60,
  status: "scheduled",
  status_reason: null,
  moved_from: null,
  is_published: true,
  resolvedMeetUrl: null,
  series_id: null,
  detached: false,
  ...over,
});

const work = (id: string, title: string, dueInHours: number | null, status: string | null): AssignmentListItem =>
  ({
    assignment: {
      id,
      title,
      summary: null,
      due_at: dueInHours === null ? null : hours(dueInHours),
      created_at: hours(-100),
    },
    mySubmissionStatus: status,
  }) as unknown as AssignmentListItem;

const base = {
  portalId: "p1",
  slug: "voyagers",
  isAdmin: false,
  isStudent: true,
  isGhost: false,
  joinLeadMinutes: 10,
  timeZone: "Asia/Karachi",
  serverNow: NOW,
};

const noCourse = () => {
  mocks.lessons.mockResolvedValue({ lessons: [] });
  mocks.quizzes.mockResolvedValue(new Map());
  mocks.results.mockResolvedValue(new Map());
};

afterEach(() => vi.clearAllMocks());

describe("what to pick up next", () => {
  it("puts a class happening right now at the front, with a join button", async () => {
    noCourse();
    const sessions = annotateSchedule(
      [
        session({ id: "c1", title: "Intro to Loops", starts_at: hours(-0.25), meet_url: "https://meet.example.com/x", resolvedMeetUrl: "https://meet.example.com/x" }),
        session({ id: "c2", title: "Lists", starts_at: hours(48) }),
      ],
      NOW
    );
    const items = await getPickUp({ ...base, sessions, assignments: [] });
    // A student is reminded to tap in too: the register is built from it (P17, P21).
    expect(items[0]).toMatchObject({ kind: "live", title: "Intro to Loops", cta: "Join and tap in", urgent: true });
    expect(items.at(-1)).toMatchObject({ kind: "class", title: "Lists" });
  });

  it("puts work sent back for changes before work that is merely due", async () => {
    noCourse();
    const items = await getPickUp({
      ...base,
      sessions: [],
      assignments: [work("a1", "Practice loops", 6, null), work("a2", "Reflection", 100, "needs_changes")],
    });
    expect(items.map((i) => i.kind)).toEqual(["fix", "work"]);
    expect(items[0]!.title).toBe("Reflection");
  });

  it("leaves out work that is handed in, far off, or already late", async () => {
    noCourse();
    const items = await getPickUp({
      ...base,
      sessions: [],
      assignments: [
        work("a1", "Handed in", 6, "submitted"),
        work("a2", "Next month", 24 * 20, null),
        work("a3", "Missed it", -48, null),
        work("a4", "Due tomorrow", 20, null),
      ],
    });
    expect(items.map((i) => i.title)).toEqual(["Due tomorrow"]);
    // 20 hours from midday Thursday lands on Friday morning in Karachi.
    expect(items[0]!.eyebrow).toBe("Due soon");
  });

  it("says 'due today' only for the classroom's own today", async () => {
    noCourse();
    // Midday UTC is 5pm in Karachi: +4h is still tonight, +20h is tomorrow.
    const items = await getPickUp({
      ...base,
      sessions: [],
      assignments: [work("a1", "Tonight", 4, null), work("a2", "Tomorrow", 20, null)],
    });
    expect(items.map((i) => [i.title, i.eyebrow])).toEqual([
      ["Tonight", "Due today"],
      ["Tomorrow", "Due soon"],
    ]);
  });

  it("offers the next lesson whose quiz isn't passed, and a retry when one was attempted", async () => {
    mocks.lessons.mockResolvedValue({
      lessons: [
        { id: "l1", title: "Counting with loops", summary: "for and while" },
        { id: "l2", title: "Lists and indexes", summary: "items in order" },
      ],
    });
    mocks.quizzes.mockResolvedValue(new Map([["l1", { id: "q1" }], ["l2", { id: "q2" }]]));
    mocks.results.mockResolvedValue(new Map([["q1", { passed: true }], ["q2", { passed: false }]]));

    const items = await getPickUp({ ...base, sessions: [], assignments: [] });
    expect(items[0]).toMatchObject({ kind: "quiz", title: "Lists and indexes", cta: "Try the quiz again" });
  });

  it("gives a teacher the review queue instead of homework", async () => {
    const items = await getPickUp({
      ...base,
      isAdmin: true,
      isStudent: false,
      reviewCount: 3,
      sessions: [],
      assignments: [work("a1", "Practice loops", 6, null)],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "review", title: "3 submissions to review", urgent: true });
    expect(mocks.lessons).not.toHaveBeenCalled();
  });

  it("never grows past six cards", async () => {
    noCourse();
    const assignments = Array.from({ length: 12 }, (_, i) => work(`a${i}`, `Task ${i}`, 10, "needs_changes"));
    const items = await getPickUp({ ...base, sessions: [], assignments });
    expect(items).toHaveLength(6);
  });

  it("still answers when the course cannot be read", async () => {
    mocks.lessons.mockRejectedValue(new Error("no course"));
    mocks.quizzes.mockResolvedValue(new Map());
    mocks.results.mockResolvedValue(new Map());
    const items = await getPickUp({ ...base, sessions: [], assignments: [work("a1", "Due tomorrow", 20, null)] });
    expect(items.map((i) => i.title)).toEqual(["Due tomorrow"]);
  });
});

describe("fees in the strip", () => {
  it("puts an overdue fee in front of the student, urgent, linking to fees", async () => {
    noCourse();
    const items = await getPickUp({
      ...base,
      sessions: [],
      assignments: [],
      fees: { nextDue: { label: "October 2026", leftMinor: 500000, currency: "PKR", dueOn: "2026-10-05", state: "overdue" } },
    });
    const fee = items.find((i) => i.kind === "fee")!;
    expect(fee.eyebrow).toBe("Fee overdue");
    expect(fee.title).toBe("October 2026: Rs\u00a05,000");
    expect(fee.subtitle).toBe("Was due on 5 Oct");
    expect(fee.urgent).toBe(true);
    expect(fee.href).toBe("/p/voyagers/fees");
  });

  it("says a claimed payment is being checked rather than asking again", async () => {
    noCourse();
    const items = await getPickUp({
      ...base,
      sessions: [],
      assignments: [],
      fees: { nextDue: { label: "October 2026", leftMinor: 500000, currency: "PKR", dueOn: "2026-10-10", state: "waiting" } },
    });
    expect(items.find((i) => i.kind === "fee")!.title).toBe("Your teacher is checking your payment");
  });

  it("shows teachers payments to check and an unbilled month", async () => {
    const items = await getPickUp({
      ...base,
      isAdmin: true,
      isStudent: false,
      sessions: [],
      assignments: [],
      fees: { pendingClaims: 2, unbilled: { label: "October 2026" } },
    });
    const titles = items.filter((i) => i.kind === "fee").map((i) => i.title);
    expect(titles).toEqual(["2 payments to check", "Bill October 2026"]);
  });
});

describe("recommendations for a new teacher", () => {
  const teacher = { ...base, isAdmin: true, isStudent: false, assignments: [] };
  const ready = { students: 12, hasFeePlan: true, notes: { sent: 12, weekStart: "2026-10-05" } };
  const later = session({ id: "c9", title: "Class 9", starts_at: hours(48) });

  it("shows nothing once the classroom is going", async () => {
    const items = await getPickUp({ ...teacher, sessions: annotateSchedule([later], NOW), setup: ready });
    expect(items.filter((i) => i.kind === "tip")).toEqual([]);
  });

  it("asks for a class, students, notes and a fee only while each is missing", async () => {
    const empty = await getPickUp({ ...teacher, sessions: [], setup: { students: 0, hasFeePlan: false, notes: { sent: 0, weekStart: "2026-10-05" } } });
    expect(empty.filter((i) => i.kind === "tip").map((i) => i.title)).toEqual(["Schedule your next class", "Share your class link"]);

    const withStudents = await getPickUp({ ...teacher, sessions: annotateSchedule([later], NOW), setup: { students: 5, hasFeePlan: false, notes: { sent: 2, weekStart: "2026-10-05" } } });
    const tips = withStudents.filter((i) => i.kind === "tip");
    expect(tips.map((i) => i.title)).toEqual(["Send this week's notes home", "Set your fee"]);
    expect(tips[0]!.subtitle).toMatch(/^2 of 5 sent/);
    expect(tips[0]!.dismissKey).toBe("week:2026-10-05");
    expect(tips.every((t) => !t.urgent)).toBe(true);
  });

  it("doesn't recommend features whose migration isn't applied", async () => {
    const items = await getPickUp({ ...teacher, sessions: annotateSchedule([later], NOW), setup: { students: 5, hasFeePlan: null, notes: null } });
    expect(items.filter((i) => i.kind === "tip")).toEqual([]);
  });

  it("puts recommendations after anything urgent", async () => {
    const items = await getPickUp({ ...teacher, sessions: [], reviewCount: 3, setup: { students: 0, hasFeePlan: false, notes: null } });
    expect(items[0]!.kind).toBe("review");
    expect(items.slice(1).every((i) => i.kind === "tip")).toBe(true);
  });
});
