import { describe, it, expect } from "vitest";
import { renderLeaderboardName } from "./leaderboard-name";

describe("renderLeaderboardName", () => {
  it("full mode returns the display name", () => {
    expect(renderLeaderboardName("full", "Ada Lovelace", "byte")).toBe("Ada Lovelace");
  });

  it("first_initial mode abbreviates the last name", () => {
    expect(renderLeaderboardName("first_initial", "Ada Lovelace", null)).toBe("Ada L.");
    expect(renderLeaderboardName("first_initial", "Cher", null)).toBe("Cher");
    expect(renderLeaderboardName("first_initial", "Mary Jane Watson", null)).toBe("Mary W.");
  });

  it("nickname mode prefers the nickname, falls back to display name", () => {
    expect(renderLeaderboardName("nickname", "Ada Lovelace", "byte")).toBe("byte");
    expect(renderLeaderboardName("nickname", "Ada Lovelace", null)).toBe("Ada Lovelace");
    expect(renderLeaderboardName("nickname", "Ada Lovelace", "   ")).toBe("Ada Lovelace");
  });

  it("never leaks anything email-like", () => {
    const out = renderLeaderboardName("full", "Ada Lovelace", null);
    expect(out).not.toContain("@");
  });
});
