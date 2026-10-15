// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), start: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));
vi.mock("@/lib/actions/guest", () => ({ startGuestAction: mocks.start }));

import { GuestStart } from "./guest-start";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const typeName = (value: string) => fireEvent.change(screen.getByLabelText("What should we call you?"), { target: { value } });
const submit = () => fireEvent.submit(screen.getByRole("button", { name: /continue as a guest|join the class/i }).closest("form")!);

describe("GuestStart", () => {
  it("asks what they came to do before starting", async () => {
    render(<GuestStart />);
    typeName("Sana");
    submit();
    expect(await screen.findByText("Choose one.")).toBeTruthy();
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("starts with the chosen intent and goes where the server says", async () => {
    mocks.start.mockResolvedValue({ ok: true, data: { next: "/classrooms/new" } });
    render(<GuestStart next="/somewhere" />);
    typeName("Sana");
    fireEvent.click(screen.getByRole("radio", { name: /I teach/ }));
    submit();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/classrooms/new"));
    expect(mocks.start).toHaveBeenCalledWith({ display_name: "Sana", intent: "teach" }, "/somewhere");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("skips the choice where the page already knows it", async () => {
    mocks.start.mockResolvedValue({ ok: true, data: { next: "/invite/tok" } });
    render(<GuestStart intent="learn" next="/invite/tok" submitLabel="Join the class" />);
    expect(screen.queryByRole("radio")).toBeNull();
    typeName("Ali");
    submit();
    await waitFor(() => expect(mocks.start).toHaveBeenCalledWith({ display_name: "Ali", intent: "learn" }, "/invite/tok"));
  });

  it("shows the server's refusal", async () => {
    mocks.start.mockResolvedValue({
      ok: false,
      code: "CONFLICT",
      message: "Guest access isn't switched on for this site yet. Create a free account instead, it takes a minute.",
    });
    render(<GuestStart intent="learn" />);
    typeName("Ali");
    submit();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/isn't switched on/);
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
