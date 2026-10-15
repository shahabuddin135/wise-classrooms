"use server";

import { createClient } from "@/lib/supabase/server";
import { AppError, type ActionResult } from "@/lib/errors";
import { portalAction, throwWriteError } from "./portal-action";
import {
  parseInput,
  announcementCreateSchema,
  announcementUpdateSchema,
  resourceCreateSchema,
  resourceUpdateSchema,
  mediaCreateSchema,
  mediaUpdateSchema,
  reorderSchema,
} from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { parseEmbed } from "@/lib/media-embed";
import { notifyPortalMembers, notifyPortalStudents } from "@/lib/notify";

async function assertAdmin(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireUser();
}


// ===========================================================================
// Announcements (ANN-03..08)
// ===========================================================================
export async function createAnnouncementAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(announcementCreateSchema, input);
    const supabase = await createClient();
    const { data: row, error } = await supabase
      .from("announcements")
      .insert({ portal_id: portalId, created_by: user.id, ...data })
      .select("id")
      .single();
    if (error || !row) throwWriteError(error);
    if (data.status === "published") {
      await notifyPortalMembers(portalId, user.id, "new_announcement", {
        title: data.title,
        announcement_id: row.id,
      });
    }
    return { id: row.id };
  });
}

export async function updateAnnouncementAction(
  portalId: string,
  id: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(announcementUpdateSchema, input);
    const supabase = await createClient();
    const { error } = await supabase
      .from("announcements")
      .update({ ...data, updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
    // Only nudge people if the announcement is actually live.
    const { data: ann } = await supabase
      .from("announcements")
      .select("status, title")
      .eq("id", id)
      .eq("portal_id", portalId)
      .maybeSingle<{ status: string; title: string }>();
    if (ann?.status === "published") {
      await notifyPortalMembers(portalId, user.id, "announcement_updated", {
        title: ann.title,
        announcement_id: id,
      });
    }
  });
}

export async function setAnnouncementPublishAction(
  portalId: string,
  id: string,
  publish: boolean
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("announcements")
      .update({ status: publish ? "published" : "draft", updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
    if (publish) {
      const { data: ann } = await supabase
        .from("announcements")
        .select("title")
        .eq("id", id)
        .maybeSingle<{ title: string }>();
      await notifyPortalMembers(portalId, user.id, "new_announcement", {
        title: ann?.title ?? "",
        announcement_id: id,
      });
    }
  });
}

export async function setAnnouncementPinAction(
  portalId: string,
  id: string,
  pinned: boolean
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("announcements")
      .update({ is_pinned: pinned, updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
  });
}

export async function archiveAnnouncementAction(
  portalId: string,
  id: string
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("announcements")
      .update({ status: "archived", archived_at: new Date().toISOString(), updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
  });
}

export async function deleteAnnouncementAction(
  portalId: string,
  id: string
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("announcements")
      .delete()
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
  });
}

// ===========================================================================
// Resources (RES-02..06)
// ===========================================================================
export async function createResourceAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(resourceCreateSchema, input);
    const supabase = await createClient();
    const { data: row, error } = await supabase
      .from("resources")
      .insert({ portal_id: portalId, created_by: user.id, ...data })
      .select("id")
      .single();
    if (error || !row) throwWriteError(error);
    if (data.status === "published") {
      await notifyPortalStudents(portalId, user.id, "new_resource", {
        title: data.title,
        resource_id: row.id,
      });
    }
    return { id: row.id };
  });
}

export async function updateResourceAction(
  portalId: string,
  id: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(resourceUpdateSchema, input);
    const supabase = await createClient();

    // Only a draft becoming visible is news; edits to something already
    // published aren't worth a phone buzz.
    const { data: before } = await supabase
      .from("resources")
      .select("status, title")
      .eq("id", id)
      .eq("portal_id", portalId)
      .maybeSingle<{ status: string; title: string }>();

    const { error } = await supabase
      .from("resources")
      .update(data)
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);

    if (data.status === "published" && before && before.status !== "published") {
      await notifyPortalStudents(portalId, user.id, "new_resource", {
        title: data.title ?? before.title,
        resource_id: id,
      });
    }
  });
}

