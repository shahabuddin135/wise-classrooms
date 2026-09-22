import "server-only";
import { z } from "zod";
import {
  archiveAnnouncementAction,
  createAnnouncementAction,
  deleteAnnouncementAction,
  setAnnouncementPinAction,
  setAnnouncementPublishAction,
  updateAnnouncementAction,
} from "@/lib/actions/content";
import { setContentClassAction } from "@/lib/actions/class-content";
import { announcementCreateSchema, announcementUpdateSchema } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import type { ToolContext } from "../tool-types";
import { dropEmpty, firstIssue, notice, q, realLookups, type Lookups } from "./helpers";
import { refuse, type Outcome, type Prepared, type ProposalTool, type Refusal } from "./types";
import type { ProposalPayload } from "./token";

/**
 * propose_announcement and propose_move_to_class.
 *
 * An announcement is the one thing that reaches everyone at once: a published
 * one notifies every member of the classroom, co-teachers included, and
 * emails them. So it starts as a draft, and the card counts who would hear.
 */

export type AnnouncementRow = { id: string; title: string; body: string; importance: "normal" | "important" | "urgent"; is_pinned: boolean; status: "draft" | "published" | "archived" };
export type ContentItemKind = "assignment" | "resource" | "media";
export type ContentItem = { id: string; title: string; class_session_id: string | null };

export type ContentLookups = Lookups & {
  findAnnouncement(ctx: ToolContext, id: string): Promise<AnnouncementRow | null>;
  /** Members who hear about an announcement: everyone active except the teacher posting it. */
  otherMembers(ctx: ToolContext): Promise<number>;
  findItem(ctx: ToolContext, kind: ContentItemKind, id: string): Promise<ContentItem | null>;
};

const isUuid = (s: string) => z.string().uuid().safeParse(s).success;
const TABLE: Record<ContentItemKind, "assignments" | "resources" | "media_items"> = { assignment: "assignments", resource: "resources", media: "media_items" };

export const realContentLookups: ContentLookups = {
  ...realLookups,
  async findAnnouncement(ctx, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase
      .from("announcements")
      .select("id, title, body, importance, is_pinned, status")
      .eq("portal_id", ctx.portalId)
      .eq("id", id)
      .maybeSingle<AnnouncementRow>();
    return data ?? null;
  },
  async otherMembers(ctx) {
    const supabase = await createClient();
    const { count } = await supabase
      .from("portal_members")
      .select("user_id", { count: "exact", head: true })
      .eq("portal_id", ctx.portalId)
      .eq("status", "active")
      .neq("user_id", ctx.userId);
    return count ?? 0;
  },
  async findItem(ctx, kind, id) {
    if (!isUuid(id)) return null;
    const supabase = await createClient();
    const { data } = await supabase.from(TABLE[kind]).select("id, title, class_session_id").eq("portal_id", ctx.portalId).eq("id", id).maybeSingle<ContentItem>();
    return data ?? null;
  },
};

// ---------------------------------------------------------------------------
// propose_announcement
// ---------------------------------------------------------------------------

const ANN_OPS = ["create", "update", "publish", "unpublish", "pin", "unpin", "archive", "delete"] as const;
type AnnOp = (typeof ANN_OPS)[number];

const annSchema = z.preprocess(
  dropEmpty,
  z.object({
    op: z.enum(ANN_OPS),
    announcement_id: z.string().trim().optional(),
    title: z.string().trim().min(1).max(140).optional(),
    body: z.string().trim().max(10000).optional(),
    importance: z.enum(["normal", "important", "urgent"]).optional(),
    pin: z.boolean().optional(),
    publish: z.boolean().optional(),
  })
);

const firstLine = (body: string) => body.split("\n").find((l) => l.trim())?.trim().slice(0, 100) ?? "";
const target = (a: { id: string | null; title: string }) => ({ kind: "announcement", id: a.id, title: a.title });

/** An announcement reaches every member, so that is who the card counts. */
async function everyoneHears(ctx: ToolContext, lookups: ContentLookups, type: "new_announcement" | "announcement_updated") {
  return notice(type, await lookups.otherMembers(ctx), lookups, "members");
}

