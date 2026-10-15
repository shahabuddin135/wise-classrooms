import Link from "next/link";
import { getUser } from "@/lib/auth/permissions";
import { isSuperAdmin } from "@/lib/auth/superadmin";
import { getMyProfile } from "@/lib/data/profile";
import { getNotificationFeed } from "@/lib/data/notifications";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { AccountMenu } from "@/components/ui/account-menu";
import { PresenceBeacon } from "@/components/presence-beacon";

/**
 * The slim bar above every signed-in page: sidebar toggle on the left; theme,
 * notifications and account on the right. `center` is where page-wide tools
 * (search) sit. Deliberately free of page titles — those belong to each page's
 * own header, next to its breadcrumbs.
 */
export async function AppTopbar({ center, signInNext }: { center?: React.ReactNode; signInNext?: string }) {
  const [user, profile] = await Promise.all([getUser(), getMyProfile()]);
  const feed = user ? await getNotificationFeed() : null;
  const loginHref = signInNext ? `/login?next=${encodeURIComponent(signInNext)}` : "/login";

  return (
    <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md sm:px-4">
      <SidebarTrigger className="-ml-1 text-muted-foreground" />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
      <div className="min-w-0 flex-1">{center}</div>
      <div className="flex items-center gap-1.5">
        <ThemeToggle className="hidden sm:inline-flex" />
        {user && profile ? (
          <>
            <PresenceBeacon />
            {feed ? <NotificationBell items={feed.items} unreadCount={feed.unreadCount} /> : null}
            <AccountMenu
              displayName={profile.displayName}
              email={profile.email}
              avatarPath={profile.avatarPath}
              isDeveloper={isSuperAdmin(user)}
            />
          </>
        ) : (
          <>
            <Button asChild variant="ghost" size="sm">
              <Link href={loginHref}>Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">Get started</Link>
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
