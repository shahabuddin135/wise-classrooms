import { describe, expect, it } from "vitest";
import { shuffleQuizOptions, shuffleWithSeed } from "./shuffle";
import { CURRICULUM } from "./curriculum.data";

/**
 * The bug this file exists for: a student reported that the answer was always
 * A. It was. The course is written answer-first, so the last test here is the
 * real one — it takes the questions as written and checks that, once a class
 * of students has been seeded, the right answer is no longer sitting in the
 * first slot for all of them.
 */

const letters = ["a", "b", "c", "d"];

describe("shuffleWithSeed", () => {
  it("gives the same order for the same seed", () => {
    expect(shuffleWithSeed(letters, "ali:q1")).toEqual(shuffleWithSeed(letters, "ali:q1"));
  });

  it("keeps every item exactly once", () => {
    expect([...shuffleWithSeed(letters, "sara:q1")].sort()).toEqual(letters);
  });

  it("does not change the input", () => {
    const input = [...letters];
    shuffleWithSeed(input, "anyone");
    expect(input).toEqual(letters);
  });

  it("handles empty and single-item lists", () => {
    expect(shuffleWithSeed([], "x")).toEqual([]);
    expect(shuffleWithSeed(["only"], "x")).toEqual(["only"]);
  });

  it("gives different people different orders", () => {
    const seen = new Set(Array.from({ length: 50 }, (_, i) => shuffleWithSeed(letters, `student-${i}:q1`).join("")));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("shuffleQuizOptions", () => {
  const questions = [
    { id: "q1", prompt: "One?", options: [{ id: "a" }, { id: "b" }, { id: "c" }] },
    { id: "q2", prompt: "Two?", options: [{ id: "a" }, { id: "b" }, { id: "c" }] },
  ];

  it("keeps everything but the order of the options", () => {
    const [q1] = shuffleQuizOptions(questions, "ali");
    expect(q1!.prompt).toBe("One?");
    expect(q1!.options.map((o) => o.id).sort()).toEqual(["a", "b", "c"]);
  });

  it("is stable for one person, so a refresh mid-quiz moves nothing", () => {
    expect(shuffleQuizOptions(questions, "ali")).toEqual(shuffleQuizOptions(questions, "ali"));
  });

  it("does not give one person the same permutation in every question", () => {
    // Otherwise "the answer moved to slot 3" would hold for the whole quiz.
    const orders = new Set(
      Array.from({ length: 40 }, (_, i) => ({ id: `q${i}`, options: [{ id: "a" }, { id: "b" }, { id: "c" }] }))
        .map((q) => shuffleQuizOptions([q], "ali")[0]!.options.map((o) => o.id).join(""))
    );
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe("the bundled course, as students see it", () => {
  const written = CURRICULUM.flatMap((w) => w.lessons).flatMap((l) =>
    (l.quiz?.questions ?? []).map((q, i) => ({ id: `${l.title}#${i}`, ...q }))
  );

  it("is still written answer-first, which is why the shuffle is needed", () => {
    const first = written.filter((q) => q.options[0]?.correct).length;
    expect(first / written.length).toBeGreaterThan(0.9);
  });

  it("no longer puts the answer first for a whole class", () => {
    const students = Array.from({ length: 60 }, (_, i) => `student-${i}`);
    let shown = 0;
    let answerFirst = 0;
    for (const student of students) {
      for (const q of shuffleQuizOptions(written, student)) {
        shown++;
        if (q.options[0]?.correct) answerFirst++;
      }
    }
    // Options run 2 to 6 per question, so chance alone lands the answer first
    // well under half the time. Anything near 1 means the shuffle isn't running.
    expect(answerFirst / shown).toBeLessThan(0.45);
  });

  it("never drops or duplicates an option", () => {
    for (const q of shuffleQuizOptions(written, "student-7")) {
      const source = written.find((w) => w.id === q.id)!;
      expect([...q.options].sort((a, b) => a.id.localeCompare(b.id))).toEqual(
        [...source.options].sort((a, b) => a.id.localeCompare(b.id))
      );
    }
  });
});