async function prepareAnnouncement(ctx: ToolContext, raw: unknown, lookups: ContentLookups): Promise<Prepared | Refusal> {
  const parsed = annSchema.safeParse(raw);
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const i = parsed.data;

  if (i.op === "create") {
    if (!i.title) return refuse("An announcement needs a title.");
    if (!i.body) return refuse("An announcement needs some text.");
    const v = announcementCreateSchema.safeParse({ title: i.title, body: i.body, importance: i.importance, is_pinned: i.pin, status: i.publish ? "published" : "draft" });
    if (!v.success) return refuse(firstIssue(v.error));
    const input = v.data;
    const summary = [
      `Title: ${q(input.title)}`,
      `Starts: ${q(firstLine(input.body))}${input.body.length > 100 ? ` (${input.body.length.toLocaleString("en-GB")} characters)` : ""}`,
      `Importance: ${input.importance}${input.is_pinned ? ", pinned to the top" : ""}`,
      input.status === "published" ? "Published straight away" : "Saved as a draft: only teachers can see it",
    ];
    let notifies: Prepared["notifies"] = "none";
    const warnings: string[] = [];
    if (input.status === "published") {
      const n = await everyoneHears(ctx, lookups, "new_announcement");
      notifies = n.notifies;
      warnings.push(n.warning);
    }
    return { op: "create", input: input as unknown as Record<string, unknown>, title: `Post ${q(input.title)}`, summary, warnings, notifies, targets: [target({ id: null, title: input.title })] };
  }

  if (!i.announcement_id) return refuse("announcement_id is required.", "Use list_announcements to find it.");
  const a = await lookups.findAnnouncement(ctx, i.announcement_id);
  if (!a) return refuse("That announcement isn't in this classroom.", "Use list_announcements to find its id.");
  const base = { targets: [target(a)], notifies: "none" as Prepared["notifies"], warnings: [] as string[] };

  switch (i.op as AnnOp) {
    case "update": {
      const patch: Record<string, unknown> = {};
      const lines: string[] = [];
      if (i.title && i.title !== a.title) (patch.title = i.title), lines.push(`Title: ${q(a.title)} → ${q(i.title)}`);
      if (i.body && i.body !== a.body) (patch.body = i.body), lines.push(`Text: rewritten (${i.body.length.toLocaleString("en-GB")} characters), starting ${q(firstLine(i.body))}`);
      if (i.importance && i.importance !== a.importance) (patch.importance = i.importance), lines.push(`Importance: ${a.importance} → ${i.importance}`);
      if (lines.length === 0) return refuse(`Nothing to change: ${q(a.title)} already says that.`);
      const v = announcementUpdateSchema.safeParse(patch);
      if (!v.success) return refuse(firstIssue(v.error));
      const warnings: string[] = [];
      let notifies: Prepared["notifies"] = "none";
      if (a.status === "published") {
        const n = await everyoneHears(ctx, lookups, "announcement_updated");
        notifies = n.notifies;
        warnings.push(n.warning.replace("a notification", "an 'announcement updated' notification"));
      }
      return { ...base, op: "update", input: { announcement_id: a.id, patch: v.data }, title: `Edit ${q(a.title)}`, summary: lines, warnings, notifies };
    }
    case "publish": {
      if (a.status === "published") return refuse(`${q(a.title)} is already published.`);
      const n = await everyoneHears(ctx, lookups, "new_announcement");
      return { ...base, op: "publish", input: { announcement_id: a.id }, title: `Publish ${q(a.title)}`, summary: [`Status: ${a.status} → published`, `Importance: ${a.importance}`], warnings: [n.warning], notifies: n.notifies };
    }
    case "unpublish":
      if (a.status !== "published") return refuse(`${q(a.title)} isn't published.`);
      return { ...base, op: "unpublish", input: { announcement_id: a.id }, title: `Unpublish ${q(a.title)}`, summary: ["Status: published → draft", "Students stop seeing it."] };
    case "pin":
    case "unpin": {
      const pin = i.op === "pin";
      if (a.is_pinned === pin) return refuse(`${q(a.title)} is already ${pin ? "pinned" : "not pinned"}.`);
      return { ...base, op: i.op, input: { announcement_id: a.id, pinned: pin }, title: `${pin ? "Pin" : "Unpin"} ${q(a.title)}`, summary: [pin ? "Shown at the top of announcements." : "Back in date order."] };
    }
    case "archive":
      if (a.status === "archived") return refuse(`${q(a.title)} is already archived.`);
      return { ...base, op: "archive", input: { announcement_id: a.id }, title: `Archive ${q(a.title)}`, summary: [`Status: ${a.status} → archived`, "Taken out of the list; kept for the record."] };
    case "delete":
      return { ...base, op: "delete", input: { announcement_id: a.id }, title: `Delete ${q(a.title)}`, summary: [`Deletes ${q(a.title)} for good.`], warnings: a.status === "published" ? ["It is published, so people may already have read it. Archive keeps a record instead."] : [] };
    default:
      return refuse("That change isn't available.");
  }
}

