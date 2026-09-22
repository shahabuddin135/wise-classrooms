import "server-only";
import { z } from "zod";
import { createMediaAction, createResourceAction, deleteMediaAction, deleteResourceAction, updateMediaAction, updateResourceAction } from "@/lib/actions/content";
import { httpUrl, mediaCreateSchema, mediaUpdateSchema, resourceCreateSchema, resourceUpdateSchema } from "@/lib/validation";
import { parseEmbed } from "@/lib/media-embed";
import { createClient } from "@/lib/supabase/server";
import type { ToolContext } from "../tool-types";
import { dropEmpty, firstIssue, notice, q, realLookups, type Lookups } from "./helpers";
import { refuse, type Outcome, type Prepared, type ProposalTool, type Refusal } from "./types";
import type { ProposalPayload } from "./token";

/**
 * propose_resource (links) and propose_media (videos, image links).
 *
 * Only things a link can carry: a file needs an upload, which happens in the
 * page, not the chat. A video link is checked with the same allowlist parser
 * the media action uses, before a card is made, so an unsupported host is
 * refused in words instead of failing at approval.
 */

export type ResourceRow = { id: string; title: string; description: string | null; resource_type: string; url: string | null; category: string | null; is_featured: boolean; status: "draft" | "published" | "archived" };
export type MediaRow = { id: string; title: string; caption: string | null; media_type: "image" | "video_file" | "embed"; source_url: string | null; category: string | null; status: "draft" | "published" | "archived" };

export type MaterialLookups = Lookups & {
  findResource(ctx: ToolContext, id: string): Promise<ResourceRow | null>;
  findMedia(ctx: ToolContext, id: string): Promise<MediaRow | null>;
};

const isUuid = (s: string) => z.string().uuid().safeParse(s).success;

export const realMaterialLookups: MaterialLookups = {
  ...realLookups,
  async findResource(ctx, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase
      .from("resources")
      .select("id, title, description, resource_type, url, category, is_featured, status")
      .eq("portal_id", ctx.portalId)
      .eq("id", id)
      .maybeSingle<ResourceRow>();
    return data ?? null;
  },
  async findMedia(ctx, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase
      .from("media_items")
      .select("id, title, caption, media_type, source_url, category, status")
      .eq("portal_id", ctx.portalId)
      .eq("id", id)
      .maybeSingle<MediaRow>();
    return data ?? null;
  },
};

async function resolveClass(ctx: ToolContext, classId: string | undefined, lookups: Lookups): Promise<{ ok: true; id: string | null; title: string | null } | { ok: false }> {
  if (!classId || classId === "none") return { ok: true, id: null, title: null };
  const c = await lookups.findClass(ctx, classId);
  return c ? { ok: true, id: c.id, title: c.title } : { ok: false };
}

const NOT_HERE = refuse("That class isn't in this classroom.", "Use list_classes, or 'none' for the whole classroom.");

/** Status changes shared by both tools. */
type StatusOp = "publish" | "unpublish" | "archive";
const STATUS_TO: Record<StatusOp, "published" | "draft" | "archived"> = { publish: "published", unpublish: "draft", archive: "archived" };

// ---------------------------------------------------------------------------
// propose_resource
// ---------------------------------------------------------------------------

const RES_OPS = ["add_link", "update", "publish", "unpublish", "feature", "unfeature", "archive", "delete"] as const;
const RES_TYPES = ["link", "document", "pdf", "presentation", "repo", "tool", "website"] as const;
const resSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(RES_OPS),
    resource_id: z.string().trim().optional(),
    title: z.string().trim().min(1).max(140).optional(),
    url: z.string().trim().max(2048).optional(),
    description: z.string().trim().max(1000).optional(),
    type: z.enum(RES_TYPES).optional(),
    category: z.string().trim().max(60).optional(),
    class_id: z.string().trim().optional(),
    publish: z.boolean().optional(),
  })
);

