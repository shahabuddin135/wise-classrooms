// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProposalCard, type ProposalCardData } from "./proposal-card";

const base: ProposalCardData = {
  proposal_id: "p1",
  tool: "propose_assignment",
  kind: "assignment",
  op: "create",
  title: "Create assignment “Loops”",
  summary: ["Title: “Loops”", "Due: Sat 12 Sept 20:00"],
  warnings: ["24 students get a notification."],
  notifies: "in_app",
  expires_at: Date.now() + 10 * 60_000,
  token: "signed.token",
};

const fetchMock = vi.fn();
const answer = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce({ ok: status < 300, status, json: async () => body });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("ProposalCard", () => {
  it("waits for a decision: what it will do, its warnings, and the time left", async () => {
    render(<ProposalCard card={base} />);
    expect(screen.getByRole("region", { name: "Proposed change: Create assignment “Loops”" })).toBeTruthy();
    expect(screen.getByText("Due: Sat 12 Sept 20:00")).toBeTruthy();
    expect(screen.getByRole("note").textContent).toContain("24 students get a notification.");
    expect(await screen.findByText(/10 min/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  it("approving sends the token once, however many clicks, and shows the result with its links", async () => {
    answer(200, { outcome: "done", message: "Created “Loops”.", links: [{ label: "Open it", href: "/p/voyagers/a/1" }] });
    render(<ProposalCard card={base} />);
    const approve = screen.getByRole("button", { name: "Approve" });
    fireEvent.click(approve);
    fireEvent.click(approve);

    expect(await screen.findByText("Created “Loops”.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ token: "signed.token", decision: "approve" });
    expect(screen.getByRole("link", { name: /Open it/ }).getAttribute("href")).toBe("/p/voyagers/a/1");
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("lists each item of a bulk change, with why the failed ones didn't happen", async () => {
    answer(200, {
      outcome: "done",
      message: "Moved 2 of 3 due dates. The others were left as they were.",
      links: [],
      results: [
        { title: "Loops", ok: true, message: "Moved." },
        { title: "Lists", ok: true, message: "Moved." },
        { title: "JSON", ok: false, message: "It's closed, so its due date can't change." },
      ],
    });
    render(<ProposalCard card={{ ...base, tool: "propose_due_dates", op: "shift", title: "Move 3 due dates" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    const list = await screen.findByRole("list", { name: "Each item" });
    expect(list.querySelectorAll("li")).toHaveLength(3);
    expect(screen.getByText("It's closed, so its due date can't change.")).toBeTruthy();
    expect(screen.queryByText("Moved.")).toBeNull();
    expect(screen.getAllByLabelText("Done")).toHaveLength(2);
    expect(screen.getAllByLabelText("Not done")).toHaveLength(1);
  });

  it("keeps the rows when every item failed", async () => {
    answer(422, {
      outcome: "failed",
      message: "It's closed, so its due date can't change.",
      results: [
        { title: "Loops", ok: false, message: "It's closed, so its due date can't change." },
        { title: "Lists", ok: false, message: "Not found." },
      ],
    });
    render(<ProposalCard card={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByRole("list", { name: "Each item" })).toBeTruthy();
    expect(screen.getByText("Not found.")).toBeTruthy();
  });

  it("says a failure plainly", async () => {
    answer(422, { outcome: "failed", message: "The due date can't be before it opens." });
    render(<ProposalCard card={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("The due date can't be before it opens.")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Each item" })).toBeNull();
  });

  it("cancelling tells the server, and the card says nothing changed", async () => {
    answer(200, { outcome: "cancelled", message: "Cancelled. Nothing changed." });
    render(<ProposalCard card={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByText("Cancelled. Nothing changed.")).toBeTruthy();
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).decision).toBe("cancel");
  });

  it("a card already used elsewhere closes instead of failing", async () => {
    answer(409, { outcome: "error", message: "This card was already used." });
    render(<ProposalCard card={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("This card was already used.")).toBeTruthy();
  });

  it("a card restored from storage can be read but not approved", () => {
    render(<ProposalCard card={{ ...base, token: undefined }} />);
    expect(screen.getByText(/can't be approved now/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    // It doesn't still claim to be waiting.
    expect(screen.getByText("Closed")).toBeTruthy();
    expect(screen.queryByText("Waiting for you")).toBeNull();
  });

  it("an expired card closes itself", async () => {
    render(<ProposalCard card={{ ...base, expires_at: Date.now() - 1000 }} />);
    expect(await screen.findByText(/has expired/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("puts the full proposed text one click away", () => {
    const text = "Loops repeat code.\n\nA for loop walks a list.";
    render(<ProposalCard card={{ ...base, kind: "lesson", details: [{ label: "Lesson text", text }] }} />);
    const summary = screen.getByText("Read the full lesson text");
    const details = summary.closest("details")!;
    expect(details.open).toBe(false);
    fireEvent.click(summary);
    expect(details.querySelector("pre")!.textContent).toBe(text);
    expect(screen.getByText(`${text.length} characters`)).toBeTruthy();
  });

  it("can't reach the classroom: says so, and doesn't pretend it worked", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    render(<ProposalCard card={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(screen.getByText(/Couldn't reach the classroom/)).toBeTruthy());
  });
});
