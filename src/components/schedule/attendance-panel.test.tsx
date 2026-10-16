// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ checkIn: vi.fn(), mark: vi.fn() }));
vi.mock("@/lib/actions/attendance", () => ({
  checkInAction: mocks.checkIn,
  markAttendanceAction: mocks.mark,
}));

import { CheckInCard, RegisterPanel } from "./attendance-panel";
import type { ClassRegister } from "@/lib/data/attendance";
import { checkInWindow } from "@/lib/attendance-window";

const START = Date.parse("2026-10-09T15:00:00.000Z");
const CLASS = { starts_at: new Date(START).toISOString(), duration_minutes: 60, status: "scheduled" } as never;
const P = "11111111-1111-4111-8111-111111111111";
const C = "22222222-2222-4222-8222-222222222222";

const register: ClassRegister = {
  rows: [
    { userId: "u1", name: "Ayesha Khan", avatarUrl: null, mark: { userId: "u1", status: "present", source: "self", note: null, markedAt: new Date(START).toISOString() } },
    { userId: "u2", name: "Bilal Ahmed", avatarUrl: null, mark: null },
    { userId: "u3", name: "Sana Tariq", avatarUrl: null, mark: null },
  ],
  counts: { present: 1, late: 0, absent: 0, excused: 0, unmarked: 2 },
  taken: true,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("a student checking in", () => {
  it("taps in while the class is on, and is told it worked", async () => {
    mocks.checkIn.mockResolvedValue({ ok: true, data: { status: "present" } });
    render(<CheckInCard portalId={P} classId={C} window={checkInWindow(CLASS, START + 60_000)} mark={null} />);

    fireEvent.click(screen.getByRole("button", { name: "I'm here" }));
    await waitFor(() => expect(screen.getByText("You're marked here")).toBeTruthy());
    expect(mocks.checkIn).toHaveBeenCalledWith(P, C);
  });

  it("is warned that tapping in now counts as late", () => {
    render(<CheckInCard portalId={P} classId={C} window={checkInWindow(CLASS, START + 20 * 60_000)} mark={null} />);
    expect(screen.getByText(/counts as late/)).toBeTruthy();
  });

  it("shows when the button opens instead of a dead button", () => {
    render(<CheckInCard portalId={P} classId={C} window={checkInWindow(CLASS, START - 60 * 60_000)} mark={null} />);
    expect(screen.queryByRole("button", { name: "I'm here" })).toBeNull();
    expect(screen.getByText(/15 minutes before the class/)).toBeTruthy();
  });

  it("says plainly when the teacher marked them away", () => {
    render(
      <CheckInCard
        portalId={P}
        classId={C}
        window={checkInWindow(CLASS, START + 60_000)}
        mark={{ status: "absent", source: "teacher", markedAt: new Date(START).toISOString() }}
      />
    );
    expect(screen.getByText("You're marked away")).toBeTruthy();
    expect(screen.getByText(/Your teacher took the register/)).toBeTruthy();
  });

  it("keeps the failure visible rather than pretending it worked", async () => {
    mocks.checkIn.mockResolvedValue({ ok: false, code: "CONFLICT", message: "This class is over. Ask your teacher to mark you." });
    render(<CheckInCard portalId={P} classId={C} window={checkInWindow(CLASS, START + 60_000)} mark={null} />);
    fireEvent.click(screen.getByRole("button", { name: "I'm here" }));
    await waitFor(() => expect(screen.getByText(/This class is over/)).toBeTruthy());
    // The message can show a moment before the button stops saying "Checking
    // you in…"; wait for it to come back rather than racing it.
    expect(await screen.findByRole("button", { name: "I'm here" })).toBeTruthy();
  });
});

describe("a teacher taking the register", () => {
  const mark = (name: string, status: string) =>
    fireEvent.click(screen.getByRole("group", { name: `Attendance for ${name}` }).querySelector(`[aria-pressed]:nth-child(${["Here", "Late", "Away", "Excused"].indexOf(status) + 1})`)!);

  it("starts from who tapped in, and saves only what the teacher changed", async () => {
    mocks.mark.mockResolvedValue({ ok: true, data: { marked: 2 } });
    render(<RegisterPanel portalId={P} classId={C} register={register} startsAt={new Date(START).toISOString()} />);

    expect(screen.getByText("1 here")).toBeTruthy();
    expect(screen.getByText("2 not marked")).toBeTruthy();
    expect(screen.getByText(/Tapped in at/)).toBeTruthy();

    mark("Bilal Ahmed", "Away");
    mark("Sana Tariq", "Late");
    fireEvent.click(screen.getByRole("button", { name: "Save 2" }));

    await waitFor(() => expect(mocks.mark).toHaveBeenCalled());
    const [, , marks] = mocks.mark.mock.calls[0]!;
    expect(marks).toEqual([
      { user_id: "u2", status: "absent" },
      { user_id: "u3", status: "late" },
    ]);
    // The student who tapped in is left alone.
    expect(marks.some((m: { user_id: string }) => m.user_id === "u1")).toBe(false);
  });

  it("fills in everyone still unmarked without touching the rest", () => {
    render(<RegisterPanel portalId={P} classId={C} register={register} startsAt={new Date(START).toISOString()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mark the rest here" }));
    expect(screen.getByText("3 here")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save 2" })).toBeTruthy();
  });

  it("has nothing to save until something changes", () => {
    render(<RegisterPanel portalId={P} classId={C} register={register} startsAt={new Date(START).toISOString()} />);
    expect((screen.getByRole("button", { name: "Saved" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the server's refusal", async () => {
    mocks.mark.mockResolvedValue({ ok: false, code: "FORBIDDEN", message: "Only a teacher of this classroom can take the register." });
    render(<RegisterPanel portalId={P} classId={C} register={register} startsAt={new Date(START).toISOString()} />);
    mark("Bilal Ahmed", "Here");
    fireEvent.click(screen.getByRole("button", { name: "Save 1" }));
    await waitFor(() => expect(screen.getByText(/Only a teacher/)).toBeTruthy());
  });
});
