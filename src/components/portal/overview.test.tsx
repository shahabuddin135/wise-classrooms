// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { ClassWelcome } from "./class-welcome";
import { PickUpRow } from "./pick-up-row";
import { OnlineNow } from "./online-now";
import type { PickUpItem } from "@/lib/data/pick-up";
import type { PortalPresence } from "@/lib/data/presence";

const P = "11111111-1111-4111-8111-111111111111";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the welcome that replaced the cover banner", () => {
  it("greets once, then folds away on its own", async () => {
    vi.useFakeTimers();
    render(<ClassWelcome portalId={P} coverUrl={null} greeting="Welcome back, Bilal" subtitle="Python for beginners" />);

    expect(screen.getByText("Welcome back, Bilal")).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(2600 + 700 + 50);
    });
    expect(screen.queryByText("Welcome back, Bilal")).toBeNull();
  });

  it("does not greet again later in the same visit", async () => {
    vi.useFakeTimers();
    const first = render(<ClassWelcome portalId={P} coverUrl={null} greeting="Welcome back, Bilal" />);
    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    first.unmount();

    render(<ClassWelcome portalId={P} coverUrl={null} greeting="Welcome back, Bilal" />);
    expect(screen.queryByText("Welcome back, Bilal")).toBeNull();
  });

  it("greets a different classroom on its own account", () => {
    sessionStorage.setItem(`wp-welcome-${P}`, "1");
    render(<ClassWelcome portalId="22222222-2222-4222-8222-222222222222" coverUrl={null} greeting="Welcome back, Bilal" />);
    expect(screen.getByText("Welcome back, Bilal")).toBeTruthy();
  });
});

describe("the strip that took its place", () => {
  const items: PickUpItem[] = [
    { id: "fix-1", kind: "fix", eyebrow: "Changes asked for", title: "Reflection", subtitle: null, href: "/p/x/a/1", cta: "Read the feedback", urgent: true },
    { id: "next-1", kind: "class", eyebrow: "Next class", title: "Lists and dictionaries", subtitle: "indexes", href: "/p/x/classes/1", cta: "See what's on" },
  ];

  it("shows what the server worked out, in order", () => {
    render(<PickUpRow items={items} portalId={P} />);
    const cards = screen.getByRole("region", { name: "Pick up where you left off" }).querySelectorAll("li");
    expect([...cards].map((c) => c.querySelector("a")?.textContent)).toEqual(["Reflection", "Lists and dictionaries"]);
  });

  it("puts the page you were last on in front of them", async () => {
    localStorage.setItem(
      `wp-recent-${P}`,
      JSON.stringify([{ href: "/p/x/course/9", title: "Counting with loops", subtitle: "World 1", at: Date.now() }])
    );
    render(<PickUpRow items={items} portalId={P} />);
    await waitFor(() => expect(screen.getByText("Where you left off")).toBeTruthy());
    const first = screen.getByRole("region", { name: "Pick up where you left off" }).querySelector("li");
    expect(first?.textContent).toContain("Counting with loops");
  });

  it("doesn't repeat a card the server already offered", async () => {
    localStorage.setItem(`wp-recent-${P}`, JSON.stringify([{ href: "/p/x/a/1", title: "Reflection", at: Date.now() }]));
    render(<PickUpRow items={items} portalId={P} />);
    await waitFor(() => expect(screen.getAllByText("Reflection")).toHaveLength(1));
    expect(screen.queryByText("Where you left off")).toBeNull();
  });

  it("renders nothing at all when there is nothing to do", () => {
    const { container } = render(<PickUpRow items={[]} portalId={P} />);
    expect(container.textContent).toBe("");
  });
});

describe("who is in class now", () => {
  const presence: PortalPresence = {
    online: [
      { userId: "t1", name: "Ms Ayesha", avatarUrl: null, isTeacher: true, isYou: false },
      { userId: "s1", name: "Bilal K.", avatarUrl: null, isTeacher: false, isYou: false },
      { userId: "me", name: "You", avatarUrl: null, isTeacher: false, isYou: true },
    ],
    total: 12,
  };

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => presence }));
  });

  it("counts the others, not yourself, and says the teacher is here", () => {
    render(<OnlineNow slug="voyagers" initial={presence} />);
    expect(screen.getByText("2 online", { exact: false })).toBeTruthy();
    expect(screen.getByText(/Ms Ayesha is here/)).toBeTruthy();
    expect(screen.getByText(/of 12/)).toBeTruthy();
  });

  it("says so plainly when nobody else is around", () => {
    render(<OnlineNow slug="voyagers" initial={{ online: [presence.online[2]!], total: 12 }} />);
    expect(screen.getByText(/Nobody else is here right now/)).toBeTruthy();
  });

  it("keeps itself up to date without a page reload", async () => {
    vi.useFakeTimers();
    render(<OnlineNow slug="voyagers" initial={{ online: [], total: 12 }} />);
    expect(screen.getByText(/Nobody else is here/)).toBeTruthy();

    // Fake timers and waitFor don't mix: advance the clock, then let the
    // fetch's promises settle by hand.
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByText("2 online", { exact: false })).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith("/api/presence?slug=voyagers", { cache: "no-store" });
  });

  it("keeps the last good answer when the request fails", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<OnlineNow slug="voyagers" initial={presence} />);
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByText("2 online", { exact: false })).toBeTruthy();
  });
});
