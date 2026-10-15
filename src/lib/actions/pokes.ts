"use server";

import { createClient } from "@/lib/supabase/server";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { parseInput, uuid } from "@/lib/validation";
import { requireParticipant } from "@/lib/auth/permissions";
import { rateLimitByUser } from "@/lib/rate-limit";

/** Poke a teacher of a portal. Returns the teacher's new poke total there. */
export async function pokeTeacherAction(
  portalId: unknown,
  teacherId: unknown
): Promise<ActionResult<{ pokes: number }>> {
  // No page revalidation: the board updates its own count from the result, and
  // re-rendering the whole class on every poke would be wasted work.
  return actionGuard(async () => {
    const user = await requireParticipant();
    await rateLimitByUser("poke", user.id, 120, 3600); // fun, but not a firehose
    const p = parseInput(uuid, portalId);
    const t = parseInput(uuid, teacherId);

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("poke_teacher", { p_portal: p, p_teacher: t });
    if (error) {
      const m = error.message;
      if (/SELF_POKE/.test(m)) throw new AppError("CONFLICT", "You can't poke yourself!");
      if (/TEACHERS_CANT_POKE/.test(m)) throw new AppError("FORBIDDEN", "Only students can poke teachers.");
      if (/NOT_MEMBER/.test(m)) throw new AppError("FORBIDDEN", "Join the class to poke your teacher.");
      if (/NOT_TEACHER/.test(m)) throw new AppError("NOT_FOUND", "That person isn't a teacher here.");
      throw new AppError("SERVER_ERROR", "Could not poke right now. Try again.");
    }
    // A poke deliberately sends no notification. It is a light-hearted counter
    // on the board, and the teacher sees their own total there; turning it into
    // a bell entry made the bell less worth reading. Removed on request.
    return { pokes: typeof data === "number" ? data : Number(data ?? 0) };
  });
}
