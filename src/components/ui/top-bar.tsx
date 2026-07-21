import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { getUser } from "@/lib/auth/permissions";
import { isSuperAdmin } from "@/lib/auth/superadmin";
import { createClient } from "@/lib/supabase/server";
import { getNotificationAlerts } from "@/lib/data/notifications";
import { AppBar } from "./app-bar";
import { AccountMenu } from "./account-menu";
import { Button } from "./button";
import { PresenceBeacon } from "@/components/presence-beacon";
import { NotificationAlerts } from "@/components/notifications/notification-alerts";

/** App bar with the account menu (or sign-in) resolved server-side. */
export async function TopBar({
  right,
  brandHref = "/",
  wide = false,
}: {
  right?: React.ReactNode;
  brandHref?: string;
  wide?: boolean;
}) {
  const user = await getUser();
  let displayName = user?.email?.split("@")[0] ?? "";
  let avatarPath: string | null = null;
  if (user) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle<{ display_name: string; avatar_url: string | null }>();
    if (data?.display_name) displayName = data.display_name;
    avatarPath = data?.avatar_url ?? null;
  }

  const alerts = user ? await getNotificationAlerts() : null;

  return (
    <>
    <AppBar
      brandHref={brandHref}
      wide={wide}
      right={
        <>
          {right}
          {user ? (
            <>
              <PresenceBeacon />
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link href="/me"><LayoutGrid className="h-4 w-4" /> My classrooms</Link>
              </Button>
              <AccountMenu displayName={displayName} email={user.email ?? ""} avatarPath={avatarPath} isDeveloper={isSuperAdmin(user)} />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/signup">Get started</Link>
              </Button>
            </>
          )}
        </>
      }
    />
    {alerts ? <NotificationAlerts items={alerts.items} unreadCount={alerts.unreadCount} /> : null}
    </>
  );
}
