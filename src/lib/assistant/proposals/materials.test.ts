import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = {
  createResourceAction: vi.fn(),
  updateResourceAction: vi.fn(),
  deleteResourceAction: vi.fn(),
  createMediaAction: vi.fn(),
  updateMediaAction: vi.fn(),
  deleteMediaAction: vi.fn(),
};
vi.mock("@/lib/actions/content", () => ({
  createResourceAction: (...a: unknown[]) => actions.createResourceAction(...a),
  updateResourceAction: (...a: unknown[]) => actions.updateResourceAction(...a),
  deleteResourceAction: (...a: unknown[]) => actions.deleteResourceAction(...a),
  createMediaAction: (...a: unknown[]) => actions.createMediaAction(...a),
  updateMediaAction: (...a: unknown[]) => actions.updateMediaAction(...a),
  deleteMediaAction: (...a: unknown[]) => actions.deleteMediaAction(...a),
}));

import { mediaTool, resourceTool, type MaterialLookups } from "./materials";
import { isRefusal, type Prepared, type Refusal } from "./types";
import { newProposal } from "./token";
import type { ToolContext } from "../tool-types";

const ctx: ToolContext = { portalId: "portal-1", slug: "voyagers", role: "owner", timeZone: "Asia/Karachi", userId: "teacher-1" };
const R = "77777777-7777-4777-8777-777777777777";
const M = "88888888-8888-4888-8888-888888888888";

function world(over: Partial<MaterialLookups> = {}): MaterialLookups {
  return {
    findClass: async () => null,
    activeStudents: async () => 24,
    emailOn: () => true,
    now: () => Date.now(),
    findResource: async (_c, id) => (id === R ? { id, title: "Cheat sheet", description: null, resource_type: "link", url: "https://example.com/a", category: null, is_featured: false, status: "draft" } : null),
    findMedia: async (_c, id) => (id === M ? { id, title: "Loops lecture", caption: null, media_type: "embed", source_url: "https://www.youtube.com/embed/abc", category: null, status: "published" } : null),
    ...over,
  };
}
const ok = async (p: Promise<Prepared | Refusal>) => {
  const r = await p;
  if (isRefusal(r)) throw new Error(`refused: ${r.why}`);
  return r;
};
const no = async (p: Promise<Prepared | Refusal>) => {
  const r = await p;
  if (!isRefusal(r)) throw new Error("expected a refusal");
  return r;
};
const res = (input: unknown) => resourceTool(world()).prepare(ctx, input);
const med = (input: unknown) => mediaTool(world()).prepare(ctx, input);
const payloadOf = (p: Prepared, tool: string) => newProposal({ portal_id: "portal-1", slug: "voyagers", user_id: "teacher-1", tool, ...p });

describe("propose_resource", () => {
  it("adds an http(s) link as a draft", async () => {
    const p = await ok(res({ op: "add_link", title: "Python docs", url: "https://docs.python.org/3/" }));
    expect(p.input).toMatchObject({ url: "https://docs.python.org/3/", status: "draft", resource_type: "link" });
    expect(p.notifies).toBe("none");
  });

  it.each(["javascript:alert(1)", "data:text/html,hi", "//evil.example/x", "ftp://example.com/f"])("refuses %s before any card", async (url) => {
    expect((await no(res({ op: "add_link", title: "x", url }))).why).toMatch(/http/);
  });

  it("says who is told when a link is published, and never promises an email that isn't sent", async () => {
    // New resources notify in the app but aren't on the emailable list.
    expect((await ok(res({ op: "add_link", title: "x", url: "https://example.com", publish: true }))).warnings).toContain("24 students get a notification in the app.");
    const p = await ok(res({ op: "publish", resource_id: R }));
    expect(p.warnings).toContain("24 students get a notification in the app.");
    expect(p.notifies).toBe("in_app");
  });

  it("features, and refuses what is already so", async () => {
    expect((await ok(res({ op: "feature", resource_id: R }))).input).toEqual({ resource_id: R, patch: { is_featured: true } });
    expect((await no(res({ op: "unfeature", resource_id: R }))).why).toMatch(/already not featured/);
    expect((await no(res({ op: "unpublish", resource_id: R }))).why).toMatch(/already draft/);
  });

  it("won't swap a link in place", async () => {
    expect((await no(res({ op: "update", resource_id: R, url: "https://example.com/b" }))).suggestion).toMatch(/add_link/);
  });
});

describe("propose_media", () => {
  it("adds a YouTube video, naming the provider on the card", async () => {
    const p = await ok(med({ op: "add_video", title: "Loops explained", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }));
    expect(p.summary[0]).toMatch(/^YouTube: /);
    expect(p.input).toMatchObject({ media_type: "embed", status: "draft" });
  });

  it("refuses a link that is neither an allowed host nor a media file, and says what is supported", async () => {
    const r = await no(med({ op: "add_video", title: "x", url: "https://evil.example/watch-page" }));
    expect(r.suggestion).toMatch(/YouTube, Vimeo, Loom/);
  });

  it("takes image links only over https", async () => {
    expect((await ok(med({ op: "add_image", title: "Diagram", url: "https://example.com/d.png" }))).input).toMatchObject({ media_type: "image" });
    expect((await no(med({ op: "add_image", title: "Diagram", url: "http://example.com/d.png" }))).why).toMatch(/https/);
  });

  it("archives and publishes with the right notices", async () => {
    expect((await ok(med({ op: "archive", media_id: M }))).input).toEqual({ media_id: M, patch: { status: "archived" } });
    expect((await no(med({ op: "publish", media_id: M }))).why).toMatch(/already published/);
  });
});

describe("approval runs the page's own actions", () => {
  beforeEach(() => Object.values(actions).forEach((f) => f.mockReset().mockResolvedValue({ ok: true, data: { id: "new-1" } })));
  it.each([
    ["resource", { op: "add_link", title: "x", url: "https://example.com" }, "createResourceAction"],
    ["resource", { op: "feature", resource_id: R }, "updateResourceAction"],
    ["resource", { op: "delete", resource_id: R }, "deleteResourceAction"],
    ["media", { op: "add_video", title: "x", url: "https://vimeo.com/76979871" }, "createMediaAction"],
    ["media", { op: "archive", media_id: M }, "updateMediaAction"],
    ["media", { op: "delete", media_id: M }, "deleteMediaAction"],
  ] as const)("%s %o → %s", async (kind, input, action) => {
    const tool = kind === "resource" ? resourceTool(world()) : mediaTool(world());
    const p = (await tool.prepare(ctx, input)) as Prepared;
    expect((await tool.execute(payloadOf(p, tool.definition.name))).ok).toBe(true);
    expect(actions[action]).toHaveBeenCalledTimes(1);
  });
});
