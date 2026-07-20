import { describe, it, expect } from "vitest";
import { generateClassCode, hashJoinCode } from "./join-code";

describe("class codes (D16)", () => {
  it("generates 6-char codes from the unambiguous alphabet", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateClassCode();
      expect(code).toMatch(/^[2-9A-HJ-KM-NP-TV-Z]{6}$/);
      expect(code).not.toMatch(/[ILOU01]/); // ambiguous glyphs excluded
    }
  });

  it("hashes deterministically and case-insensitively", () => {
    expect(hashJoinCode("ABC234")).toBe(hashJoinCode(" abc234 "));
    expect(hashJoinCode("ABC234")).not.toBe(hashJoinCode("ABC235"));
    expect(hashJoinCode("ABC234")).toHaveLength(64); // sha-256 hex
  });
});
