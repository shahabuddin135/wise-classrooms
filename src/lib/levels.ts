/**
 * Predictable level curve (CONSTRAINTS.limits): L1:0, L2:100, L3:250, L4:450, L5:700, …
 * threshold(L) = 50 * (L*(L+1)/2 - 1); each level costs 50 more XP than the last.
 */
export type LevelInfo = {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  currentThreshold: number;
  nextThreshold: number;
};

function threshold(level: number): number {
  return 50 * ((level * (level + 1)) / 2 - 1);
}

export function levelForXp(xp: number): LevelInfo {
  const x = Math.max(0, Math.floor(xp));
  let level = 1;
  while (threshold(level + 1) <= x) level++;
  const currentThreshold = threshold(level);
  const nextThreshold = threshold(level + 1);
  return {
    level,
    xpIntoLevel: x - currentThreshold,
    xpForNext: nextThreshold - x,
    currentThreshold,
    nextThreshold,
  };
}
