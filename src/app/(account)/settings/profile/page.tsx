import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth/permissions";
import { ProfileCard } from "@/app/(account)/me/profile-card";
import { PageHeader } from "@/components/shell/page-header";
import { User } from "@/components/icons";

export const metadata: Metadata = { title: "Profile · Settings" };

export default async function ProfileSettingsPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/settings/profile");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, username, avatar_url")
    .eq("id", user.id)
    .maybeSingle<{ display_name: string; username: string | null; avatar_url: string | null }>();

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings" }, { label: "Profile" }]}
        title="Profile"
        description="How you appear in your classes."
        icon={User}
        tone="tone-brand"
      />
      <ProfileCard
        userId={user.id}
        displayName={profile?.display_name ?? user.email?.split("@")[0] ?? "You"}
        username={profile?.username ?? null}
        email={user.email ?? ""}
        verified={!!user.email_confirmed_at}
        avatarPath={profile?.avatar_url ?? null}
      />
    </>
  );
}
