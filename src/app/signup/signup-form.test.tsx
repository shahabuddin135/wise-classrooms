// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  signup: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));

vi.mock("@/lib/actions/auth", () => ({
  signupAction: mocks.signup,
}));

import { SignupForm } from "./signup-form";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function submitSignup() {
  fireEvent.change(screen.getByLabelText("Your name"), {
    target: { value: "Student One" },
  });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "student@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "correct-horse-battery-staple" },
  });
  fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
}

describe("SignupForm confirmation behavior", () => {
  it("shows the email-verification screen only when Supabase requires it", async () => {
    mocks.signup.mockResolvedValue({
      ok: true,
      data: { requiresEmailConfirmation: true },
    });
    render(<SignupForm next="/p/class/join" />);

    submitSignup();

    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        "/verify?email=student%40example.com&next=%2Fp%2Fclass%2Fjoin"
      )
    );
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("enters the app immediately when confirmation is disabled", async () => {
    mocks.signup.mockResolvedValue({
      ok: true,
      data: { requiresEmailConfirmation: false },
    });
    render(<SignupForm next="/p/class/join" />);

    submitSignup();

    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/p/class/join")
    );
    expect(mocks.refresh).toHaveBeenCalled();
  });
});
