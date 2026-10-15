import { describe, expect, it } from "vitest";
import { mondayOf, weekWindow, daysSince } from "./window";
import { rankStudents, triage, type StudentSignals } from "./triage";
import { draftNote, NOTE_MAX } from "./note";
import { formatMoney } from "@/lib/fees/money";

const fine: StudentSignals = {
  userId: "u",
  name: "Ayesha Khan",
  isGuest: false,
  classes: { held: 3, attended: 3, late: 0, absent: 0, excused: 0 },
  work: { due: 2, handedIn: 2, missingThisWeek: [], stillMissing: [], sentBack: [] },
  quizzes: { passed: 1, notPassed: [] },
  lastSeenDays: 1,
  fee: { state: "paid", label: "October 2026", leftMinor: 0, currency: "PKR", dueOn: "2026-10-10" },
  lastNoteDays: 7,
};

describe("the week window", () => {
  it("covers the last 7 days in the classroom's timezone and files under Monday", () => {
    // Saturday 10 Oct 2026, 21:00 UTC is already Sunday 11 Oct in Karachi.
    const w = weekWindow("Asia/Karachi", Date.UTC(2026, 9, 10, 21, 0));
    expect(w).toMatchObject({ from: "2026-10-05", to: "2026-10-11", weekStart: "2026-10-05" });
  });

  it("finds the Monday of any day", () => {
    expect(mondayOf("2026-10-11")).toBe("2026-10-05"); // Sunday
    expect(mondayOf("2026-10-12")).toBe("2026-10-12"); // Monday
    expect(mondayOf("2026-10-14")).toBe("2026-10-12"); // Wednesday
  });

  it("counts whole days since", () => {
    const now = Date.UTC(2026, 9, 10, 12);
    expect(daysSince(new Date(now - 3 * 86_400_000 - 1000).toISOString(), now)).toBe(3);
    expect(daysSince(null, now)).toBeNull();
  });
});

describe("triage", () => {
  it("finds nothing wrong with a good week, and says what went well", () => {
    const t = triage(fine, formatMoney);
    expect(t.level).toBe("fine");
    expect(t.concerns).toEqual([]);
    expect(t.good.map((g) => g.text)).toEqual(["Came to every class", "Handed in everything due", "Passed 1 quiz"]);
  });

  it("puts the heaviest concern first, in words", () => {
    const t = triage(
      {
        ...fine,
        classes: { held: 3, attended: 1, late: 0, absent: 2, excused: 0 },
        work: { due: 2, handedIn: 1, missingThisWeek: [{ title: "Tool calls", dueAt: "" }], stillMissing: [], sentBack: [] },
        fee: { state: "overdue", label: "October 2026", leftMinor: 500000, currency: "PKR", dueOn: "2026-10-10" },
      },
      formatMoney
    );
    expect(t.level).toBe("needs-you");
    expect(t.concerns.map((c) => c.text)).toEqual([
      "Missed 2 of 3 classes",
      "Didn't hand in 1 of 2 tasks due this week",
      "Fee overdue: Rs 5,000",
    ]);
  });

  it("does not count a class nobody took a register for", () => {
    const t = triage({ ...fine, classes: { held: 0, attended: 0, late: 0, absent: 0, excused: 0 } }, formatMoney);
    expect(t.concerns).toEqual([]);
    expect(t.good.find((g) => g.key === "all-classes")).toBeUndefined();
  });

  it("notices a student who has gone quiet", () => {
    expect(triage({ ...fine, lastSeenDays: 15 }, formatMoney).concerns[0]!.text).toBe("Not seen for 15 days");
    expect(triage({ ...fine, lastSeenDays: null }, formatMoney).concerns[0]!.text).toBe("Hasn't opened the classroom yet");
  });

  it("only reminds about a missing note without calling the student a worry", () => {
    const t = triage({ ...fine, lastNoteDays: null }, formatMoney);
    expect(t.concerns.map((c) => c.text)).toEqual(["No note home yet"]);
    expect(t.level).toBe("fine");
  });

  it("ranks worst first, then by name", () => {
    const ranked = rankStudents(
      [
        { ...fine, userId: "b", name: "Bilal" },
        { ...fine, userId: "c", name: "Chand", lastSeenDays: 20 },
        { ...fine, userId: "a", name: "Ayesha" },
      ],
      formatMoney
    );
    expect(ranked.map((r) => r.name)).toEqual(["Chand", "Ayesha", "Bilal"]);
  });
});

