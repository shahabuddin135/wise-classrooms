"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { AppError, actionGuard, type ActionResult } from "@/lib/errors";
import { parseInput, pushPrefsSchema } from "@/lib/validation";
import type { Database } from "@/lib/supabase/database.types";
import { requireUser } from "@/lib/auth/permissions";
import { rateLimitByUser } from "@/lib/rate-limit";
import {
  absoluteUrl,
  generateTopic,
  isPushConfigured,
  publishToTopic,
  subscribeDeepLink,
  subscribeUrl,
} from "@/lib/push/ntfy";

/**
 * Push channel management.
 *
 * The ntfy topic is the credential that receives someone's notifications, so it
 * is generated here with a CSPRNG and written with the admin client — there is
 * deliberately no client INSERT policy on `push_channels`. A user can enable,
 * mute, rotate, or delete their own channel; they can never name it, and they
 * can never see anyone else's.
 */

export type PushChannelResult = {
  topic: string;
  subscribeUrl: string;
  deepLink: string;
  enabled: boolean;
};

function unavailable(): never {
  throw new AppError("SERVER_ERROR", "Push notifications aren't set up on this server yet.");
}

/**
 * Turn push on. Creates the channel with a fresh random topic the first time,
 * and re-enables an existing one afterwards (keeping the same topic so the
 * person doesn't have to re-subscribe in their ntfy app).
 */
export async function enablePushAction(): Promise<ActionResult<PushChannelResult>> {
  return actionGuard(async () => {
    const user = await requireUser();
    if (!isPushConfigured()) unavailable();
    await rateLimitByUser("push_enable", user.id, 20, 3600);

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("push_channels")
      .select("topic")
      .eq("user_id", user.id)
      .maybeSingle<{ topic: string }>();

    let topic = existing?.topic ?? null;
    if (!topic) {
      topic = generateTopic();
      const { error } = await admin
        .from("push_channels")
        .insert({ user_id: user.id, topic, enabled: true });
      if (error) throw new AppError("SERVER_ERROR", "Could not set up push notifications.");
    } else {
      const { error } = await admin
        .from("push_channels")
        .update({ enabled: true })
        .eq("user_id", user.id);
      if (error) throw new AppError("SERVER_ERROR", "Could not turn push notifications on.");
    }

    return {
      topic,
      subscribeUrl: subscribeUrl(topic),
      deepLink: subscribeDeepLink(topic),
      enabled: true,
    };
  });
}

/** Turn push off without losing the channel (and without re-subscribing later). */
export async function disablePushAction(): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    const supabase = await createClient();
    const { error } = await supabase
      .from("push_channels")
      .update({ enabled: false })
      .eq("user_id", user.id);
    if (error) throw new AppError("SERVER_ERROR", "Could not turn push notifications off.");
  });
}

/** Update which kinds of notification are allowed to reach the phone. */
export async function updatePushPrefsAction(input: unknown): Promise<ActionResult> {
  return actionGuard(async () => {
    const user = await requireUser();
    const data = parseInput(pushPrefsSchema, input);
    const supabase = await createClient();

    const patch: Database["public"]["Tables"]["push_channels"]["Update"] = {};
    if (data.enabled !== undefined) patch.enabled = data.enabled;
    if (data.muted_types !== undefined) patch.muted_types = data.muted_types;
    if (Object.keys(patch).length === 0) return;

    const { error } = await supabase.from("push_channels").update(patch).eq("user_id", user.id);
    if (error) throw new AppError("SERVER_ERROR", "Could not save your notification settings.");
  });
}

/**
 * Issue a brand-new topic. The old one keeps receiving nothing, which is the
 * point: this is the "I shared my subscribe link by accident" escape hatch.
 */
export async function rotatePushTopicAction(): Promise<ActionResult<PushChannelResult>> {
  return actionGuard(async () => {
    const user = await requireUser();
    if (!isPushConfigured()) unavailable();
    await rateLimitByUser("push_rotate", user.id, 10, 3600);

    const topic = generateTopic();
    const admin = createAdminClient();
    const { error } = await admin
      .from("push_channels")
      .upsert(
        { user_id: user.id, topic, enabled: true, verified_at: null },
        { onConflict: "user_id" }
      );
    if (error) throw new AppError("SERVER_ERROR", "Could not create a new push address.");

    return { topic, subscribeUrl: subscribeUrl(topic), deepLink: subscribeDeepLink(topic), enabled: true };
  });
}

/** Send a test push so the person can confirm it actually reaches their phone. */
export async function sendTestPushAction(): Promise<ActionResult<{ delivered: boolean }>> {
  return actionGuard(async () => {
    const user = await requireUser();
    await rateLimitByUser("push_test", user.id, 10, 600);

    const supabase = await createClient();
    const { data } = await supabase
      .from("push_channels")
      .select("topic, enabled")
      .eq("user_id", user.id)
      .maybeSingle<{ topic: string; enabled: boolean }>();

    if (!data) throw new AppError("NOT_FOUND", "Turn on push notifications first.");
    if (!data.enabled) throw new AppError("CONFLICT", "Push notifications are switched off.");

    const delivered = await publishToTopic(data.topic, {
      title: "Wise Classrooms",
      body: "Push notifications are working. You'll hear about classes, assignments and reviews here.",
      url: absoluteUrl("/me"),
      priority: "default",
      tags: ["wave"],
    });

    if (delivered) {
      const admin = createAdminClient();
      await admin
        .from("push_channels")
        .update({ verified_at: new Date().toISOString() })
        .eq("user_id", user.id);
    }
    return { delivered };
  });
}
