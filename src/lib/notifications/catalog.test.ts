import { describe, expect, it } from "vitest";
import { notificationRoute } from "./catalog";

const A = "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed";

describe("notificationRoute", () => {
  it("routes work to the assignment, or the assignments page without an id", () => {
    expect(notificationRoute("new_assignment", "vac", { assignment_id: A })).toBe(`/p/vac/a/${A}`);
    expect(notificationRoute("new_assignment", "vac", {})).toBe("/p/vac/assignments");
    expect(notificationRoute("new_submission", "vac", { assignment_id: A })).toBe(`/p/vac/a/${A}/review`);
  });

  it("sends library and people events to their section pages", () => {
    expect(notificationRoute("new_announcement", "vac")).toBe("/p/vac/announcements");
    expect(notificationRoute("new_media", "vac")).toBe("/p/vac/media");
    expect(notificationRoute("member_joined", "vac")).toBe("/p/vac/members");
    expect(notificationRoute("badge_unlocked", "vac")).toBe("/p/vac/leaderboard");
  });

  it("routes class events to the class when the payload names one", () => {
    expect(notificationRoute("class_cancelled", "vac", { class_session_id: A })).toBe(`/p/vac/classes/${A}`);
    expect(notificationRoute("class_cancelled", "vac", {})).toBe("/p/vac/classes");
  });

  it("never builds a path from an id that isn't one", () => {
    expect(notificationRoute("new_assignment", "vac", { assignment_id: "../../settings" })).toBe("/p/vac/assignments");
  });

  it("re-routes links stored before sections were pages", () => {
    expect(notificationRoute("new_announcement", "vac", { url: "/p/vac#announcements" })).toBe("/p/vac/announcements");
    expect(notificationRoute("member_joined", "vac", { url: "/p/vac/manage" })).toBe("/p/vac/members");
    expect(notificationRoute("new_assignment", "vac", { url: `/p/vac/a/${A}` })).toBe(`/p/vac/a/${A}`);
  });

  it("ignores stored links that leave the site", () => {
    expect(notificationRoute("new_announcement", "vac", { url: "//evil.example/x" })).toBe("/p/vac/announcements");
    expect(notificationRoute("new_announcement", "vac", { url: "/\\evil.example" })).toBe("/p/vac/announcements");
    expect(notificationRoute("new_announcement", "vac", { url: "https://evil.example" })).toBe("/p/vac/announcements");
  });
});
