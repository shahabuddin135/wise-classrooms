import { describe, it, expect } from "vitest";
import { setContentClassSchema } from "./class-content";

const ID = "30000000-0000-0000-0000-000000000001";
const CLASS = "20000000-0000-0000-0000-00000000000a";

describe("setContentClassSchema", () => {
  it("accepts attaching each content kind to a class", () => {
    for (const kind of ["assignment", "resource", "media"] as const) {
      expect(setContentClassSchema.safeParse({ kind, id: ID, class_session_id: CLASS }).success).toBe(true);
    }
  });

  it("accepts null as an explicit detach back to portal-wide", () => {
    expect(setContentClassSchema.safeParse({ kind: "assignment", id: ID, class_session_id: null }).success).toBe(true);
  });

  it("requires class_session_id to be present — omitting it is not a detach", () => {
    expect(setContentClassSchema.safeParse({ kind: "assignment", id: ID }).success).toBe(false);
  });

  it("rejects announcements, which stay portal-wide", () => {
    expect(
      setContentClassSchema.safeParse({ kind: "announcement", id: ID, class_session_id: CLASS }).success
    ).toBe(false);
  });

  it("rejects malformed ids before they reach the database", () => {
    expect(setContentClassSchema.safeParse({ kind: "assignment", id: "1; drop table", class_session_id: CLASS }).success).toBe(false);
    expect(setContentClassSchema.safeParse({ kind: "assignment", id: ID, class_session_id: "not-a-uuid" }).success).toBe(false);
  });
});
