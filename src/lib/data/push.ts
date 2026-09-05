import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth/permissions";
import type { NotificationType } from "@/lib/supabase/database.types";
import { isPushConfigured, subscribeDeepLink, subscribeUrl } from "@/lib/push/ntfy";

export type PushChannelView = {
  /** Push isn't configured on this deployment at all. */
  available: boolean;
  /** The person has a channel (they've turned push on at least once). */
  exists: boolean;
  enabled: boolean;
  mutedTypes: NotificationType[];
  /** True once ntfy has accepted at least one message for this channel. */
  verified: boolean;
  /** Where to subscribe. Only ever returned to the channel's own owner. */
  subscribeUrl: string | null;
  deepLink: string | null;
  topic: string | null;
};

const EMPTY: PushChannelView = {
  available: false,
  exists: false,
  enabled: false,
  mutedTypes: [],
  verified: false,
  subscribeUrl: null,
  deepLink: null,
  topic: null,
};

/**
 * The signed-in person's own push channel. RLS restricts the table to
 * `user_id = auth.uid()`, so a topic can never be read for anyone else — which
 * matters, because the topic is the credential that receives their notifications.
 */
export async function getMyPushChannel(): Promise<PushChannelView> {
  const available = isPushConfigured();
  const user = await getUser();
  if (!user) return { ...EMPTY, available };

  const supabase = await createClient();
  const { data } = await supabase
    .from("push_channels")
    .select("topic, enabled, muted_types, verified_at")
    .eq("user_id", user.id)
    .maybeSingle<{
      topic: string;
      enabled: boolean;
      muted_types: NotificationType[] | null;
      verified_at: string | null;
    }>();

  if (!data) return { ...EMPTY, available };
  return {
    available,
    exists: true,
    enabled: data.enabled,
    mutedTypes: data.muted_types ?? [],
    verified: !!data.verified_at,
    subscribeUrl: subscribeUrl(data.topic),
    deepLink: subscribeDeepLink(data.topic),
    topic: data.topic,
  };
}
