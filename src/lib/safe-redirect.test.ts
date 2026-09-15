import { describe, it, expect } from "vitest";
import { safeInternalPath } from "./safe-redirect";

// Built from char codes so no editor, shell or transpiler can "helpfully" drop it.
const BS = String.fromCharCode(92);

describe("safeInternalPath — only same-origin paths survive", () => {
  it("keeps ordinary in-app paths, including query and hash", () => {
    expect(safeInternalPath("/me")).toBe("/me");
    expect(safeInternalPath("/p/voyagers/a/123?tab=review#feedback")).toBe("/p/voyagers/a/123?tab=review#feedback");
  });

  it("blocks the backslash bypass that the old filter let through", () => {
    // The old check was startsWith("/") && !startsWith("//"); all of these passed it
    // and resolved to https://evil.com/.
    expect(safeInternalPath("/" + BS + "evil.com")).toBe("/");
    expect(safeInternalPath("/" + BS + BS + "evil.com")).toBe("/");
    expect(safeInternalPath("/" + BS + "/evil.com")).toBe("/");
  });

  it("blocks protocol-relative and absolute URLs", () => {
    expect(safeInternalPath("//evil.com")).toBe("/");
    expect(safeInternalPath("https://evil.com")).toBe("/");
    expect(safeInternalPath("javascript:alert(1)")).toBe("/");
  });

  it("blocks control characters that parsers strip before resolving", () => {
    expect(safeInternalPath("/" + String.fromCharCode(9) + "/evil.com")).toBe("/");
    expect(safeInternalPath("/" + String.fromCharCode(10) + "/evil.com")).toBe("/");
  });

  it("uses the fallback for empty, missing or oversized input", () => {
    expect(safeInternalPath(null, "/me")).toBe("/me");
    expect(safeInternalPath(undefined, "/me")).toBe("/me");
    expect(safeInternalPath("", "/me")).toBe("/me");
    expect(safeInternalPath("/" + "a".repeat(3000), "/me")).toBe("/me");
    expect(safeInternalPath("relative/path", "/me")).toBe("/me");
  });

  it("normalises dot segments instead of passing them through", () => {
    expect(safeInternalPath("/p/../me")).toBe("/me");
  });
});
