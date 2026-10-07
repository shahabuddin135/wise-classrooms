import { afterEach, describe, expect, it, vi } from "vitest";
import { getAuthProviders } from "./providers";

afterEach(() => {
  vi.unstubAllGlobals();
});

function respond(status: number, body: unknown) {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("getAuthProviders", () => {
  it("reports Google on when the Supabase project has it enabled", async () => {
    const fetch = respond(200, { external: { email: true, google: true } });

    await expect(getAuthProviders()).resolves.toEqual({ google: true });
    expect(fetch).toHaveBeenCalledWith(
      "http://localhost:54321/auth/v1/settings",
      expect.objectContaining({ headers: { apikey: "test-anon-key" } })
    );
  });

  it("reports Google off when the project has it disabled", async () => {
    respond(200, { external: { email: true, google: false } });
    await expect(getAuthProviders()).resolves.toEqual({ google: false });
  });

  it("treats an error response as off", async () => {
    respond(500, { message: "boom" });
    await expect(getAuthProviders()).resolves.toEqual({ google: false });
  });

  it("treats an unreachable Supabase as off", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(getAuthProviders()).resolves.toEqual({ google: false });
  });
});
