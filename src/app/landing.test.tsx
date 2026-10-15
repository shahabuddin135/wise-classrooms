// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ user: null as null | { id: string } }));

vi.mock("next/font/google", () => ({
  Poppins: () => ({ variable: "font-poppins" }),
  Playfair_Display: () => ({ variable: "font-playfair" }),
}));
vi.mock("@/lib/auth/permissions", () => ({ getUser: async () => mocks.user }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import LandingPage from "./page";

afterEach(() => {
  cleanup();
  mocks.user = null;
});

async function renderLanding() {
  render(await LandingPage());
}

describe("the landing page", () => {
  it("has one primary action, repeated, that starts without signing up", async () => {
    await renderLanding();
    const starts = screen.getAllByRole("link", { name: /Try it free, no sign-up/ });
    expect(starts.length).toBeGreaterThanOrEqual(3);
    expect(starts.every((a) => a.getAttribute("href") === "/start")).toBe(true);
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/login");
  });

  it("sends a signed-in visitor to their classrooms instead", async () => {
    mocks.user = { id: "u1" };
    await renderLanding();
    expect(screen.queryByRole("link", { name: /Try it free/ })).toBeNull();
    expect(screen.getAllByRole("link", { name: /Go to your classrooms/ })[0]!.getAttribute("href")).toBe("/me");
  });

  it("shows a real drafted note", async () => {
    await renderLanding();
    const phone = screen.getByRole("figure", { name: /A weekly note/ });
    expect(phone.textContent).toContain("Came to 2 of 3 classes, handed in 1 of 2 tasks and passed 1 quiz.");
    expect(phone.textContent).toContain('This week: please make sure Ayesha hands in "Build your first tool call".');
  });

  it("links every research number and every claim about Google Classroom to its source", async () => {
    await renderLanding();
    for (const cite of ["Bergman and Chan, 2021", "Kraft and Rogers, 2015", "Rogers and Feller, 2018"]) {
      expect(screen.getByRole("link", { name: cite }).getAttribute("href")).toMatch(/^https:\/\//);
    }
    expect(screen.getAllByRole("link", { name: "(source)" }).length).toBe(3);
  });

  it("is written without em dashes", async () => {
    await renderLanding();
    expect(document.body.textContent).not.toContain("—");
  });
});
