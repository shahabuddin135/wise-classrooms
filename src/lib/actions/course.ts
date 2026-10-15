"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, type ActionResult } from "@/lib/errors";
import { portalAction, throwWriteError } from "./portal-action";
import {
  parseInput,
  moduleCreateSchema,
  moduleUpdateSchema,
  courseImportSchema,
  courseIntroSchema,
  moduleClassesSchema,
  moduleOrderSchema,
  uuid,
} from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { appendAudit } from "@/lib/audit";
import { importCourseMarkdown } from "@/lib/course/import-markdown";

/**
 * Course outline management (R2 P13). Teacher-only; writes run as the teacher
 * through RLS, and every query is pinned to the portal.
 */

async function assertAdmin(portalId: string) {
  await requireRole(portalId, ["admin", "owner"]);
  return requireUser();
}

const NEEDS_0025 = "The course outline needs database migration 0025. Apply it, then try again.";
const missingTable = (e: { code?: string } | null) => e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "42703";

export async function createModuleAction(portalId: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(moduleCreateSchema, input);
    const supabase = await createClient();
    const { data: last } = await supabase
      .from("course_modules")
      .select("position")
      .eq("portal_id", portalId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle<{ position: number }>();
    const { data: row, error } = await supabase
      .from("course_modules")
      .insert({ ...data, summary: data.summary || null, portal_id: portalId, created_by: user.id, position: (last?.position ?? 0) + 1 })
      .select("id")
      .single();
    if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0025);
    if (error || !row) throwWriteError(error, "Could not add the module.");
    return { id: row.id };
  });
}

export async function updateModuleAction(portalId: string, moduleId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const id = parseInput(uuid, moduleId);
    const data = parseInput(moduleUpdateSchema, input);
    const supabase = await createClient();
    const { data: rows, error } = await supabase
      .from("course_modules")
      .update({ ...data, ...(data.summary !== undefined ? { summary: data.summary || null } : {}), updated_by: user.id })
      .eq("id", id)
      .eq("portal_id", portalId)
      .select("id");
    if (error) throwWriteError(error, "Could not save the module.");
    if (!rows?.length) throw new AppError("NOT_FOUND", "That module isn't in this classroom.");
  });
}

/** Delete a module. Classes that taught it keep existing; they just lose the link. */
export async function deleteModuleAction(portalId: string, moduleId: string): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const id = parseInput(uuid, moduleId);
    const supabase = await createClient();
    const { data: rows, error } = await supabase.from("course_modules").delete().eq("id", id).eq("portal_id", portalId).select("title");
    if (error) throwWriteError(error, "Could not delete the module.");
    if (!rows?.length) throw new AppError("NOT_FOUND", "That module isn't in this classroom.");
    await appendAudit({ portalId, actorId: user.id, action: "course.module_deleted", entityType: "course_module", entityId: id, metadata: { title: rows[0]!.title } });
  });
}

/** Set the order of modules: the ids in their new order. Ids from elsewhere are ignored. */
export async function reorderModulesAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const { ids } = parseInput(moduleOrderSchema, input);
    const supabase = await createClient();
    const results = await Promise.all(
      ids.map((id, i) => supabase.from("course_modules").update({ position: i + 1 }).eq("id", id).eq("portal_id", portalId))
    );
    for (const { error } of results) if (error) throwWriteError(error, "Could not reorder the modules.");
  });
}

/** Which classes teach this module. Classes from another portal can't be linked (0025 FK). */
export async function setModuleClassesAction(portalId: string, moduleId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const id = parseInput(uuid, moduleId);
    const { class_ids } = parseInput(moduleClassesSchema, input);
    const supabase = await createClient();
    const { data: mod } = await supabase.from("course_modules").select("id").eq("id", id).eq("portal_id", portalId).maybeSingle();
    if (!mod) throw new AppError("NOT_FOUND", "That module isn't in this classroom.");

    const { data: current } = await supabase.from("class_sessions").select("id").eq("portal_id", portalId).eq("module_id", id);
    const keep = new Set(class_ids);
    const unlink = (current ?? []).map((c: { id: string }) => c.id).filter((c) => !keep.has(c));
    if (unlink.length) {
      const { error } = await supabase.from("class_sessions").update({ module_id: null }).in("id", unlink).eq("portal_id", portalId);
      if (error) throwWriteError(error, "Could not update the classes.");
    }
    if (class_ids.length) {
      const { error } = await supabase.from("class_sessions").update({ module_id: id }).in("id", class_ids).eq("portal_id", portalId);
      if (error) throwWriteError(error, "Could not link the classes.");
    }
  });
}

export async function updateCourseIntroAction(portalId: string, input: unknown): Promise<ActionResult> {
  return portalAction(portalId, async () => {
    await assertAdmin(portalId);
    const { intro_md } = parseInput(courseIntroSchema, input);
    // Portals are updated through the service client after the role check, as
    // the other portal settings are.
    const { error } = await createAdminClient().from("portals").update({ course_intro_md: intro_md?.trim() || null }).eq("id", portalId);
    if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0025);
    if (error) throwWriteError(error, "Could not save the introduction.");
  });
}

/**
 * Import an outline from Markdown. "append" adds its modules after the existing
 * ones; "replace" removes the current modules first (classes stay, unlinked).
 */
export async function importCourseAction(
  portalId: string,
  input: unknown
): Promise<ActionResult<{ imported: number; warnings: string[] }>> {
  return portalAction(portalId, async () => {
    const user = await assertAdmin(portalId);
    const data = parseInput(courseImportSchema, input);
    const outline = importCourseMarkdown(data.markdown);
    if (outline.modules.length === 0) {
      throw new AppError("VALIDATION_ERROR", outline.warnings[0] ?? "No modules found in that outline.", { markdown: ["No modules found."] });
    }
    const supabase = await createClient();

    // Existing modules and the last position, read before anything changes.
    const { data: existing, error: readError } = await supabase
      .from("course_modules")
      .select("id, position")
      .eq("portal_id", portalId)
      .returns<{ id: string; position: number }[]>();
    if (missingTable(readError)) throw new AppError("CONFLICT", NEEDS_0025);
    if (readError) throwWriteError(readError, "Could not read the current outline.");
    const base = data.mode === "replace" ? 0 : Math.max(0, ...(existing ?? []).map((m) => m.position));

    // Insert first: if that fails, the current outline is still intact.
    const { error } = await supabase.from("course_modules").insert(
      outline.modules.map((m, i) => ({
        portal_id: portalId,
        created_by: user.id,
        position: base + i + 1,
        title: m.title,
        summary: m.summary,
        body_md: m.body_md,
        outcomes: m.outcomes,
        is_published: true,
      }))
    );
    if (error) throwWriteError(error, "Could not import the outline.");

    if (data.mode === "replace" && existing?.length) {
      const { error: deleteError } = await supabase
        .from("course_modules")
        .delete()
        .in("id", existing.map((m) => m.id))
        .eq("portal_id", portalId);
      if (deleteError) throwWriteError(deleteError, "Imported, but the old modules couldn't be removed. Delete them by hand.");
    }

    if (data.set_intro && (outline.intro || outline.courseTitle)) {
      const intro = [outline.courseTitle ? `# ${outline.courseTitle}` : "", outline.intro].filter(Boolean).join("\n\n");
      await createAdminClient().from("portals").update({ course_intro_md: intro }).eq("id", portalId);
    }
    await appendAudit({ portalId, actorId: user.id, action: "course.imported", entityType: "portal", entityId: portalId, metadata: { modules: outline.modules.length, mode: data.mode } });
    return { imported: outline.modules.length, warnings: outline.warnings };
  });
}
