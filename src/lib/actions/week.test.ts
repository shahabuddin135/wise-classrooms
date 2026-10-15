import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const PORTAL = "10000000-0000-4000-8000-000000000001";
const ME = "20000000-0000-4000-8000-000000000001";
const STUDENT = "20000000-0000-4000-8000-000000000002";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  requireSavedAccount: vi.fn(),
  requireRole: vi.fn(),
  notify: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: mocks.rpc }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) }),
}));
vi.mock("@/lib/auth/permissions", () => ({ requireSavedAccount: mocks.requireSavedAccount, requireRole: mocks.requireRole }));
vi.mock("@/lib/rate-limit", () => ({ rateLimitByUser: vi.fn() }));
vi.mock("@/lib/audit", () => ({ appendAudit: vi.fn() }));
vi.mock("@/lib/notify", () => ({ notify: mocks.notify }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { createFamilyLinkAction, saveWeeklyNoteAction } from "./week";
import { AppError } from "@/lib/errors";

const note = { user_id: STUDENT, week_start: "2026-10-05", body: "Ayesha came to 3 of 3 classes.", status: "sent", channel: "whatsapp", signals: { classes: 3 } };

beforeEach(() => {
  process.env.FAMILY_LINKS_SECRET = "test-only-family-links-secret";
  mocks.requireRole.mockResolvedValue("owner");
  mocks.requireSavedAccount.mockResolvedValue({ id: ME });
  mocks.rpc.mockResolvedValue({ data: null, error: null });
});
afterEach(() => {
  vi.clearAllMocks();
  delete process.env.FAMILY_LINKS_SECRET;
});

describe("saveWeeklyNoteAction", () => {
  it("records a sent note and tells the student a note went home", async () => {
    const res = await saveWeeklyNoteAction(PORTAL, note);
    expect(res.ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("weekly_note_save", expect.objectContaining({ p_user: STUDENT, p_status: "sent", p_channel: "whatsapp" }));
    expect(mocks.notify).toHaveBeenCalledWith(PORTAL, STUDENT, "weekly_note", expect.any(Object));
  });

  it("records a skip without telling anyone", async () => {
    await saveWeeklyNoteAction(PORTAL, { ...note, status: "skipped", channel: null });
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("refuses a guest teacher before the database is asked", async () => {
    mocks.requireSavedAccount.mockRejectedValue(new AppError("FORBIDDEN", "Save your account to send notes to families."));
    const res = await saveWeeklyNoteAction(PORTAL, note);
    expect(res.ok === false && res.message).toMatch(/^Save your account/);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("explains a week that has passed", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "BAD_WEEK" } });
    const res = await saveWeeklyNoteAction(PORTAL, note);
    expect(res.ok === false && res.message).toMatch(/That week has passed/);
  });
});

describe("createFamilyLinkAction", () => {
  it("sends only a hash to the database and gives the teacher the link", async () => {
    const res = await createFamilyLinkAction(PORTAL, STUDENT);
    expect(res.ok).toBe(true);
    const args = mocks.rpc.mock.calls[0]![1] as { p_id: string; p_token_hash: string };
    expect(args.p_token_hash).toMatch(/^[0-9a-f]{64}$/);
    if (res.ok) {
      const token = res.data.url.split("/r/")[1]!;
      expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
      expect(JSON.stringify(mocks.rpc.mock.calls)).not.toContain(token);
    }
  });

  it("refuses a guest teacher", async () => {
    mocks.requireSavedAccount.mockRejectedValue(new AppError("FORBIDDEN", "Save your account to send notes to families."));
    const res = await createFamilyLinkAction(PORTAL, STUDENT);
    expect(res.ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
