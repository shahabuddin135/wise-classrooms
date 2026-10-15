import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Guest actions (GUEST-01..03). Supabase, the session and the rate limiter are
 * stand-ins; what is under test is what each action decides from their answers.
 */
const mocks = vi.hoisted(() => ({
  user: null as null | { id: string; is_anonymous?: boolean; email?: string; email_confirmed_at?: string },
  signInAnonymously: vi.fn(),
  updateUser: vi.fn(),
  rateLimitByIp: vi.fn(),
  rateLimitByUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { signInAnonymously: mocks.signInAnonymously, updateUser: mocks.updateUser },
  }),
}));

vi.mock("@/lib/auth/permissions", async () => {
  const { AppError } = await import("@/lib/errors");
  return {
    getUser: async () => mocks.user,
    requireUser: async () => {
      if (!mocks.user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
      return mocks.user;
    },
    isGuest: (u: { is_anonymous?: boolean } | null) => u?.is_anonymous === true,
  };
});

vi.mock("@/lib/rate-limit", () => ({
  rateLimitByIp: mocks.rateLimitByIp,
  rateLimitByUser: mocks.rateLimitByUser,
}));

import { startGuestAction, saveAccountAction, setPasswordAction } from "./guest";

beforeEach(() => {
  mocks.user = null;
  mocks.signInAnonymously.mockResolvedValue({ data: {}, error: null });
  mocks.updateUser.mockResolvedValue({ data: {}, error: null });
});
afterEach(() => vi.clearAllMocks());

describe("startGuestAction", () => {
  it("signs in anonymously with the typed name and sends a teacher to create a classroom", async () => {
    const res = await startGuestAction({ display_name: "  Sana  ", intent: "teach" });
    expect(res).toEqual({ ok: true, data: { next: "/classrooms/new" } });
    expect(mocks.signInAnonymously).toHaveBeenCalledWith({ options: { data: { display_name: "Sana" } } });
    expect(mocks.rateLimitByIp).toHaveBeenCalledWith("guest", expect.any(Number), 3600);
  });

  it("sends a student to their classrooms, or on to a safe next", async () => {
    expect(await startGuestAction({ display_name: "Ali", intent: "learn" })).toEqual({ ok: true, data: { next: "/me" } });
    expect(await startGuestAction({ display_name: "Ali", intent: "learn" }, "/invite/abc")).toEqual({
      ok: true,
      data: { next: "/invite/abc" },
    });
    expect(await startGuestAction({ display_name: "Ali", intent: "learn" }, "//evil.example")).toEqual({
      ok: true,
      data: { next: "/me" },
    });
  });

  it("requires a name and an intent", async () => {
    const noName = await startGuestAction({ display_name: "   ", intent: "learn" });
    expect(noName.ok).toBe(false);
    if (!noName.ok) expect(noName.fieldErrors?.display_name).toBeTruthy();
    const noIntent = await startGuestAction({ display_name: "Ali" });
    expect(noIntent.ok).toBe(false);
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
  });

  it("never replaces an account that is already signed in", async () => {
    mocks.user = { id: "u1", email: "t@example.com" };
    const res = await startGuestAction({ display_name: "Ali", intent: "learn" }, "/p/class");
    expect(res).toEqual({ ok: true, data: { next: "/p/class" } });
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
  });

  it("says so when guest access is switched off in Supabase", async () => {
    mocks.signInAnonymously.mockResolvedValue({ data: {}, error: { code: "anonymous_provider_disabled", message: "Anonymous sign-ins are disabled", status: 422 } });
    const res = await startGuestAction({ display_name: "Ali", intent: "learn" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.message).toMatch(/isn't switched on/);
  });

  it("maps Supabase's own rate limit", async () => {
    mocks.signInAnonymously.mockResolvedValue({ data: {}, error: { code: "over_request_rate_limit", message: "Request rate limit reached", status: 429 } });
    const res = await startGuestAction({ display_name: "Ali", intent: "learn" });
    expect(res.ok === false && res.code).toBe("RATE_LIMITED");
  });
});

describe("saveAccountAction", () => {
  it("links an email to the guest and points the confirmation back at settings", async () => {
    mocks.user = { id: "g1", is_anonymous: true };
    const res = await saveAccountAction({ email: "Sana@Example.com" });
    expect(res).toEqual({ ok: true, data: { email: "sana@example.com" } });
    const [attrs, opts] = mocks.updateUser.mock.calls[0]!;
    expect(attrs).toEqual({ email: "sana@example.com" });
    expect(opts.emailRedirectTo).toMatch(/\/auth\/confirm\?next=%2Fsettings%2Faccount%3Fsaved%3D1$/);
  });

  it("refuses an account that is already saved", async () => {
    mocks.user = { id: "u1", email: "t@example.com", email_confirmed_at: new Date().toISOString() };
    const res = await saveAccountAction({ email: "x@example.com" });
    expect(res.ok === false && res.code).toBe("CONFLICT");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("explains an email that already has an account, on the field", async () => {
    mocks.user = { id: "g1", is_anonymous: true };
    mocks.updateUser.mockResolvedValue({ data: {}, error: { code: "email_exists", message: "A user with this email address has already been registered", status: 422 } });
    const res = await saveAccountAction({ email: "taken@example.com" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("CONFLICT");
      expect(res.fieldErrors?.email?.[0]).toMatch(/already has an account/);
    }
  });
});

describe("setPasswordAction", () => {
  it("sets a password in the hour after the email was confirmed", async () => {
    mocks.user = { id: "u1", email: "s@example.com", email_confirmed_at: new Date(Date.now() - 5 * 60_000).toISOString() };
    const res = await setPasswordAction({ password: "a-good-long-password" });
    expect(res.ok).toBe(true);
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "a-good-long-password" });
  });

  it("is not a way round the reset email for older accounts", async () => {
    mocks.user = { id: "u1", email: "s@example.com", email_confirmed_at: new Date(Date.now() - 3 * 86_400_000).toISOString() };
    const res = await setPasswordAction({ password: "a-good-long-password" });
    expect(res.ok === false && res.code).toBe("FORBIDDEN");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("refuses a guest who hasn't confirmed an email", async () => {
    mocks.user = { id: "g1", is_anonymous: true };
    const res = await setPasswordAction({ password: "a-good-long-password" });
    expect(res.ok === false && res.code).toBe("FORBIDDEN");
  });
});
