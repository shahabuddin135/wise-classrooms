/**
 * The order a student sees a question's options in.
 *
 * Every question in the course is written with its right answer first, because
 * that is how you write one in Markdown and read it back a month later. On
 * screen that made the answer "A" almost every time, and students noticed. The
 * fix belongs here rather than in the content: an author should stay free to
 * write the answer first, and a course imported next year gets the same
 * protection without anyone remembering to scatter the ticks.
 *
 * The order comes from a seed rather than Math.random, so it is the same every
 * time one person opens one question. A refresh in the middle of a quiz does
 * not move the options under their cursor, and a retake looks like the quiz
 * they took. Two students are seeded differently, so "it's the second one"
 * does not travel across a classroom.
 *
 * Nothing here needs to know which option is correct, and it is never told:
 * the answer key stays in the database, and marking is by option id, which the
 * order does not change.
 */

/** FNV-1a, 32 bits. Small, fast, and spreads short seeds well. */
function seedOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: one 32-bit seed in, a repeatable stream of [0, 1) out. */
function generator(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A copy of `items` in an order fixed by `seed`. Fisher-Yates. */
export function shuffleWithSeed<T>(items: readonly T[], seed: string): T[] {
  const out = items.slice();
  const next = generator(seedOf(seed));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Anything with a stable id and a list of options: a quiz question. */
export type QuestionWithOptions = { id: string; options: unknown[] };

/**
 * Each question's options in an order that is this viewer's and stays theirs.
 *
 * `viewerKey` is the signed-in user's id. Seeding on the question id as well
 * means one student does not get the same permutation in every question of a
 * quiz, which would be a pattern of its own.
 */
export function shuffleQuizOptions<Q extends QuestionWithOptions>(questions: Q[], viewerKey: string): Q[] {
  return questions.map((q) => ({ ...q, options: shuffleWithSeed(q.options, `${viewerKey}:${q.id}`) }));
}
