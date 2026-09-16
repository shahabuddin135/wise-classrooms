"use server";

import { createClient } from "@/lib/supabase/server";
import { AppError, type ActionResult } from "@/lib/errors";
import { portalAction, throwWriteError } from "./portal-action";
import {
  parseInput,
  assignmentCreateSchema,
  assignmentUpdateSchema,
  attachmentCreateSchema,
} from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { notifyPortalMembers } from "@/lib/notify";

async function assertAdmin(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireUser();
}

/** ASGN-03 — Create an assignment. */
export async function createAssignmentAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(assignmentCreateSchema, input);
    const supabase = await createClient();
    const { data: row, error } = await supabase
      .from("assignments")
      .insert({
        portal_id: portalId,
        created_by: user.id,
        ...data,
        published_at: data.status === "published" ? new Date().toISOString() : null,
      })
      .select("id")
      .single();
    if (error || !row) throwWriteError(error);
    if (data.status === "published") {
      await notifyPortalMembers(portalId, user.id, "new_assignment", {
        title: data.title,
        assignment_id: row.id,
      });
    }
    return { id: row.id };
  });
}

/** ASGN-04 — Update an assignment. */
export async function updateAssignmentAction(
  portalId: string,
  id: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(assignmentUpdateSchema, input);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignments")
      .update({ ...data, updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
    const { data: a } = await supabase
      .from("assignments")
      .select("status, title")
      .eq("id", id)
      .eq("portal_id", portalId)
      .maybeSingle<{ status: string; title: string }>();
    if (a?.status === "published") {
      await notifyPortalMembers(portalId, user.id, "assignment_updated", {
        title: a.title,
        assignment_id: id,
      });
    }
  });
}

/** ASGN-05 — Publish / unpublish. */
export async function setAssignmentPublishAction(
  portalId: string,
  id: string,
  publish: boolean
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignments")
      .update({
        status: publish ? "published" : "draft",
        published_at: publish ? new Date().toISOString() : null,
        updated_by: user.id,
      })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);

    if (publish) {
      const { data: a } = await supabase
        .from("assignments")
        .select("title")
        .eq("id", id)
        .maybeSingle<{ title: string }>();
      await notifyPortalMembers(portalId, user.id, "new_assignment", {
        title: a?.title ?? "",
        assignment_id: id,
      });
    }
  });
}

/** ASGN-06 / ASGN-07 — Close/reopen or archive. */
export async function setAssignmentStatusAction(
  portalId: string,
  id: string,
  status: "published" | "closed" | "archived"
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignments")
      .update({ status, updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
  });
}

/** ASGN-08 — Add an attachment. */
export async function addAttachmentAction(
  portalId: string,
  assignmentId: string,
  input: unknown
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const data = parseInput(attachmentCreateSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.from("assignment_attachments").insert({
      assignment_id: assignmentId,
      type: data.type,
      title: data.title ?? null,
      url_or_storage_path: (data.type === "link" ? data.url : data.storage_path)!,
    });
    if (error) throwWriteError(error);
  });
}

/** ASGN-09 — Remove an attachment. */
export async function removeAttachmentAction(
  portalId: string,
  attachmentId: string
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignment_attachments")
      .delete()
      .eq("id", attachmentId);
    if (error) throwWriteError(error);
  });
}

/** ASGN-10 — Delete an assignment. */
export async function deleteAssignmentAction(
  portalId: string,
  id: string
): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignments")
      .delete()
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) throwWriteError(error);
  });
}
