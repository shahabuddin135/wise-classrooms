import { describe, expect, it } from "vitest";
import { assistantTools, type ToolContext } from "./tools";

/**
 * The failure this guards against: a student typed "hi", the model called
 * list_classes, got 24 rows back, and then opened them one by one until it ran
 * out of steps and said "I looked through a lot but couldn't finish."
 *
 * The prompt now tells it not to. This is the part that does not depend on it
 * listening: the model opens a whole list in one step, in parallel, so nothing
 * between steps can intervene and the refusal has to live in the tool.
 */

const ctx: ToolContext = { portalId: "p", slug: "voyagers", role: "student", timeZone: "UTC" };

/** A shape we can call without a database. Invalid input fails in the parser. */
type Callable = { execute?: (input: unknown, options: { toolCallId: string }) => Promise<unknown> };

const call = (set: ReturnType<typeof assistantTools>, name: string, n: number) =>
  (set[name] as Callable).execute!({ class_id: "not-a-uuid", assignment_id: "not-a-uuid" }, { toolCallId: `c${n}` });

/** Did this call come back as "stop looking" rather than as a lookup? */
async function skipped(promise: Promise<unknown>): Promise<boolean> {
  try {
    const out = await promise;
    return typeof out === "string" && JSON.parse(out).skipped === true;
  } catch {
    // A rejection means it ran and the lookup failed, which is not a skip.
    return false;
  }
}

describe("single-item lookups are budgeted", () => {
  it("stops opening items after the budget, and says why", async () => {
    const set = assistantTools(ctx);
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await skipped(call(set, "get_class", i)));
    expect(results).toEqual([false, false, false, true, true, true]);
  });

  it("shares one budget across get_class and get_assignment", async () => {
    const set = assistantTools(ctx);
    await skipped(call(set, "get_class", 1));
    await skipped(call(set, "get_assignment", 2));
    await skipped(call(set, "get_class", 3));
    // The fourth single-item lookup of the question, whichever tool it is.
    expect(await skipped(call(set, "get_assignment", 4))).toBe(true);
  });

  it("gives each question its own budget", async () => {
    const first = assistantTools(ctx);
    for (let i = 0; i < 5; i++) await skipped(call(first, "get_class", i));
    const second = assistantTools(ctx);
    expect(await skipped(call(second, "get_class", 0))).toBe(false);
  });

  it("does not budget the list tools, which are the ones it should be using", async () => {
    const set = assistantTools(ctx);
    for (let i = 0; i < 8; i++) {
      expect(await skipped(call(set, "list_classes", i))).toBe(false);
    }
  });

  it("tells the browser a skipped lookup found nothing", async () => {
    const seen: { count: number | null; name: string | null }[] = [];
    const set = assistantTools(ctx, (_id, outcome) => seen.push(outcome));
    for (let i = 0; i < 5; i++) await skipped(call(set, "get_class", i));
    expect(seen.at(-1)).toEqual({ count: null, name: null });
  });
});
