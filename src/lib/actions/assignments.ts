"use server";

import { createClient } from "@/lib/supabase/server";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import {
  parseInput,
  assignmentCreateSchema,
  assignmentUpdateSchema,
  attachmentCreateSchema,
} from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyMany } from "@/lib/notify";

async function assertAdmin(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireUser();
}
function serverError(): never {
  throw new AppError("SERVER_ERROR", "Could not save the change.");
}

/** ASGN-03 — Create an assignment. */
export async function createAssignmentAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return actionGuard(async () => {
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
    if (error || !row) serverError();
    return { id: row.id };
  });
}

/** ASGN-04 — Update an assignment. */
export async function updateAssignmentAction(
  portalId: string,
  id: string,
  input: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(assignmentUpdateSchema, input);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignments")
      .update({ ...data, updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) serverError();
  });
}

/** ASGN-05 — Publish / unpublish. */
export async function setAssignmentPublishAction(
  portalId: string,
  id: string,
  publish: boolean
): Promise<ActionResult> {
  return actionGuard(async () => {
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
    if (error) serverError();

    if (publish) {
      const admin = createAdminClient();
      const { data: members } = await admin
        .from("portal_members")
        .select("user_id")
        .eq("portal_id", portalId)
        .eq("status", "active")
        .returns<{ user_id: string }[]>();
      await notifyMany(
        portalId,
        (members ?? []).map((m) => m.user_id),
        "new_assignment",
        { assignment_id: id }
      );
    }
  });
}

/** ASGN-06 / ASGN-07 — Close/reopen or archive. */
export async function setAssignmentStatusAction(
  portalId: string,
  id: string,
  status: "published" | "closed" | "archived"
): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignments")
      .update({ status, updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) serverError();
  });
}

/** ASGN-08 — Add an attachment. */
export async function addAttachmentAction(
  portalId: string,
  assignmentId: string,
  input: unknown
): Promise<ActionResult> {
  return actionGuard(async () => {
    await assertAdmin(portalId);
    const data = parseInput(attachmentCreateSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.from("assignment_attachments").insert({
      assignment_id: assignmentId,
      type: data.type,
      title: data.title ?? null,
      url_or_storage_path: (data.type === "link" ? data.url : data.storage_path)!,
    });
    if (error) serverError();
  });
}

/** ASGN-09 — Remove an attachment. */
export async function removeAttachmentAction(
  portalId: string,
  attachmentId: string
): Promise<ActionResult> {
  return actionGuard(async () => {
    await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignment_attachments")
      .delete()
      .eq("id", attachmentId);
    if (error) serverError();
  });
}

/** ASGN-10 — Delete an assignment. */
export async function deleteAssignmentAction(
  portalId: string,
  id: string
): Promise<ActionResult> {
  return actionGuard(async () => {
    await assertAdmin(portalId);
    const supabase = await createClient();
    const { error } = await supabase
      .from("assignments")
      .delete()
      .eq("id", id)
      .eq("portal_id", portalId);
    if (error) serverError();
  });
}