async function prepareResource(ctx: ToolContext, raw: unknown, lookups: MaterialLookups): Promise<Prepared | Refusal> {
  const parsed = resSchema.safeParse(raw);
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const i = parsed.data;

  if (i.op === "add_link") {
    const url = httpUrl.safeParse(i.url ?? "");
    if (!url.success) return refuse("A resource link must start with http:// or https://.");
    if (!i.title) return refuse("A resource needs a title.");
    const cls = await resolveClass(ctx, i.class_id, lookups);
    if (!cls.ok) return NOT_HERE;
    const v = resourceCreateSchema.safeParse({ title: i.title, description: i.description, resource_type: i.type ?? "link", url: url.data, category: i.category, status: i.publish ? "published" : "draft", class_session_id: cls.id });
    if (!v.success) return refuse(firstIssue(v.error));
    const input = v.data;
    const warnings: string[] = [];
    let notifies: Prepared["notifies"] = "none";
    if (input.status === "published") {
      const n = notice("new_resource", await lookups.activeStudents(ctx), lookups);
      notifies = n.notifies;
      warnings.push(n.warning);
    }
    return {
      op: "add_link",
      input: input as unknown as Record<string, unknown>,
      title: `Add ${q(input.title)}`,
      summary: [`Link: ${input.url}`, `Type: ${input.resource_type}${input.category ? ` · ${input.category}` : ""}`, cls.title ? `Class: ${cls.title}` : "For: the whole classroom", input.status === "published" ? "Published straight away" : "Saved as a draft"],
      warnings,
      notifies,
      targets: [{ kind: "resource", id: null, title: input.title }],
    };
  }

  if (!i.resource_id) return refuse("resource_id is required.", "Use list_materials to find it.");
  const r = await lookups.findResource(ctx, i.resource_id);
  if (!r) return refuse("That resource isn't in this classroom.", "Use list_materials to find its id.");
  const base = { targets: [{ kind: "resource", id: r.id, title: r.title }], notifies: "none" as Prepared["notifies"], warnings: [] as string[] };

  if (i.op === "update") {
    const patch: Record<string, unknown> = {};
    const lines: string[] = [];
    if (i.title && i.title !== r.title) (patch.title = i.title), lines.push(`Title: ${q(r.title)} → ${q(i.title)}`);
    if (i.description !== undefined && i.description !== (r.description ?? "")) (patch.description = i.description), lines.push("Description: rewritten");
    if (i.category !== undefined && i.category !== (r.category ?? "")) (patch.category = i.category), lines.push(`Category: ${i.category}`);
    if (i.url) return refuse("A resource's link can't be changed here.", "Add a new link (op add_link) and delete the old one.");
    if (lines.length === 0) return refuse(`Nothing to change: ${q(r.title)} already looks like that.`);
    const v = resourceUpdateSchema.safeParse(patch);
    if (!v.success) return refuse(firstIssue(v.error));
    return { ...base, op: "update", input: { resource_id: r.id, patch: v.data }, title: `Change ${q(r.title)}`, summary: lines };
  }
  if (i.op === "feature" || i.op === "unfeature") {
    const on = i.op === "feature";
    if (r.is_featured === on) return refuse(`${q(r.title)} is already ${on ? "featured" : "not featured"}.`);
    return { ...base, op: i.op, input: { resource_id: r.id, patch: { is_featured: on } }, title: `${on ? "Feature" : "Unfeature"} ${q(r.title)}`, summary: [on ? "Shown at the top of Resources." : "Back in the normal list."] };
  }
  if (i.op === "delete") {
    return { ...base, op: "delete", input: { resource_id: r.id }, title: `Delete ${q(r.title)}`, summary: [`Deletes ${q(r.title)} for good.`], warnings: r.status === "published" ? ["It is published; archive hides it but keeps it."] : [] };
  }
  const to = STATUS_TO[i.op as StatusOp];
  if (r.status === to) return refuse(`${q(r.title)} is already ${to}.`);
  const warnings: string[] = [];
  let notifies: Prepared["notifies"] = "none";
  if (to === "published") {
    const n = notice("new_resource", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning);
  }
  return { ...base, op: i.op, input: { resource_id: r.id, patch: { status: to } }, title: `${i.op[0]!.toUpperCase()}${i.op.slice(1)} ${q(r.title)}`, summary: [`Status: ${r.status} → ${to}`], warnings, notifies };
}

