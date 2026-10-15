import { afterEach, describe, expect, it, vi } from "vitest";

/** Who counts as a participant and who as a saved account (MEMORY D46). */
const mocks = vi.hoisted(() => ({ user: null as Record<string, unknown> | null }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mocks.user } }) } }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { isGuest, requireParticipant, requireSavedAccount } from "./permissions";

afterEach(() => {
  mocks.user = null;
});

const guest = { id: "g", is_anonymous: true };
const verified = { id: "v", email: "v@example.com", email_confirmed_at: "2026-10-01T00:00:00Z", is_anonymous: false };
const unverified = { id: "u", email: "u@example.com", email_confirmed_at: null, is_anonymous: false };

async function code(fn: () => Promise<unknown>) {
  try {
    await fn();
    return "ok";
  } catch (e) {
    return (e as { code?: string }).code ?? "thrown";
  }
}

describe("isGuest", () => {
  it("is true only for an anonymous user", () => {
    expect(isGuest(guest as never)).toBe(true);
    expect(isGuest(verified as never)).toBe(false);
    expect(isGuest(null)).toBe(false);
  });
});

describe("requireParticipant", () => {
  it("admits a guest and a verified email, refuses an unverified one and nobody", async () => {
    mocks.user = guest;
    expect(await code(requireParticipant)).toBe("ok");
    mocks.user = verified;
    expect(await code(requireParticipant)).toBe("ok");
    mocks.user = unverified;
    expect(await code(requireParticipant)).toBe("FORBIDDEN");
    mocks.user = null;
    expect(await code(requireParticipant)).toBe("UNAUTHENTICATED");
  });
});

describe("requireSavedAccount", () => {
  it("refuses a guest with a sentence that says how to fix it", async () => {
    mocks.user = guest;
    await expect(requireSavedAccount("use the course agent")).rejects.toThrow(/Save your account to use the course agent/);
  });

  it("admits a verified account only", async () => {
    mocks.user = verified;
    expect(await code(() => requireSavedAccount())).toBe("ok");
    mocks.user = unverified;
    expect(await code(() => requireSavedAccount())).toBe("FORBIDDEN");
  });
});
