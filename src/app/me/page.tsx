import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, Plus, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth/permissions";
import { listMyPortals } from "@/lib/data/portals";
import { getMyPushChannel } from "@/lib/data/push";
import { publicAssetUrl } from "@/lib/storage-url";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/ui/top-bar";
import { SiteFooter } from "@/components/ui/site-footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { ProfileCard } from "./profile-card";
import { JoinClass } from "./join-class";
import { DangerZone } from "./danger";
import { PushSettings } from "@/components/notifications/push-settings";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/me");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, username, avatar_url")
    .eq("id", user.id)
    .maybeSingle<{ display_name: string; username: string | null; avatar_url: string | null }>();

  const [myPortals, pushChannel] = await Promise.all([listMyPortals(), getMyPushChannel()]);

  return (
    <>
      <TopBar />
      <main className="mx-auto grid max-w-4xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-2">
        <div className="space-y-6 lg:col-span-2">
          <ProfileCard
            userId={user.id}
            displayName={profile?.display_name ?? user.email?.split("@")[0] ?? "You"}
            username={profile?.username ?? null}
            email={user.email ?? ""}
            verified={!!user.email_confirmed_at}
            avatarPath={profile?.avatar_url ?? null}
          />
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Your classrooms</CardTitle>
            <Button asChild size="sm">
              <Link href="/portals/new"><Plus className="h-4 w-4" /> New</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {myPortals.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                You haven&apos;t joined or created any classrooms yet.
              </p>
            ) : (
              <ul className="space-y-1">
                {myPortals.map(({ portal, role }) => (
                  <li key={portal.id}>
                    <Link
                      href={`/p/${portal.slug}`}
                      aria-label={`Open ${portal.name}`}
                      className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-soft text-primary" aria-hidden>
                        {portal.icon_path ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={publicAssetUrl(portal.icon_path)!} alt="" className="h-full w-full object-cover" />
                        ) : portal.icon ? (
                          <span className="text-lg leading-none">{portal.icon}</span>
                        ) : (
                          <BookOpen className="h-4 w-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium transition-colors group-hover:text-primary">
                        {portal.name}
                      </span>
                      <Chip tone={role === "owner" ? "success" : role === "admin" ? "primary" : "neutral"} className="capitalize">
                        {role}
                      </Chip>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <JoinClass />

        <div className="lg:col-span-2">
          <PushSettings channel={pushChannel} />
        </div>

        <div className="lg:col-span-2">
          <DangerZone />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