export async function reorderResourcesAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const { ordered_ids } = parseInput(reorderSchema, input);
    const supabase = await createClient();
    for (let i = 0; i < ordered_ids.length; i++) {
      const { error } = await supabase
        .from("resources")
        .update({ sort_order: i })
        .eq("id", ordered_ids[i]!)
        .eq("portal_id", portalId);
      if (error) throwWriteError(error);
    }
  });
}

export async function deleteResourceAction(
  portalId: string,
  id: string
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("resources")
      .delete()
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
  });
}

// ===========================================================================
// Media (MEDIA-02..06) — embeds validated against the allowlist
// ===========================================================================
export async function createMediaAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(mediaCreateSchema, input);

    if (data.storage_path && data.storage_path.split("/")[0] !== portalId) {
      throw new AppError("VALIDATION_ERROR", "That uploaded file isn't valid for this classroom.", {
        storage_path: ["Upload the image again."],
      });
    }

    let sourceUrl = data.source_url ?? null;
    if (data.media_type === "embed") {
      const parsed = data.source_url ? parseEmbed(data.source_url) : null;
      if (!parsed) {
        throw new AppError("VALIDATION_ERROR", "That embed link isn't supported.", {
          source_url: [
          "Supported: YouTube, Google Drive, Slides/Docs/Sheets/Forms, Vimeo, Loom, Dailymotion, Streamable, Canva, Spotify, SoundCloud, or a direct file link.",
        ],
        });
      }
      sourceUrl = parsed.embedUrl; // store canonical form only
    }

    const supabase = await createClient();
    const { data: row, error } = await supabase
      .from("media_items")
      .insert({
        portal_id: portalId,
        created_by: user.id,
        title: data.title,
        caption: data.caption ?? null,
        media_type: data.media_type,
        source_url: sourceUrl,
        storage_path: data.storage_path ?? null,
        category: data.category ?? null,
        status: data.status,
        class_session_id: data.class_session_id ?? null,
      })
      .select("id")
      .single();
    if (error || !row) throwWriteError(error);
    if (data.status === "published") {
      await notifyPortalStudents(portalId, user.id, "new_media", {
        title: data.title,
        media_id: row.id,
      });
    }
    return { id: row.id };
  });
}

export async function updateMediaAction(
  portalId: string,
  id: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(mediaUpdateSchema, input);
    if (data.storage_path && data.storage_path.split("/")[0] !== portalId) {
      throw new AppError("VALIDATION_ERROR", "That uploaded file isn't valid for this classroom.", {
        storage_path: ["Upload the image again."],
      });
    }
    let sourceUrl = data.source_url;
    if (data.media_type === "embed") {
      const parsed = data.source_url ? parseEmbed(data.source_url) : null;
      if (!parsed) {
        throw new AppError("VALIDATION_ERROR", "That embed link isn't supported.", {
          source_url: [
          "Supported: YouTube, Google Drive, Slides/Docs/Sheets/Forms, Vimeo, Loom, Dailymotion, Streamable, Canva, Spotify, SoundCloud, or a direct file link.",
        ],
        });
      }
      sourceUrl = parsed.embedUrl;
    }
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("media_items")
      .select("status, title")
      .eq("id", id)
      .eq("portal_id", portalId)
      .maybeSingle<{ status: string; title: string }>();

    const { error } = await supabase
      .from("media_items")
      .update({ ...data, source_url: sourceUrl })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);

    if (data.status === "published" && before && before.status !== "published") {
      await notifyPortalStudents(portalId, user.id, "new_media", {
        title: data.title ?? before.title,
        media_id: id,
      });
    }
  });
}

export async function reorderMediaAction(
  portalId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const { ordered_ids } = parseInput(reorderSchema, input);
    const supabase = await createClient();
    for (let i = 0; i < ordered_ids.length; i++) {
      const { error } = await supabase
        .from("media_items")
        .update({ sort_order: i })
        .eq("id", ordered_ids[i]!)
        .eq("portal_id", portalId);
      if (error) throwWriteError(error);
    }
  });
}

export async function deleteMediaAction(
  portalId: string,
  id: string
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("media_items")
      .delete()
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
  });
}
