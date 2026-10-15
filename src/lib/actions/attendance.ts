"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AppError, type ActionResult } from "@/lib/errors";
import { portalAction, throwWriteError, revalidatePortalById } from "./portal-action";
import { parseInput, uuid } from "@/lib/validation";
import { requireRole, requireUser } from "@/lib/auth/permissions";
import { appendAudit } from "@/lib/audit";
import type { AttendanceStatus } from "@/lib/supabase/database.types";

/**
 * Attendance (migration 0029).
 *
 * Nothing here decides who was present: both actions call a database function
 * that owns the rules — the check-in window, who may mark whom, and the XP.
 * A student calling this API by hand gets the same answer as one tapping the
 * button, which is the point of keeping it in the database.
 */

const NEEDS_0029 = "Attendance needs database migration 0029. Apply it, then try again.";
const missingTable = (e: { code?: string } | null) =>
  e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST202" || e?.code === "42703";

const statusEnum = z.enum(["present", "late", "absent", "excused"]);
const marksSchema = z
  .array(z.object({ user_id: uuid, status: statusEnum, note: z.string().trim().max(300).optional() }))
  .min(1)
  .max(300);

/** The student's own "I'm here", while the class is on. */
export async function checkInAction(portalId: string, classId: string): Promise<ActionResult<{ status: AttendanceStatus }>> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["student", "admin", "owner"]);
    const id = parseInput(uuid, classId);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("attendance_check_in", { p_class: id });
    if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0029);
    if (error) {
      const m = String(error.message ?? "");
      if (m.includes("TOO_EARLY")) throw new AppError("CONFLICT", "This class hasn't started yet. The button opens 15 minutes before.");
      if (m.includes("TOO_LATE")) throw new AppError("CONFLICT", "This class is over. Ask your teacher to mark you.");
      if (m.includes("CLASS_CANCELLED")) throw new AppError("CONFLICT", "This class was cancelled.");
      if (m.includes("NOT_MEMBER")) throw new AppError("FORBIDDEN", "Join the class first.");
      if (m.includes("NOT_FOUND")) throw new AppError("NOT_FOUND", "That class isn't available.");
      throwWriteError(error, "Could not check you in.");
    }
    return { status: (data as { status: AttendanceStatus } | null)?.status ?? "present" };
  });
}

/** The teacher's register: any number of students in one call. */
export async function markAttendanceAction(portalId: string, classId: string, marks: unknown): Promise<ActionResult<{ marked: number }>> {
  return portalAction(portalId, async () => {
    await requireRole(portalId, ["admin", "owner"]);
    const user = await requireUser();
    const id = parseInput(uuid, classId);
    const list = parseInput(marksSchema, marks);

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("attendance_mark_many", { p_class: id, p_marks: list });
    if (missingTable(error)) throw new AppError("CONFLICT", NEEDS_0029);
    if (error) {
      const m = String(error.message ?? "");
      if (m.includes("FORBIDDEN")) throw new AppError("FORBIDDEN", "Only a teacher of this classroom can take the register.");
      if (m.includes("NOT_MEMBER")) throw new AppError("VALIDATION_ERROR", "One of those students isn't in this classroom any more.");
      if (m.includes("NOT_FOUND")) throw new AppError("NOT_FOUND", "That class isn't available.");
      throwWriteError(error, "Could not save the register.");
    }

    await appendAudit({
      portalId,
      actorId: user.id,
      action: "attendance.marked",
      entityType: "class_session",
      entityId: id,
      metadata: { marked: list.length },
    });
    await revalidatePortalById(portalId);
    return { marked: typeof data === "number" ? data : list.length };
  });
}
