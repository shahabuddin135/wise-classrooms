import { describe, expect, it } from "vitest";
import { submitGate } from "./submission-rules";

const NOW = Date.parse("2026-09-16T12:00:00Z");
const base = {
  status: "published" as const,
  due_at: "2026-09-16T18:00:00Z",
  late_policy: "allow_marked" as const,
  resubmission_policy: "until_approved" as const,
};

describe("submitGate", () => {
  it("is open for a first submission to a published assignment", () => {
    expect(submitGate(base, null, NOW).open).toBe(true);
  });

  it("is closed for drafts and closed assignments", () => {
    expect(submitGate({ ...base, status: "draft" }, null, NOW).open).toBe(false);
    expect(submitGate({ ...base, status: "closed" }, null, NOW).open).toBe(false);
  });

  it("blocks late work only when the late policy says so", () => {
    const late = NOW + 24 * 3600_000;
    expect(submitGate({ ...base, late_policy: "block" }, null, late).open).toBe(false);
    expect(submitGate({ ...base, late_policy: "allow" }, null, late).open).toBe(true);
  });

  it("follows each resubmission policy", () => {
    const sent = { status: "submitted" as const };
    const approved = { status: "approved" as const };
    const afterDue = NOW + 24 * 3600_000;
    expect(submitGate({ ...base, resubmission_policy: "disallow" }, sent, NOW).open).toBe(false);
    expect(submitGate({ ...base, resubmission_policy: "until_due" }, sent, NOW).open).toBe(true);
    expect(submitGate({ ...base, resubmission_policy: "until_due" }, sent, afterDue).open).toBe(false);
    expect(submitGate(base, sent, NOW).open).toBe(true);
    expect(submitGate(base, approved, NOW).open).toBe(false);
    expect(submitGate({ ...base, resubmission_policy: "always" }, approved, afterDue).open).toBe(true);
  });
});
