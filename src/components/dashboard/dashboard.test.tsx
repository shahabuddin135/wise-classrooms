// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { ClipboardList } from "@/components/icons";
import { SectionTiles } from "./section-tiles";
import { DueSoonCard } from "./due-soon-card";
import { MembersCard } from "./members-card";
import { JourneyCard } from "./journey-card";
import type { AssignmentListItem } from "@/lib/data/assignments";

afterEach(cleanup);

const NOW = Date.parse("2026-10-16T12:00:00.000Z");
const day = (n: number) => new Date(NOW + n * 86_400_000).toISOString();

const assignment = (id: string, title: string, due: string | null, mine: AssignmentListItem["mySubmissionStatus"] = null): AssignmentListItem =>
  ({
    assignment: { id, title, due_at: due, xp_reward: 20, status: "published", created_at: day(-5) },
    mySubmissionStatus: mine,
  }) as AssignmentListItem;

describe("the section tiles", () => {
  const tiles = ["Classes", "Assignments", "Announcements", "AI Agent"].map((title, i) => ({
    key: title,
    title,
    subtitle: `line ${i}`,
    href: `/p/x/${i}`,
    icon: ClipboardList,
    mark: title[0]!,
  }));

  it("makes each tile one link, numbered out of the whole", () => {
    render(<SectionTiles tiles={tiles} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(4);
    expect(links[1]!.getAttribute("href")).toBe("/p/x/1");
    expect(within(links[1]!).getByText("02 / 04")).toBeTruthy();
    expect(within(links[1]!).getByText("line 1")).toBeTruthy();
  });
});

describe("the due soon card", () => {
  const items = [assignment("a1", "Project Proposal", day(1)), assignment("a2", "Reading Reflection", day(3), "submitted")];

  it("shows a teacher hand-ins and what waits for review", () => {
    render(
      <DueSoonCard
        items={items}
        tallies={new Map([["a1", { submitted: 18, toReview: 2 }]])}
        students={26}
        isAdmin
        assignmentsHref="/p/x/assignments"
        base="/p/x"
        sourceTimeZone="Asia/Karachi"
        serverNow={NOW}
      />
    );
    expect(screen.getByText("2 to review")).toBeTruthy();
    expect(screen.getByText(/18 \/ 26 submitted/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Project Proposal" }).getAttribute("href")).toBe("/p/x/a/a1/review");
  });

  it("shows a student where their own work stands", () => {
    render(
      <DueSoonCard items={items} tallies={new Map()} students={26} isAdmin={false} assignmentsHref="/p/x/assignments" base="/p/x" sourceTimeZone="Asia/Karachi" serverNow={NOW} />
    );
    expect(screen.getByText("To do")).toBeTruthy();
    expect(screen.getByText("Submitted")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Reading Reflection" }).getAttribute("href")).toBe("/p/x/a/a2");
    expect(screen.queryByText(/submitted$/)).toBeNull();
  });

  it("says so when nothing is due", () => {
    render(<DueSoonCard items={[]} tallies={new Map()} students={0} isAdmin={false} assignmentsHref="/a" base="/p/x" sourceTimeZone={null} serverNow={NOW} />);
    expect(screen.getByText("Nothing due right now.")).toBeTruthy();
  });
});

describe("the members card", () => {
  it("shows faces, who is online, and the headcount by role", () => {
    render(
      <MembersCard
        summary={{
          students: 26,
          teachers: 3,
          online: 1,
          faces: [
            { userId: "1", name: "Maya Chen", avatarUrl: null, online: true, isTeacher: false },
            { userId: "2", name: "Daniel Kim", avatarUrl: null, online: false, isTeacher: false },
          ],
        }}
        total={29}
        membersHref="/p/x/members"
      />
    );
    expect(screen.getByText("MC")).toBeTruthy();
    expect(screen.getByText("+27")).toBeTruthy();
    expect(screen.getByText("Teachers")).toBeTruthy();
    expect(screen.getByText("online")).toBeTruthy();
    expect(screen.getByRole("link", { name: /View all/ }).getAttribute("href")).toBe("/p/x/members");
  });

  it("gives a visitor only the count", () => {
    render(<MembersCard summary={null} total={12} membersHref={null} />);
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("Members")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("the journey card", () => {
  it("is one link with the headcount", () => {
    render(<JourneyCard count={26} href="/p/x/leaderboard" />);
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/p/x/leaderboard");
    expect(within(link).getByText("people on this journey")).toBeTruthy();
  });
});
