import "server-only";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";

/**
 * Helpers shared by the portal mutation actions.
 *
 * NOT a "use server" module, on purpose: every export of a "use server" file is
 * a callable endpoint, and these are internal plumbing — they must never be
 * reachable from a browser.
 */

/**
 * Refresh every page of one portal after a change.
 *
 * Revalidating inside the action means Next.js returns the updated page in the
 * same response as the action result. The old pattern — the client calling
 * router.refresh() afterwards — paid for a second full round-trip and blocked
 * the UI until both finished.
 */
export async function revalidatePortalById(portalId: string): Promise<void> {
  try {
    const { data } = await createAdminClient()
      .from("portals")
      .select("slug")
      .eq("id", portalId)
      .maybeSingle<{ slug: string }>();
    if (data?.slug) revalidatePath(`/p/${data.slug}`, "layout");
  } catch {
    /* a stale page is recoverable; failing the action over it is not */
  }
}

/** actionGuard, plus a portal-wide revalidation when the action succeeds. */
export async function portalAction<T>(portalId: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  const result = await actionGuard(fn);
  if (result.ok) await revalidatePortalById(portalId);
  return result;
}

type DbError = { code?: string; message?: string } | null | undefined;

/**
 * Turn a failed write into the right AppError.
 *
 * 23503 on the class foreign key means the chosen class isn't in this portal
 * (migration 0021 makes that impossible to write), which is the user picking a
 * stale option rather than a server fault — so it becomes a field error.
 */
export function throwWriteError(error: DbError, fallback = "Could not save the change."): never {
  if (error?.code === "23503" && /class_session/i.test(error.message ?? "")) {
    throw new AppError("VALIDATION_ERROR", "That class isn't part of this classroom.", {
      class_session_id: ["Pick a class from this classroom."],
    });
  }
  throw new AppError("SERVER_ERROR", fallback);
}