async function executeAnnouncement(payload: ProposalPayload): Promise<Outcome> {
  const portal = payload.portal_id;
  const input = payload.input as { announcement_id?: string; patch?: unknown; pinned?: boolean };
  const id = input.announcement_id!;
  const title = payload.targets[0]?.title ?? "the announcement";
  const page = [{ label: "Announcements", href: `/p/${payload.slug}/announcements` }];
  const done = (r: { ok: boolean; message?: string; fieldErrors?: Record<string, string[]> }, message: string): Outcome =>
    r.ok ? { ok: true, message, links: page } : { ok: false, message: r.message ?? "That didn't work.", fieldErrors: r.fieldErrors };
  switch (payload.op as AnnOp) {
    case "create": {
      const r = await createAnnouncementAction(portal, payload.input);
      return done(r, payload.input.status === "published" ? `Posted ${q(title)}.` : `Saved ${q(title)} as a draft.`);
    }
    case "update":
      return done(await updateAnnouncementAction(portal, id, input.patch), `Updated ${q(title)}.`);
    case "publish":
      return done(await setAnnouncementPublishAction(portal, id, true), `Published ${q(title)}.`);
    case "unpublish":
      return done(await setAnnouncementPublishAction(portal, id, false), `${q(title)} is a draft again.`);
    case "pin":
    case "unpin":
      return done(await setAnnouncementPinAction(portal, id, !!input.pinned), input.pinned ? `Pinned ${q(title)}.` : `Unpinned ${q(title)}.`);
    case "archive":
      return done(await archiveAnnouncementAction(portal, id), `Archived ${q(title)}.`);
    case "delete":
      return done(await deleteAnnouncementAction(portal, id), `Deleted ${q(title)}.`);
    default:
      return { ok: false, message: "That change isn't available." };
  }
}

export function announcementTool(lookups: ContentLookups = realContentLookups): ProposalTool {
  return {
    kind: "announcement",
    definition: {
      name: "propose_announcement",
      description:
        "Propose an announcement change. Publishing notifies everyone in the classroom.",
      input_schema: {
        type: "object",
        properties: {
          op: { type: "string", enum: [...ANN_OPS] },
          announcement_id: { type: "string" },
          title: { type: "string" },
          body: { type: "string", description: "Markdown." },
          importance: { type: "string", enum: ["normal", "important", "urgent"] },
          pin: { type: "boolean" },
          publish: { type: "boolean" },
        },
        required: ["op"],
        additionalProperties: false,
      },
    },
    label: () => "Drafted an announcement change",
    prepare: (ctx, raw) => prepareAnnouncement(ctx, raw, lookups),
    execute: executeAnnouncement,
  };
}

// ---------------------------------------------------------------------------
// propose_move_to_class
// ---------------------------------------------------------------------------

const MOVE_MAX = 20;
const moveSchema = z.preprocess(
  dropEmpty,
  z.object({
    items: z.array(z.object({ kind: z.enum(["assignment", "resource", "media"]), id: z.string().trim() })).min(1).max(MOVE_MAX + 1),
    class_id: z.string().trim(),
  })
);

