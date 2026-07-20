"use server";

import { actionGuard, type ActionResult } from "@/lib/errors";
import { requireSuperAdmin } from "@/lib/auth/superadmin";
import { getLiveActiveCounts, type LiveActiveCounts } from "@/lib/data/developer";

/** Poll target for the live active-user indicator. Superadmin-only. */
export async function getLiveCountsAction(): Promise<ActionResult<LiveActiveCounts>> {
  return actionGuard(async () => {
    await requireSuperAdmin();
    return getLiveActiveCounts();
  });
}
