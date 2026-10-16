import { describe, it, expect } from "vitest";
import { activeSection, portalHref, visibleNav } from "./portal-nav";

describe("portal navigation", () => {
  it("builds section links", () => {
    expect(portalHref("voyagers")).toBe("/p/voyagers");
    expect(portalHref("voyagers", "classes")).toBe("/p/voyagers/classes");
  });

  it("highlights the section a page belongs to, including nested pages", () => {
    expect(activeSection("/p/voyagers", "voyagers")).toBe("overview");
    expect(activeSection("/p/voyagers/classes", "voyagers")).toBe("classes");
    expect(activeSection("/p/voyagers/classes/abc", "voyagers")).toBe("classes");
    expect(activeSection("/p/voyagers/a/123/review", "voyagers")).toBe("assignments");
    expect(activeSection("/p/voyagers/members", "voyagers")).toBe("members");
  });

  it("highlights nothing on a page the rail does not link to", () => {
    expect(activeSection("/p/voyagers/something-new", "voyagers")).toBeNull();
  });

  it("lists the course agent only when it can answer", () => {
    const keys = (assistant: boolean) =>
      visibleNav({ isAdmin: false, isOwner: false, leaderboardVisible: true, assistant }).flatMap((g) => g.items.map((i) => i.key));
    expect(keys(true)).toContain("agent");
    expect(keys(false)).not.toContain("agent");
    expect(activeSection("/p/voyagers/agent", "voyagers")).toBe("agent");
  });

  it("hides management from students", () => {
    const keys = visibleNav({ isAdmin: false, isOwner: false, leaderboardVisible: true }).flatMap((g) => g.items.map((i) => i.key));
    expect(keys).not.toContain("members");
    expect(keys).not.toContain("settings");
    expect(keys).toContain("assignments");
  });

  it("shows management to teachers", () => {
    const keys = visibleNav({ isAdmin: true, isOwner: false, leaderboardVisible: false }).flatMap((g) => g.items.map((i) => i.key));
    expect(keys).toContain("members");
    expect(keys).toContain("settings");
    // Teachers still reach the leaderboard even when it's hidden from students.
    expect(keys).toContain("leaderboard");
  });

  it("hides a leaderboard the owner switched off, and drops empty groups", () => {
    const groups = visibleNav({ isAdmin: false, isOwner: false, leaderboardVisible: false });
    expect(groups.flatMap((g) => g.items.map((i) => i.key))).not.toContain("leaderboard");
    expect(groups.map((g) => g.label)).not.toContain("Manage");
  });
});
