import { describe, expect, it } from "vitest";
import { parseWorld } from "../../../scripts/lib/parse-curriculum.mjs";
import { CURRICULUM } from "./curriculum.data";
import { curriculumSummary } from "./curriculum";

/**
 * Two kinds of check.
 *
 * The parser is checked against small examples, including the mistakes an
 * author actually makes. The bundled course is then checked as content: every
 * lesson teaches something, every quiz can be passed and can be failed, and no
 * question has an answer key that gives the game away.
 */

const world = (body: string) => parseWorld(`---\nmodule: World 1 · Test\nposition: 1\n---\n\n${body}`);

describe("parseWorld", () => {
  it("reads front matter, sessions, sections and a quiz", () => {
    const parsed = world(`# Session 1 · First class
summary: What we do.
minutes: 9

The lesson body.

## Your turn
Try this.

## Urdu
Aik do lines.

## Quiz
### What is a request?
- [x] A browser asking for something
- [ ] A server answering
> The browser asks first.
`);
    const lesson = parsed.lessons[0]!;
    expect(lesson.title).toBe("First class");
    expect(lesson.session).toBe(1);
    expect(lesson.summary).toBe("What we do.");
    expect(lesson.minutes).toBe(9);
    expect(lesson.body_md).toBe("The lesson body.");
    expect(lesson.practice_md).toBe("Try this.");
    expect(lesson.urdu_md).toBe("Aik do lines.");
    expect(lesson.quiz?.questions[0]).toMatchObject({
      prompt: "What is a request?",
      explanation: "The browser asks first.",
      options: [
        { id: "a", text: "A browser asking for something", correct: true },
        { id: "b", text: "A server answering", correct: false },
      ],
    });
  });

  it("keeps headings that are part of the lesson, and code fences", () => {
    const parsed = world(`# Session 1 · Code
## The postal picture
A heading inside the lesson stays in the body.

~~~js
const x = 1;
~~~

## Your turn
Do it.
`);
    const lesson = parsed.lessons[0]!;
    expect(lesson.body_md).toContain("## The postal picture");
    expect(lesson.body_md).toContain("const x = 1;");
    expect(lesson.practice_md).toBe("Do it.");
  });

  it("turns a project block into an assignment", () => {
    const parsed = world(`# Session 1 · One
Body.

# Project · Explain the journey
summary: Show the path.
xp: 60

Write it up.
`);
    expect(parsed.lessons).toHaveLength(1);
    expect(parsed.project).toEqual({
      title: "Explain the journey",
      summary: "Show the path.",
      instructions: "Write it up.",
      xp_reward: 60,
    });
  });

  it("refuses a question with no correct option", () => {
    expect(() =>
      world(`# Session 1 · One
Body.

## Quiz
### Which one?
- [ ] a
- [ ] b
`)
    ).toThrow(/no correct option/);
  });

  it("refuses a question with a single option", () => {
    expect(() =>
      world(`# Session 1 · One
Body.

## Quiz
### Which one?
- [x] only one
`)
    ).toThrow(/at least two options/);
  });

  it("refuses a file with no front matter", () => {
    expect(() => parseWorld("# Session 1 · One\nBody.")).toThrow(/front matter/);
  });
});

describe("the bundled curriculum", () => {
  const summary = curriculumSummary(CURRICULUM);
  const lessons = CURRICULUM.flatMap((w) => w.lessons);
  const questions = lessons.flatMap((l) => l.quiz?.questions ?? []);

  it("covers the whole course", () => {
    expect(summary.modules).toBe(10);
    expect(summary.lessons).toBe(48);
    expect(summary.projects).toBe(10);
  });

  it("numbers modules from 1 to 10 with no gaps", () => {
    expect(CURRICULUM.map((w) => w.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("gives every lesson a title, a body and a practice task", () => {
    for (const lesson of lessons) {
      expect(lesson.title.length, lesson.title).toBeGreaterThan(3);
      expect(lesson.body_md.length, lesson.title).toBeGreaterThan(300);
      expect(lesson.practice_md, lesson.title).toBeTruthy();
      expect(lesson.urdu_md, lesson.title).toBeTruthy();
    }
  });

  it("gives every lesson a quiz worth XP", () => {
    for (const lesson of lessons) {
      expect(lesson.quiz, lesson.title).toBeTruthy();
      expect(lesson.quiz!.questions.length, lesson.title).toBeGreaterThanOrEqual(3);
      expect(lesson.quiz!.xp_reward, lesson.title).toBeGreaterThan(0);
      expect(lesson.quiz!.xp_reward, lesson.title).toBeLessThanOrEqual(100);
    }
  });

  it("writes questions that can be passed and can be failed", () => {
    for (const q of questions) {
      const correct = q.options.filter((o) => o.correct);
      expect(correct.length, q.prompt).toBeGreaterThan(0);
      expect(correct.length, q.prompt).toBeLessThan(q.options.length);
      expect(q.options.length, q.prompt).toBeGreaterThanOrEqual(2);
      expect(q.options.length, q.prompt).toBeLessThanOrEqual(6);
    }
  });

  it("explains the answer to every question", () => {
    for (const q of questions) expect(q.explanation, q.prompt).toBeTruthy();
  });

  it("never lets the answer be the longest option", () => {
    // The oldest giveaway in multiple choice: the right answer written out in
    // detail and the wrong ones left as stubs. Questions whose options are code
    // are exempt, because there the length is the code's, not the writer's.
    const giveaways = questions.filter((q) => {
      if (q.options.filter((o) => o.correct).length !== 1) return false;
      if (q.options.every((o) => o.text.trim().startsWith("`"))) return false;
      const right = q.options.find((o) => o.correct)!;
      const longestWrong = Math.max(...q.options.filter((o) => !o.correct).map((o) => o.text.length));
      return right.text.length > longestWrong * 2.5;
    });
    expect(giveaways.map((q) => q.prompt)).toEqual([]);
  });

  it("uses no em dashes, which the course style avoids", () => {
    const offenders = lessons
      .filter((l) => [l.body_md, l.practice_md, l.urdu_md, l.summary].some((t) => t?.includes("—")))
      .map((l) => l.title);
    expect(offenders).toEqual([]);
  });

  it("puts every code fence in a fence that closes", () => {
    for (const lesson of lessons) {
      const fences = (lesson.body_md.match(/^~~~/gm) ?? []).length;
      expect(fences % 2, `${lesson.title} has an unclosed code fence`).toBe(0);
    }
  });
});