async function executeResource(payload: ProposalPayload): Promise<Outcome> {
  const page = [{ label: "Resources", href: `/p/${payload.slug}/resources` }];
  const title = payload.targets[0]?.title ?? "the resource";
  const input = payload.input as { resource_id?: string; patch?: unknown };
  if (payload.op === "add_link") {
    const r = await createResourceAction(payload.portal_id, payload.input);
    return r.ok ? { ok: true, message: `Added ${q(title)}.`, links: page } : { ok: false, message: r.message, fieldErrors: r.fieldErrors };
  }
  if (payload.op === "delete") {
    const r = await deleteResourceAction(payload.portal_id, input.resource_id!);
    return r.ok ? { ok: true, message: `Deleted ${q(title)}.`, links: page } : { ok: false, message: r.message };
  }
  const r = await updateResourceAction(payload.portal_id, input.resource_id!, input.patch);
  return r.ok ? { ok: true, message: `Updated ${q(title)}.`, links: page } : { ok: false, message: r.message, fieldErrors: r.fieldErrors };
}

export function resourceTool(lookups: MaterialLookups = realMaterialLookups): ProposalTool {
  return {
    kind: "resource",
    definition: {
      name: "propose_resource",
      description: "Propose a resource change. Links only (http/https); files are uploaded on the page.",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: [...RES_OPS] },
          resource_id: { type: "string" },
          title: { type: "string" },
          url: { type: "string" },
          description: { type: "string" },
          type: { type: "string", enum: [...RES_TYPES] },
          category: { type: "string" },
          class_id: { type: "string", description: "'none' = whole classroom" },
          publish: { type: "boolean" },
        },
        required: ["op"],
        additionalProperties: false,
      },
    },
    label: () => "Drafted a resource change",
    prepare: (ctx, raw) => prepareResource(ctx, raw, lookups),
    execute: executeResource,
  };
}

// ---------------------------------------------------------------------------
// propose_media
// ---------------------------------------------------------------------------

const MEDIA_OPS = ["add_video", "add_image", "update", "publish", "unpublish", "archive", "delete"] as const;
const mediaSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(MEDIA_OPS),
    media_id: z.string().trim().optional(),
    title: z.string().trim().min(1).max(140).optional(),
    url: z.string().trim().max(2048).optional(),
    caption: z.string().trim().max(500).optional(),
    category: z.string().trim().max(60).optional(),
    class_id: z.string().trim().optional(),
    publish: z.boolean().optional(),
  })
);

const SUPPORTED = "YouTube, Vimeo, Loom, Google Drive, Docs, Slides, Sheets or Forms, Dailymotion, Streamable, Canva, Spotify, SoundCloud, or a direct video or audio file link";

