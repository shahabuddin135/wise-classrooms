import { describe, it, expect } from "vitest";
import { isOwnSubmissionPath, submissionFolder } from "./storage-paths";

const PORTAL = "10000000-0000-4000-8000-000000000001";
const OTHER_PORTAL = "10000000-0000-4000-8000-000000000002";
const ME = "20000000-0000-4000-8000-000000000001";
const SOMEONE_ELSE = "20000000-0000-4000-8000-000000000002";
const ASSIGNMENT = "30000000-0000-4000-8000-000000000001";
const OTHER_ASSIGNMENT = "30000000-0000-4000-8000-000000000002";
const FILE = "40000000-0000-4000-8000-000000000001";

const mine = `${submissionFolder(PORTAL, ME, ASSIGNMENT)}${FILE}.pdf`;

describe("isOwnSubmissionPath — a student may only submit keys the server minted for them", () => {
  it("accepts the exact key shape the upload action mints", () => {
    expect(isOwnSubmissionPath(mine, PORTAL, ME, ASSIGNMENT)).toBe(true);
    expect(isOwnSubmissionPath(`${submissionFolder(PORTAL, ME, ASSIGNMENT)}${FILE}`, PORTAL, ME, ASSIGNMENT)).toBe(true);
  });

  it("rejects another student's file — the core of the fix", () => {
    const theirs = `${submissionFolder(PORTAL, SOMEONE_ELSE, ASSIGNMENT)}${FILE}.pdf`;
    expect(isOwnSubmissionPath(theirs, PORTAL, ME, ASSIGNMENT)).toBe(false);
  });

  it("rejects a file from another portal or another assignment", () => {
    expect(isOwnSubmissionPath(`${submissionFolder(OTHER_PORTAL, ME, ASSIGNMENT)}${FILE}.pdf`, PORTAL, ME, ASSIGNMENT)).toBe(false);
    expect(isOwnSubmissionPath(`${submissionFolder(PORTAL, ME, OTHER_ASSIGNMENT)}${FILE}.pdf`, PORTAL, ME, ASSIGNMENT)).toBe(false);
  });

  it("with assignmentId null, accepts any of the student's own assignments in that portal", () => {
    expect(isOwnSubmissionPath(`${submissionFolder(PORTAL, ME, OTHER_ASSIGNMENT)}${FILE}.pdf`, PORTAL, ME, null)).toBe(true);
    expect(isOwnSubmissionPath(`${submissionFolder(PORTAL, SOMEONE_ELSE, OTHER_ASSIGNMENT)}${FILE}.pdf`, PORTAL, ME, null)).toBe(false);
  });

  it("rejects traversal, prefix tricks and anything outside the minted shape", () => {
    const folder = submissionFolder(PORTAL, ME, ASSIGNMENT);
    expect(isOwnSubmissionPath(`${folder}../../${SOMEONE_ELSE}/x.pdf`, PORTAL, ME, ASSIGNMENT)).toBe(false);
    expect(isOwnSubmissionPath(`${folder}${FILE}.pdf/../../secret`, PORTAL, ME, ASSIGNMENT)).toBe(false);
    expect(isOwnSubmissionPath(`${folder}not-a-uuid.pdf`, PORTAL, ME, ASSIGNMENT)).toBe(false);
    expect(isOwnSubmissionPath(`x${mine}`, PORTAL, ME, ASSIGNMENT)).toBe(false);
    expect(isOwnSubmissionPath(`${mine}/extra`, PORTAL, ME, ASSIGNMENT)).toBe(false);
    // Only one extension: "report.pdf.exe"-style double extensions don't match.
    expect(isOwnSubmissionPath(`${mine}.exe`, PORTAL, ME, ASSIGNMENT)).toBe(false);
    expect(isOwnSubmissionPath(`${folder}${FILE}.pdf.exe.toolongextension`, PORTAL, ME, ASSIGNMENT)).toBe(false);
  });

  it("is not fooled by regex metacharacters in the ids it is given", () => {
    expect(isOwnSubmissionPath("a/b/submissions/c/" + FILE, ".*", ".*", ".*")).toBe(false);
  });
});