describe("the family note", () => {
  const base = { classroom: "AI Agents", teacherName: "Sir Shahab", from: "2026-10-04", to: "2026-10-10", nextClass: "Tuesday 7 pm", familyUrl: null, money: formatMoney };

  it("gives the real numbers and thanks the family for a good week", () => {
    const note = draftNote({ ...base, signals: fine });
    expect(note).toBe(
      [
        "Assalam o Alaikum. Ayesha's week in AI Agents (4 Oct to 10 Oct):",
        "Came to 3 of 3 classes, handed in 2 of 2 tasks and passed 1 quiz.",
        "A very good week. Thank you for your support.",
        "Sir Shahab, AI Agents",
      ].join("\n")
    );
  });

  it("names one next step: the missing task before anything else", () => {
    const note = draftNote({
      ...base,
      signals: {
        ...fine,
        classes: { held: 3, attended: 2, late: 1, absent: 1, excused: 0 },
        work: { due: 2, handedIn: 1, missingThisWeek: [{ title: "Build a tool call", dueAt: "" }], stillMissing: [], sentBack: [] },
      },
    });
    expect(note).toContain("Came to 2 of 3 classes (late to 1), handed in 1 of 2 tasks and passed 1 quiz.");
    expect(note).toContain('This week: please make sure Ayesha hands in "Build a tool call".');
    expect(note).not.toContain("next class is");
  });

  it("asks them to join the next class when absences are the only concern", () => {
    const note = draftNote({ ...base, signals: { ...fine, classes: { held: 3, attended: 1, late: 0, absent: 2, excused: 0 } } });
    expect(note).toContain("This week: the next class is Tuesday 7 pm. Please make sure Ayesha joins.");
  });

  it("adds an overdue fee and the family link", () => {
    const note = draftNote({
      ...base,
      familyUrl: "https://example.com/r/abc",
      signals: { ...fine, fee: { state: "overdue", label: "October 2026", leftMinor: 500000, currency: "PKR", dueOn: "2026-10-10" } },
    });
    expect(note).toContain("The fee for October 2026 (Rs 5,000) was due on 10 Oct.");
    expect(note).toContain("See Ayesha's classes and work: https://example.com/r/abc");
  });

  it("is honest when there was nothing to report, and never uses em dashes", () => {
    const note = draftNote({
      ...base,
      signals: { ...fine, classes: { held: 0, attended: 0, late: 0, absent: 0, excused: 0 }, work: { due: 0, handedIn: 0, missingThisWeek: [], stillMissing: [], sentBack: [] }, quizzes: { passed: 0, notPassed: [] } },
    });
    expect(note).toContain("There were no classes with a register or tasks due this week.");
    expect(note).not.toContain("—");
  });

  it("stays short enough for a WhatsApp preview", () => {
    const long = "A very long assignment title ".repeat(10);
    const note = draftNote({
      ...base,
      familyUrl: "https://example.com/r/" + "x".repeat(200),
      signals: { ...fine, name: "Muhammad Abdullah Khan", work: { due: 9, handedIn: 0, missingThisWeek: [{ title: long, dueAt: "" }], stillMissing: [], sentBack: [] } },
    });
    expect(note.length).toBeLessThanOrEqual(NOTE_MAX);
    expect(note).toContain('"A very long assignment title A very long assignment title...');
  });
});
