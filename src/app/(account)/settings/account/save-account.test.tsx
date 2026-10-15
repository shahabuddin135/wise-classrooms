// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ save: vi.fn(), setPassword: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace, push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/actions/guest", () => ({ saveAccountAction: mocks.save, setPasswordAction: mocks.setPassword }));

import { SaveAccountForm, SetPasswordForm } from "./save-account";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const sendEmail = (value: string) => {
  fireEvent.change(screen.getByLabelText("Your email"), { target: { value } });
  fireEvent.submit(screen.getByRole("button", { name: "Save my account" }).closest("form")!);
};

describe("SaveAccountForm", () => {
  it("says the account is still a guest until the link is opened", async () => {
    mocks.save.mockResolvedValue({ ok: true, data: { email: "sana@example.com" } });
    render(<SaveAccountForm />);
    sendEmail("sana@example.com");
    const status = await screen.findByRole("status");
    expect(status.textContent).toMatch(/sana@example\.com/);
    expect(status.textContent).toMatch(/still a guest account/);
    expect(mocks.save).toHaveBeenCalledWith({ email: "sana@example.com" });
  });

  it("can send the link again to the same address", async () => {
    mocks.save.mockResolvedValue({ ok: true, data: { email: "sana@example.com" } });
    render(<SaveAccountForm />);
    sendEmail("sana@example.com");
    fireEvent.click(await screen.findByRole("button", { name: "Send it again" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
    expect(mocks.save).toHaveBeenLastCalledWith({ email: "sana@example.com" });
  });

  it("shows an email that already has an account on the field", async () => {
    mocks.save.mockResolvedValue({
      ok: false,
      code: "CONFLICT",
      message: "That email already has an account. Sign in to it instead. This guest account stays on this device.",
      fieldErrors: { email: ["That email already has an account."] },
    });
    render(<SaveAccountForm />);
    sendEmail("taken@example.com");
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.map((a) => a.textContent).join(" ")).toMatch(/already has an account/);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("SetPasswordForm", () => {
  it("confirms once the password is set", async () => {
    mocks.setPassword.mockResolvedValue({ ok: true, data: undefined });
    render(<SetPasswordForm />);
    fireEvent.change(screen.getByLabelText("Choose a password"), { target: { value: "a-good-long-password" } });
    fireEvent.submit(screen.getByRole("button", { name: "Set password" }).closest("form")!);
    expect((await screen.findByRole("status")).textContent).toMatch(/sign in on any device/);
    expect(mocks.replace).toHaveBeenCalledWith("/settings/account");
  });
});
