import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { familyToken, hashToken, isWellFormedToken } from "./family-link";

const ID_A = "60000000-0000-4000-8000-000000000001";
const ID_B = "60000000-0000-4000-8000-000000000002";

beforeAll(() => {
  process.env.FAMILY_LINKS_SECRET = "test-only-family-links-secret";
});
afterAll(() => {
  delete process.env.FAMILY_LINKS_SECRET;
});

describe("family link tokens", () => {
  it("are the same for the same link, so next week's note carries the same URL", () => {
    expect(familyToken(ID_A)).toBe(familyToken(ID_A));
    expect(familyToken(ID_A)).not.toBe(familyToken(ID_B));
  });

  it("are 32 URL-safe characters", () => {
    const t = familyToken(ID_A);
    expect(isWellFormedToken(t)).toBe(true);
    expect(isWellFormedToken(`${t}/../x`)).toBe(false);
    expect(isWellFormedToken("short")).toBe(false);
  });

  it("change with the server key, so a database alone can't make them", () => {
    const before = familyToken(ID_A);
    process.env.FAMILY_LINKS_SECRET = "a-different-key";
    expect(familyToken(ID_A)).not.toBe(before);
    process.env.FAMILY_LINKS_SECRET = "test-only-family-links-secret";
  });

  it("are stored as a SHA-256 hex hash", () => {
    expect(hashToken("abc")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(familyToken(ID_A))).not.toContain(familyToken(ID_A));
  });
});