async function prepareMove(ctx: ToolContext, raw: unknown, lookups: ContentLookups): Promise<Prepared | Refusal> {
  const parsed = moveSchema.safeParse(raw);
  if (!parsed.success) return refuse(firstIssue(parsed.error));
  const { items, class_id } = parsed.data;
  if (items.length > MOVE_MAX) return refuse(`That's more than ${MOVE_MAX} items for one card.`);

  let toTitle = "the whole classroom";
  let toId: string | null = null;
  if (class_id !== "none") {
    const c = await lookups.findClass(ctx, class_id);
    if (!c) return refuse("That class isn't in this classroom.", "Use list_classes, or 'none' for the whole classroom.");
    toTitle = c.title;
    toId = c.id;
  }

  const classNames = new Map<string, string>();
  const nameOf = async (id: string | null) => {
    if (!id) return "the whole classroom";
    if (!classNames.has(id)) classNames.set(id, (await lookups.findClass(ctx, id))?.title ?? "a class");
    return classNames.get(id)!;
  };

  const moves: { kind: ContentItemKind; id: string; title: string }[] = [];
  const lines: string[] = [];
  const already: string[] = [];
  for (const it of items) {
    const row = await lookups.findItem(ctx, it.kind, it.id);
    if (!row) return refuse(`That ${it.kind} isn't in this classroom: ${it.id}.`);
    if (row.class_session_id === toId) {
      already.push(row.title);
      continue;
    }
    moves.push({ kind: it.kind, id: row.id, title: row.title });
    lines.push(`${row.title}: ${await nameOf(row.class_session_id)} → ${toTitle}`);
  }
  if (moves.length === 0) return refuse(`${already.length === 1 ? "That is" : "Those are"} already in ${toTitle}.`);
  return {
    op: "move",
    input: { class_session_id: toId, items: moves },
    title: `Move ${moves.length} item${moves.length === 1 ? "" : "s"} to ${toTitle}`,
    summary: lines,
    warnings: already.length ? [`Already there, left alone: ${already.join(", ")}.`] : [],
    notifies: "none",
    targets: moves.map((m) => ({ kind: m.kind, id: m.id, title: m.title })),
  };
}

async function executeMove(payload: ProposalPayload): Promise<Outcome> {
  const { class_session_id, items } = payload.input as { class_session_id: string | null; items: { kind: ContentItemKind; id: string; title: string }[] };
  const results: { title: string; ok: boolean; message: string }[] = [];
  for (const it of items) {
    const r = await setContentClassAction(payload.portal_id, { kind: it.kind, id: it.id, class_session_id });
    results.push({ title: it.title, ok: r.ok, message: r.ok ? "Moved." : r.message });
  }
  const done = results.filter((r) => r.ok).length;
  if (done === 0) return { ok: false, message: results[0]?.message ?? "Nothing could be moved.", results };
  const where = class_session_id ? [{ label: "Open the class", href: `/p/${payload.slug}/classes/${class_session_id}` }] : [];
  return { ok: true, message: done === results.length ? `Moved ${done} item${done === 1 ? "" : "s"}.` : `Moved ${done} of ${results.length}. The others were left where they were.`, links: where, results };
}

export function moveToClassTool(lookups: ContentLookups = realContentLookups): ProposalTool {
  return {
    kind: "class",
    definition: {
      name: "propose_move_to_class",
      description: "Propose putting up to 20 assignments, resources or media into a class, or back on the whole classroom.",
      input_schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: { kind: { type: "string", enum: ["assignment", "resource", "media"] }, id: { type: "string" } },
              additionalProperties: false,
            },
          },
          class_id: { type: "string", description: "'none' = whole classroom" },
        },
        required: ["items", "class_id"],
        additionalProperties: false,
      },
    },
    label: () => "Drafted a move into a class",
    prepare: (ctx, raw) => prepareMove(ctx, raw, lookups),
    execute: executeMove,
  };
}
