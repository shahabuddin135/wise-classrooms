import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth/permissions";

export type MyProfile = {
  id: string;
  email: string;
  displayName: string;
  username: string | null;
  avatarPath: string | null;
  /** A guest (anonymous) account that hasn't been saved yet (MEMORY D46). */
  isGuest: boolean;
};

/**
 * The signed-in person's own profile, once per request.
 *
 * The header, the portal page and the settings pages each used to query
 * `profiles` for the same row. Sharing one request-cached read keeps them
 * consistent and removes the duplicate round-trips.
 */
export const getMyProfile = cache(async (): Promise<MyProfile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("display_name, username, avatar_url")
    .eq("id", user.id)
    .maybeSingle<{ display_name: string; username: string | null; avatar_url: string | null }>();
  const email = user.email ?? "";
  return {
    id: user.id,
    email,
    displayName: data?.display_name || email.split("@")[0] || "You",
    username: data?.username ?? null,
    avatarPath: data?.avatar_url ?? null,
    isGuest: user.is_anonymous === true,
  };
});
