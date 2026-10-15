// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { ClassGrid, type ClassContentMap } from "./class-grid";
import { annotateSchedule, type ClassSessionView } from "@/lib/class-schedule";

const NOW = Date.parse("2026-10-09T12:00:00.000Z");
const hours = (n: number) => new Date(NOW + n * 3600_000).toISOString();

const session = (over: Partial<ClassSessionView> & { id: string; title: string; starts_at: string }): ClassSessionView => ({
  topic: null,
  duration_minutes: 60,
  status: "scheduled",
  status_reason: null,
  moved_from: null,
  is_published: true,
  resolvedMeetUrl: null,
  series_id: null,
  detached: false,
  ...over,
});

const sessions = [
  session({ id: "c1", title: "Setup your IDE", starts_at: hours(-72), topic: "VS Code" }),
  session({ id: "c2", title: "Intro to Loops", starts_at: hours(-0.25) }),
  session({ id: "c3", title: "Lists and dictionaries", starts_at: hours(24) }),
  session({ id: "c4", title: "JSON and APIs", starts_at: hours(72), is_published: false }),
  session({ id: "c5", title: "Mini project", starts_at: hours(120), status: "cancelled", status_reason: "Public holiday" }),
];

const grid = (contents?: ClassContentMap) =>
  render(<ClassGrid sessions={annotateSchedule(sessions, NOW)} base="/p/x/classes" timeZone="Asia/Karachi" contents={contents} />);

const card = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;

afterEach(cleanup);

describe("the class cards", () => {
  it("gives every class a card that opens it", () => {
    grid();
    expect(screen.getByRole("link", { name: "Intro to Loops" }).getAttribute("href")).toBe("/p/x/classes/c2");
    expect(screen.getAllByRole("link")).toHaveLength(5);
  });

  it("says where each class stands", () => {
    grid();
    expect(within(card("Intro to Loops")).getByText("Live now")).toBeTruthy();
    expect(within(card("Lists and dictionaries")).getByText("Up next")).toBeTruthy();
    expect(within(card("Setup your IDE")).getByText("Held")).toBeTruthy();
    expect(within(card("Mini project")).getByText("Cancelled")).toBeTruthy();
  });

  it("keeps the classes in the order given, each with its number", () => {
    grid();
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(sessions.map((s) => s.title));
    expect(card("JSON and APIs").textContent).toContain("4");
  });

  it("gives a cancelled class its reason, and a hidden one its label", () => {
    grid();
    expect(within(card("Mini project")).getByText("Public holiday")).toBeTruthy();
    expect(within(card("JSON and APIs")).getByText("Hidden")).toBeTruthy();
  });

  it("shows what is inside a class: the first few things and how much there is", () => {
    grid(
      new Map([
        [
          "c1",
          {
            assignments: 3,
            resources: 1,
            media: 1,
            items: [
              { kind: "assignment", title: "Install Python" },
              { kind: "assignment", title: "Hello world" },
              { kind: "assignment", title: "Your first loop" },
            ],
            cover: "https://i.ytimg.com/vi/abc123/hqdefault.jpg",
          },
        ],
      ])
    );
    const c1 = within(card("Setup your IDE"));
    expect(c1.getByText("Install Python")).toBeTruthy();
    expect(c1.getByText("Your first loop")).toBeTruthy();
    expect(c1.getByText("and 2 more")).toBeTruthy();
    expect(c1.getByText("3 assignments")).toBeTruthy();
    expect(c1.getByText("1 recording")).toBeTruthy();
    expect(c1.getByText("1 resource")).toBeTruthy();
    expect(card("Setup your IDE").querySelector("img")?.getAttribute("src")).toBe("https://i.ytimg.com/vi/abc123/hqdefault.jpg");
  });

  it("says plainly when a class has nothing in it yet", () => {
    grid();
    expect(within(card("Setup your IDE")).getByText("Nothing was added to this class.")).toBeTruthy();
    expect(within(card("Lists and dictionaries")).getByText(/will show up here/)).toBeTruthy();
    expect(card("Setup your IDE").querySelector("img")).toBeNull();
  });
});
