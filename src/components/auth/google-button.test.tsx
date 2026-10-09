// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  reauth: vi.fn(),
  assign: vi.fn(),
}));

vi.mock("@/lib/actions/auth", () => ({
  googleSignInAction: mocks.signIn,
  googleReauthAction: mocks.reauth,
}));

import { GoogleButton } from "./google-button";

beforeEach(() => {
  vi.spyOn(window.location, "assign").mockImplementation(mocks.assign);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("GoogleButton", () => {
  it("sends the browser to Google with the page to come back to", async () => {
    mocks.signIn.mockResolvedValue({ ok: true, data: { url: "https://accounts.google.com/o/oauth2/auth?x=1" } });
    render(<GoogleButton next="/p/class/join" />);

    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    await waitFor(() => expect(mocks.assign).toHaveBeenCalledWith("https://accounts.google.com/o/oauth2/auth?x=1"));
    expect(mocks.signIn).toHaveBeenCalledWith("/p/class/join");
    expect(mocks.reauth).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Opening Google…" })).toHaveProperty("disabled", true);
  });

  it("shows why when Google sign-in can't start", async () => {
    mocks.signIn.mockResolvedValue({
      ok: false,
      code: "NOT_FOUND",
      message: "Google sign-in isn't switched on for this site.",
    });
    render(<GoogleButton next="/me" />);

    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Google sign-in isn't switched on for this site."
    );
    expect(mocks.assign).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toHaveProperty("disabled", false);
  });

  it("reauthenticates back to the current page", async () => {
    mocks.reauth.mockResolvedValue({ ok: true, data: { url: "https://accounts.google.com/o/oauth2/auth?y=2" } });
    window.history.pushState({}, "", "/p/demo/settings?tab=members");
    render(<GoogleButton reauth />);

    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    await waitFor(() => expect(mocks.assign).toHaveBeenCalled());
    expect(mocks.reauth).toHaveBeenCalledWith("/p/demo/settings?tab=members");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });
});
