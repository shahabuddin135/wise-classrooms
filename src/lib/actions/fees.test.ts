import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Fee actions (contract FEE-01..08). The database functions own the rules and
 * are proved in PGlite; these tests prove what happens before and after the
 * call: guards, input checks, the screenshot check, and the sentences.
 */
const PORTAL = "10000000-0000-4000-8000-000000000001";
const ME = "20000000-0000-4000-8000-000000000001";
const OTHER = "20000000-0000-4000-8000-000000000002";
const DUE = "50000000-0000-4000-8000-000000000001";
const FILE = "40000000-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  fromResult: { data: null as unknown, error: null as unknown },
  requireSavedAccount: vi.fn(),
  requireRole: vi.fn(),
  requireParticipant: vi.fn(),
  storageInfo: vi.fn(),
  notify: vi.fn(),
  notifyTeachers: vi.fn(),
}));

function chain(): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "gte", "order", "returns"]) c[m] = () => c;
  c.maybeSingle = async () => mocks.fromResult;
  c.then = (resolve: (v: unknown) => void) => resolve(mocks.fromResult);
  return c;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc: mocks.rpc, from: () => chain() }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => chain(),
    storage: { from: () => ({ info: mocks.storageInfo, remove: vi.fn(), download: vi.fn(), createSignedUploadUrl: vi.fn() }) },
  }),
}));
vi.mock("@/lib/auth/permissions", () => ({
  requireSavedAccount: mocks.requireSavedAccount,
  requireRole: mocks.requireRole,
  requireParticipant: mocks.requireParticipant,
  requireUser: async () => ({ id: ME }),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimitByUser: vi.fn(), rateLimitByIp: vi.fn() }));
vi.mock("@/lib/audit", () => ({ appendAudit: vi.fn() }));
vi.mock("@/lib/notify", () => ({ notify: mocks.notify, notifyPortalTeachers: mocks.notifyTeachers }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { billPeriodAction, claimPaymentAction, decidePaymentAction, saveFeePlanAction } from "./fees";
import { AppError } from "@/lib/errors";

const plan = { amount_minor: 500000, currency: "PKR", cycle: "monthly", due_day: 10, starts_on: "2026-10-01", instructions: "Easypaisa", active: true };

beforeEach(() => {
  mocks.requireRole.mockResolvedValue("owner");
  mocks.requireSavedAccount.mockResolvedValue({ id: ME });
  mocks.requireParticipant.mockResolvedValue({ id: ME, is_anonymous: true });
  mocks.rpc.mockResolvedValue({ data: null, error: null });
  mocks.fromResult = { data: null, error: null };
});
afterEach(() => vi.clearAllMocks());

describe("teachers", () => {
  it("refuses a guest teacher with the sentence that says how to fix it", async () => {
    mocks.requireSavedAccount.mockRejectedValue(new AppError("FORBIDDEN", "Save your account to collect fees. It takes a minute, and everything you've made stays."));
    const res = await saveFeePlanAction(PORTAL, plan);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.message).toMatch(/^Save your account to collect fees/);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("turns the database's refusal into the same sentence", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "SAVE_ACCOUNT" } });
    const res = await saveFeePlanAction(PORTAL, plan);
    expect(res.ok === false && res.message).toMatch(/Save your account to collect fees/);
  });

  it("says plainly when migration 0031 is missing", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Could not find the function" } });
    const res = await saveFeePlanAction(PORTAL, plan);
    expect(res.ok === false && res.message).toMatch(/migration 0031/);
  });

  it("checks the period before asking the database", async () => {
    const res = await billPeriodAction(PORTAL, "2026-13");
    expect(res.ok === false && res.code).toBe("VALIDATION_ERROR");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("does not bill past the plan's window", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "BAD_PERIOD" } });
    const res = await billPeriodAction(PORTAL, "2030-01");
    expect(res.ok === false && res.message).toMatch(/first month up to next month/);
  });

  it("wants a reason before sending a payment back", async () => {
    const res = await decidePaymentAction(PORTAL, { payment_id: FILE, confirm: false });
    expect(res.ok === false && res.code).toBe("VALIDATION_ERROR");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("students", () => {
  const claim = { due_id: DUE, amount_minor: 500000, method: "easypaisa", reference: "TX1", paid_on: "2026-10-09" };

  it("refuses a screenshot from someone else's folder before the database or storage is asked", async () => {
    const res = await claimPaymentAction(PORTAL, { ...claim, proof_path: `${PORTAL}/${OTHER}/fees/${DUE}/${FILE}.png` });
    expect(res.ok === false && res.code).toBe("FORBIDDEN");
    expect(mocks.storageInfo).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("refuses an upload that never finished", async () => {
    mocks.storageInfo.mockResolvedValue({ data: null, error: { message: "Object not found" } });
    const res = await claimPaymentAction(PORTAL, { ...claim, proof_path: `${PORTAL}/${ME}/fees/${DUE}/${FILE}.png` });
    expect(res.ok === false && res.message).toMatch(/didn't finish uploading/);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("lets a guest student claim, and tells the teachers", async () => {
    mocks.rpc.mockResolvedValue({ data: { id: FILE, user_id: ME, status: "pending" }, error: null });
    mocks.fromResult = { data: { label: "October 2026", currency: "PKR", display_name: "Ayesha" }, error: null };
    const res = await claimPaymentAction(PORTAL, claim);
    expect(res.ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("fees_claim_payment", expect.objectContaining({ p_due: DUE, p_amount_minor: 500000, p_proof_path: null }));
    expect(mocks.notifyTeachers).toHaveBeenCalledWith(PORTAL, ME, "fee_claimed", expect.objectContaining({ title: expect.stringMatching(/paid Rs 5,000/) }));
  });

  it("explains too many claims waiting", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "TOO_MANY_CLAIMS" } });
    const res = await claimPaymentAction(PORTAL, claim);
    expect(res.ok === false && res.message).toMatch(/Three payments are already waiting/);
  });

  it("refuses a zero amount before the database", async () => {
    const res = await claimPaymentAction(PORTAL, { ...claim, amount_minor: 0 });
    expect(res.ok === false && res.code).toBe("VALIDATION_ERROR");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
