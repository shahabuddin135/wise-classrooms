import { describe, it, expect } from "vitest";
import { applyClassScope } from "./class-scope";

/** Records the filters applied, standing in for the Supabase query builder. */
function fakeQuery() {
  const calls: string[] = [];
  const q = {
    calls,
    is(column: string, value: null) {
      calls.push(`is(${column}, ${value})`);
      return q;
    },
    eq(column: string, value: string) {
      calls.push(`eq(${column}, ${value})`);
      return q;
    },
  };
  return q;
}

describe("applyClassScope — undefined, null and an id are three different questions", () => {
  it("undefined applies no filter, so pre-classes callers are unchanged", () => {
    const q = fakeQuery();
    applyClassScope(q, undefined);
    expect(q.calls).toEqual([]);
  });

  it("null filters to portal-wide content only", () => {
    const q = fakeQuery();
    applyClassScope(q, null);
    expect(q.calls).toEqual(["is(class_session_id, null)"]);
  });

  it("an id filters to that one class", () => {
    const q = fakeQuery();
    applyClassScope(q, "20000000-0000-0000-0000-00000000000a");
    expect(q.calls).toEqual(["eq(class_session_id, 20000000-0000-0000-0000-00000000000a)"]);
  });

  it("never treats an empty string as 'everything'", () => {
    // An empty id is a bug upstream; filtering on it returns nothing, which is
    // the safe failure — it must not fall through to the unscoped branch.
    const q = fakeQuery();
    applyClassScope(q, "");
    expect(q.calls).toEqual(["eq(class_session_id, )"]);
  });
});
