// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  options: vi.fn(),
  reauth: vi.fn(),
}));

vi.mock("@/lib/actions/auth", () => ({
  reauthOptionsAction: mocks.options,
  reauthAction: mocks.reauth,
  googleSignInAction: vi.fn(),
  googleReauthAction: vi.fn(),
}));

import { ReauthDialog } from "./reauth-dialog";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function openDialog() {
  const onClose = vi.fn();
  const onConfirmed = vi.fn();
  render(<ReauthDialog open onClose={onClose} onConfirmed={onConfirmed} />);
  return { onClose, onConfirmed };
}

describe("ReauthDialog", () => {
  it("asks a password account for its password", async () => {
    mocks.options.mockResolvedValue({ ok: true, data: { fresh: false, password: true, google: false } });
    const { onConfirmed } = openDialog();

    expect(await screen.findByLabelText("Password")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Continue with Google" })).toBeNull();
    expect(onConfirmed).not.toHaveBeenCalled();
  });

  it("offers Google, and no password box, to a Google-only account", async () => {
    mocks.options.mockResolvedValue({ ok: true, data: { fresh: false, password: false, google: true } });
    openDialog();

    expect(await screen.findByRole("button", { name: "Continue with Google" })).toBeTruthy();
    expect(screen.queryByLabelText("Password")).toBeNull();
  });

  it("offers both to an account linked to Google that also has a password", async () => {
    mocks.options.mockResolvedValue({ ok: true, data: { fresh: false, password: true, google: true } });
    openDialog();

    expect(await screen.findByRole("button", { name: "Continue with Google" })).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
  });

  it("lets the action straight through when the user already confirmed", async () => {
    mocks.options.mockResolvedValue({ ok: true, data: { fresh: true, password: true, google: true } });
    const { onClose, onConfirmed } = openDialog();

    await waitFor(() => expect(onConfirmed).toHaveBeenCalledOnce());
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByLabelText("Password")).toBeNull();
  });

  it("falls back to the password form when the lookup fails", async () => {
    mocks.options.mockRejectedValue(new Error("offline"));
    openDialog();

    expect(await screen.findByLabelText("Password")).toBeTruthy();
  });
});
