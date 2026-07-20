import { describe, it, expect } from "vitest";
import { levelForXp } from "./levels";

describe("levelForXp", () => {
  it("matches the documented curve thresholds", () => {
    expect(levelForXp(0).level).toBe(1);
    expect(levelForXp(99).level).toBe(1);
    expect(levelForXp(100).level).toBe(2);
    expect(levelForXp(249).level).toBe(2);
    expect(levelForXp(250).level).toBe(3);
    expect(levelForXp(450).level).toBe(4);
    expect(levelForXp(700).level).toBe(5);
  });

  it("reports xp into level and xp for next", () => {
    const info = levelForXp(150); // level 2 (100..249)
    expect(info.level).toBe(2);
    expect(info.xpIntoLevel).toBe(50);
    expect(info.xpForNext).toBe(100); // 250 - 150
  });

  it("clamps negative XP to level 1", () => {
    expect(levelForXp(-50).level).toBe(1);
    expect(levelForXp(-50).xpIntoLevel).toBe(0);
  });
});