async function prepareMedia(ctx: ToolContext, raw: unknown, lookups: MaterialLookups): Promise<Prepared | Refusal> {
  const parsed = mediaSchema.safeParse(raw);
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const i = parsed.data;

  if (i.op === "add_video" || i.op === "add_image") {
    if (!i.title) return refuse("Give it a title students will see.");
    if (!i.url) return refuse("url is required.");
    const cls = await resolveClass(ctx, i.class_id, lookups);
    if (!cls.ok) return NOT_HERE;
    let label: string;
    let candidate: Record<string, unknown>;
    if (i.op === "add_video") {
      const embed = parseEmbed(i.url);
      if (!embed || embed.kind === "image") return refuse(`That link isn't a supported video or embed.`, `Supported: ${SUPPORTED}.`);
      label = `${embed.providerLabel}: ${embed.sourceUrl}`;
      candidate = { title: i.title, caption: i.caption, media_type: "embed", source_url: i.url, category: i.category, status: i.publish ? "published" : "draft", class_session_id: cls.id };
    } else {
      if (!/^https:\/\//i.test(i.url)) return refuse("An image link must start with https://.");
      label = `Image: ${i.url}`;
      candidate = { title: i.title, caption: i.caption, media_type: "image", source_url: i.url, category: i.category, status: i.publish ? "published" : "draft", class_session_id: cls.id };
    }
    const v = mediaCreateSchema.safeParse(candidate);
    if (!v.success) return refuse(firstIssue(v.error));
    const input = v.data;
    const warnings: string[] = [];
    let notifies: Prepared["notifies"] = "none";
    if (input.status === "published") {
      const n = notice("new_media", await lookups.activeStudents(ctx), lookups);
      notifies = n.notifies;
      warnings.push(n.warning);
    }
    return {
      op: i.op,
      input: input as unknown as Record<string, unknown>,
      title: `Add ${q(input.title)}`,
      summary: [label, cls.title ? `Class: ${cls.title}` : "For: the whole classroom", input.status === "published" ? "Published straight away" : "Saved as a draft"],
      warnings,
      notifies,
      targets: [{ kind: "media", id: null, title: input.title }],
    };
  }

  if (!i.media_id) return refuse("media_id is required.", "Use list_materials with kind media to find it.");
  const m = await lookups.findMedia(ctx, i.media_id);
  if (!m) return refuse("That media item isn't in this classroom.", "Use list_materials with kind media to find its id.");
  const base = { targets: [{ kind: "media", id: m.id, title: m.title }], notifies: "none" as Prepared["notifies"], warnings: [] as string[] };

  if (i.op === "update") {
    const patch: Record<string, unknown> = {};
    const lines: string[] = [];
    if (i.title && i.title !== m.title) (patch.title = i.title), lines.push(`Title: ${q(m.title)} → ${q(i.title)}`);
    if (i.caption !== undefined && i.caption !== (m.caption ?? "")) (patch.caption = i.caption), lines.push("Caption: rewritten");
    if (i.category !== undefined && i.category !== (m.category ?? "")) (patch.category = i.category), lines.push(`Category: ${i.category}`);
    if (i.url) return refuse("A media item's link can't be changed here.", "Add it again with the new link and delete the old one.");
    if (lines.length === 0) return refuse(`Nothing to change: ${q(m.title)} already looks like that.`);
    const v = mediaUpdateSchema.safeParse(patch);
    if (!v.success) return refuse(firstIssue(v.error));
    return { ...base, op: "update", input: { media_id: m.id, patch: v.data }, title: `Change ${q(m.title)}`, summary: lines };
  }
  if (i.op === "delete") {
    return { ...base, op: "delete", input: { media_id: m.id }, title: `Delete ${q(m.title)}`, summary: [`Deletes ${q(m.title)} for good.`], warnings: m.status === "published" ? ["It is published; archive hides it but keeps it."] : [] };
  }
  const to = STATUS_TO[i.op as StatusOp];
  if (m.status === to) return refuse(`${q(m.title)} is already ${to}.`);
  const warnings: string[] = [];
  let notifies: Prepared["notifies"] = "none";
  if (to === "published") {
    const n = notice("new_media", await lookups.activeStudents(ctx), lookups);
    notifies = n.notifies;
    warnings.push(n.warning);
  }
  return { ...base, op: i.op, input: { media_id: m.id, patch: { status: to } }, title: `${i.op[0]!.toUpperCase()}${i.op.slice(1)} ${q(m.title)}`, summary: [`Status: ${m.status} → ${to}`], warnings, notifies };
}

async function executeMedia(payload: ProposalPayload): Promise<Outcome> {
  const page = [{ label: "Media", href: `/p/${payload.slug}/media` }];
  const title = payload.targets[0]?.title ?? "the media item";
  const input = payload.input as { media_id?: string; patch?: unknown };
  if (payload.op === "add_video" || payload.op === "add_image") {
    const r = await createMediaAction(payload.portal_id, payload.input);
    return r.ok ? { ok: true, message: `Added ${q(title)}.`, links: page } : { ok: false, message: r.message, fieldErrors: r.fieldErrors };
  }
  if (payload.op === "delete") {
    const r = await deleteMediaAction(payload.portal_id, input.media_id!);
    return r.ok ? { ok: true, message: `Deleted ${q(title)}.`, links: page } : { ok: false, message: r.message };
  }
  const r = await updateMediaAction(payload.portal_id, input.media_id!, input.patch);
  return r.ok ? { ok: true, message: `Updated ${q(title)}.`, links: page } : { ok: false, message: r.message, fieldErrors: r.fieldErrors };
}

export function mediaTool(lookups: MaterialLookups = realMaterialLookups): ProposalTool {
  return {
    kind: "media",
    definition: {
      name: "propose_media",
      description: "Propose a media change: add_video (YouTube, Vimeo, Loom, Drive and similar, or a video file link), add_image (https), update, status, delete.",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: [...MEDIA_OPS] },
          media_id: { type: "string" },
          title: { type: "string" },
          url: { type: "string" },
          caption: { type: "string" },
          category: { type: "string" },
          class_id: { type: "string", description: "'none' = whole classroom" },
          publish: { type: "boolean" },
        },
        required: ["op"],
        additionalProperties: false,
      },
    },
    label: (i) => (i.op === "add_video" ? "Drafted a video" : "Drafted a media change"),
    prepare: (ctx, raw) => prepareMedia(ctx, raw, lookups),
    execute: executeMedia,
  };
}
