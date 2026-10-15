import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  exchange: vi.fn(),
  signOut: vi.fn(),
  markReauthenticated: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (mocks.cookies.has(name) ? { name, value: mocks.cookies.get(name) } : undefined),
    delete: (name: string) => mocks.cookies.delete(name),
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { exchangeCodeForSession: mocks.exchange, signOut: mocks.signOut },
  }),
}));

vi.mock("@/lib/auth/permissions", () => ({
  markReauthenticated: mocks.markReauthenticated,
}));

import { GET } from "./route";

async function callback(query: string) {
  const res = await GET(new NextRequest(`http://localhost:3000/auth/callback${query}`));
  const location = new URL(res.headers.get("location")!);
  return `${location.pathname}${location.search}`;
}

function signsInAs(userId: string) {
  mocks.exchange.mockResolvedValue({ data: { user: { id: userId } }, error: null });
}

beforeEach(() => {
  mocks.cookies.clear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("/auth/callback sign-in", () => {
  it("lands on the next path the sign-in started from, then forgets it", async () => {
    signsInAs("user-1");
    mocks.cookies.set("wp_next", "/p/class/join");

    expect(await callback("?code=abc")).toBe("/p/class/join");
    expect(mocks.exchange).toHaveBeenCalledWith("abc");
    expect(mocks.cookies.has("wp_next")).toBe(false);
    expect(mocks.markReauthenticated).not.toHaveBeenCalled();
  });

  it("defaults to /me and never leaves the site", async () => {
    signsInAs("user-1");
    mocks.cookies.set("wp_next", "//evil.example/phish");

    expect(await callback("?code=abc")).toBe("/me");
  });

  it("sends a failed or cancelled sign-in back to the login page with its next", async () => {
    mocks.exchange.mockResolvedValue({ data: { user: null }, error: new Error("bad code") });
    mocks.cookies.set("wp_next", "/p/class/join");

    expect(await callback("?code=abc")).toBe("/login?error=oauth&next=%2Fp%2Fclass%2Fjoin");
    expect(await callback("?error=access_denied")).toBe("/login?error=oauth");
  });
});

describe("/auth/callback reauth", () => {
  it("opens the reauth window when the same user comes back", async () => {
    signsInAs("user-1");
    mocks.cookies.set("wp_reauth_uid", "user-1");
    mocks.cookies.set("wp_next", "/settings/account");

    expect(await callback("?code=abc")).toBe("/settings/account");
    expect(mocks.markReauthenticated).toHaveBeenCalledOnce();
    expect(mocks.cookies.has("wp_reauth_uid")).toBe(false);
  });

  it("signs out a different Google account instead of switching to it", async () => {
    signsInAs("someone-else");
    mocks.cookies.set("wp_reauth_uid", "user-1");
    mocks.cookies.set("wp_next", "/settings/account");

    expect(await callback("?code=abc")).toBe("/login?error=reauth&next=%2Fsettings%2Faccount");
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.markReauthenticated).not.toHaveBeenCalled();
  });

  it("returns a cancelled reauth to the page it came from", async () => {
    mocks.cookies.set("wp_reauth_uid", "user-1");
    mocks.cookies.set("wp_next", "/settings/account");

    expect(await callback("?error=access_denied")).toBe("/settings/account");
    expect(mocks.markReauthenticated).not.toHaveBeenCalled();
  });
});
