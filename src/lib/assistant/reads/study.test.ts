import { describe, expect, it, vi } from "vitest";

// get_lesson reads through the data layer; a fake lesson with a real-looking
// quiz lets us prove what the tool never hands to the model.
vi.mock("@/lib/data/lessons", () => ({
  getLesson: vi.fn(async () => ({
    lesson: { id: "l-1", title: "Loops", summary: "for and while", body_md: "A loop repeats.", practice_md: "Print 1 to 5.", urdu_md: "لوپ", estimated_minutes: 20, is_published: true },
    quiz: { id: "q-1", pass_percent: 70, xp_reward: 10 },
    questions: [{ id: "qq-1", prompt: "What does a loop do?", options: [{ id: "a", text: "SECRET-OPTION-TEXT" }] }],
    attempts: [],
    prev: null,
    next: { id: "l-2", title: "Functions" },
  })),
  listLessons: vi.fn(),
  listLessonQuizzes: vi.fn(),
  listMyQuizResults: vi.fn(),
}));

import { missedQuestions } from "./study";
import { assistantTools, isOpenFor } from "../tools";
import type { ToolContext } from "../tool-types";

const base = { portalId: "p-1", slug: "voyagers", timeZone: "Asia/Karachi", userId: "u-1" };
const student: ToolContext = { ...base, role: "student" };
const owner: ToolContext = { ...base, role: "owner" };

describe("who gets which study tools", () => {
  it("gives students their own feedback and quiz review", () => {
    const names = Object.keys(assistantTools(student));
    expect(names).toEqual(expect.arrayContaining(["list_lessons", "get_lesson", "list_materials", "get_my_feedback", "review_my_quiz"]));
  });

  it("leaves a student's own-work tools out of a teacher's set", () => {
    const names = Object.keys(assistantTools(owner));
    expect(names).toEqual(expect.arrayContaining(["list_lessons", "get_lesson", "list_materials"]));
    expect(names).not.toContain("get_my_feedback");
    expect(names).not.toContain("review_my_quiz");
  });
});

describe("get_lesson", () => {
  it("never hands the model a quiz question or option, only how big the quiz is", async () => {
    const set = assistantTools(student);
    const out = (await (set.get_lesson as unknown as { execute: (i: unknown, o: { toolCallId: string }) => Promise<string> }).execute(
      { lesson_id: "11111111-1111-4111-8111-111111111111" },
      { toolCallId: "t" }
    )) as string;
    expect(out).not.toContain("SECRET-OPTION-TEXT");
    expect(out).not.toContain("What does a loop do?");
    expect(JSON.parse(out)).toMatchObject({ title: "Loops", quiz: { questions: 1, pass_percent: 70, xp: 10, mine: "not_tried" }, next: "Functions" });
  });
});

describe("missedQuestions", () => {
  const questions = [
    { id: "q1", prompt: "Which prints 1 to 3?", explanation: "range(1, 4) stops before 4.", options: [{ id: "a", text: "range(1, 4)", correct: true }, { id: "b", text: "range(1, 3)" }] },
    { id: "q2", prompt: "Pick both loops", explanation: "for and while are both loops.", options: [{ id: "a", text: "for", correct: true }, { id: "b", text: "while", correct: true }, { id: "c", text: "if" }] },
    { id: "q3", prompt: "Unanswered", explanation: null, options: [{ id: "a", text: "yes", correct: true }, { id: "b", text: "no" }] },
  ];

  it("lists only what was missed, in words, with the reason", () => {
    const missed = missedQuestions(questions, { q1: ["a"], q2: ["a"] });
    expect(missed.map((m) => m.question)).toEqual(["Pick both loops", "Unanswered"]);
    expect(missed[0]).toEqual({ question: "Pick both loops", you_picked: ["for"], right_answer: ["for", "while"], why: "for and while are both loops." });
    expect(missed[1]!.you_picked).toEqual(["nothing"]);
  });

  it("marks a multi-answer question right only when every correct option is chosen, in any order", () => {
    expect(missedQuestions(questions.slice(1, 2), { q2: ["b", "a"] })).toEqual([]);
    expect(missedQuestions(questions.slice(1, 2), { q2: ["a", "b", "c"] })).toHaveLength(1);
  });

  it("returns nothing missed for a perfect attempt", () => {
    expect(missedQuestions(questions, { q1: ["a"], q2: ["a", "b"], q3: ["a"] })).toEqual([]);
  });
});

describe("what counts as still to do", () => {
  it("for a student: open work not yet handed in, or sent back for changes", () => {
    expect(isOpenFor("student", "published", null)).toBe(true);
    expect(isOpenFor("student", "published", "draft")).toBe(true);
    expect(isOpenFor("student", "published", "needs_changes")).toBe(true);
    expect(isOpenFor("student", "published", "submitted")).toBe(false);
    expect(isOpenFor("student", "published", "approved")).toBe(false);
    expect(isOpenFor("student", "closed", null)).toBe(false);
  });

  it("for a teacher: whatever is published", () => {
    expect(isOpenFor("owner", "published", null)).toBe(true);
    expect(isOpenFor("admin", "draft", null)).toBe(false);
  });
});
