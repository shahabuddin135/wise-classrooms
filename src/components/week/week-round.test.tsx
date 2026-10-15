// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ save: vi.fn(), createLink: vi.fn(), revoke: vi.fn(), toast: vi.fn() }));

vi.mock("@/lib/actions/week", () => ({
  saveWeeklyNoteAction: mocks.save,
  createFamilyLinkAction: mocks.createLink,
  revokeFamilyLinkAction: mocks.revoke,
}));
vi.mock("@/components/ui/toast", () => ({ toast: mocks.toast }));

import { RoundStudent, type RoundCard } from "./week-round";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const card = (over: Partial<RoundCard> = {}): RoundCard => ({
  userId: "u1",
  name: "Ayesha Khan",
  isGuest: false,
  triage: { score: 6, level: "needs-you", concerns: [{ key: "absent", text: "Missed 2 of 3 classes" }], good: [{ key: "quizzes", text: "Passed 1 quiz" }] },
  numbers: "Classes 1 of 3 · Seen today",
  draft: "Assalam o Alaikum. Ayesha's week in AI Agents.\nCame to 1 of 3 classes.",
  saved: null,
  link: null,
  signals: { classes: { held: 3 } },
  ...over,
});

const renderCard = (c: RoundCard) =>
  render(
    <ul>
      <RoundStudent portalId="p1" weekStart="2026-10-05" card={c} />
    </ul>
  );

describe("RoundStudent", () => {
  it("shows why, in words, and the drafted note", () => {
    renderCard(card());
    expect(screen.getByText("Needs you")).toBeTruthy();
    expect(screen.getByText("Missed 2 of 3 classes")).toBeTruthy();
    expect(screen.getByText("Passed 1 quiz")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Edit the note to Ayesha Khan's family/ }).textContent).toContain("Came to 1 of 3 classes.");
  });

  it("opens WhatsApp with the note and records it as sent", async () => {
    mocks.save.mockResolvedValue({ ok: true, data: undefined });
    renderCard(card());
    const send = screen.getByRole("link", { name: /Send on WhatsApp to Ayesha Khan's family/ }) as HTMLAnchorElement;
    expect(decodeURIComponent(send.href.split("text=")[1]!)).toBe(card().draft);
    expect(send.href).not.toMatch(/wa\.me\/\d/);
    fireEvent.click(send);
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith("p1", expect.objectContaining({ user_id: "u1", week_start: "2026-10-05", status: "sent", channel: "whatsapp", body: card().draft }))
    );
    expect(await screen.findByText(/^Sent/)).toBeTruthy();
  });

  it("sends the teacher's edited words, not the draft", async () => {
    mocks.save.mockResolvedValue({ ok: true, data: undefined });
    renderCard(card());
    fireEvent.click(screen.getByRole("button", { name: /Edit the note/ }));
    fireEvent.change(screen.getByLabelText(/Note to Ayesha Khan's family/), { target: { value: "My own words." } });
    const send = screen.getByRole("link", { name: /Send on WhatsApp/ }) as HTMLAnchorElement;
    expect(decodeURIComponent(send.href.split("text=")[1]!)).toBe("My own words.");
  });

  it("records a skip", async () => {
    mocks.save.mockResolvedValue({ ok: true, data: undefined });
    renderCard(card());
    fireEvent.click(screen.getByRole("button", { name: "Skip this week" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith("p1", expect.objectContaining({ status: "skipped", channel: null })));
    expect(await screen.findByText("Skipped this week")).toBeTruthy();
  });

  it("shows a note already sent as sent, with Send again", () => {
    renderCard(card({ saved: { status: "sent", channel: "whatsapp", body: "Sent words.", updatedAt: new Date().toISOString() } }));
    expect(screen.getByRole("link", { name: /Send again on WhatsApp/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Skip this week" })).toBeNull();
  });

  it("makes a family link", async () => {
    mocks.createLink.mockResolvedValue({ ok: true, data: { url: "https://example.com/r/abc" } });
    renderCard(card());
    fireEvent.click(screen.getByRole("button", { name: "Make one" }));
    await waitFor(() => expect(mocks.createLink).toHaveBeenCalledWith("p1", "u1"));
    expect(await screen.findByRole("button", { name: "Copy link" })).toBeTruthy();
  });
});
