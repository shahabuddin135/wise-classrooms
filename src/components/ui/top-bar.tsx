import Link from "next/link";
import { LayoutGrid } from "@/components/icons";
import { getUser } from "@/lib/auth/permissions";
import { isSuperAdmin } from "@/lib/auth/superadmin";
import { getMyProfile } from "@/lib/data/profile";
import { getNotificationFeed } from "@/lib/data/notifications";
import { AppBar } from "./app-bar";
import { AccountMenu } from "./account-menu";
import { Button } from "./button";
import { PresenceBeacon } from "@/components/presence-beacon";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { ThemeToggle } from "./theme-toggle";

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
  // Both reads are request-cached and independent, so run them together.
  const [user, profile] = await Promise.all([getUser(), getMyProfile()]);
  const displayName = profile?.displayName ?? "";
  const avatarPath = profile?.avatarPath ?? null;

  const feed = user ? await getNotificationFeed() : null;

  return (
    <AppBar
      brandHref={brandHref}
      wide={wide}
      right={
        <>
          {right}
          {user ? (
            <>
              <PresenceBeacon />
              <ThemeToggle className="hidden sm:inline-flex" />
              <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex">
                <Link href="/me"><LayoutGrid className="h-4 w-4" /> My classrooms</Link>
              </Button>
              {feed ? <NotificationBell items={feed.items} unreadCount={feed.unreadCount} /> : null}
              <AccountMenu displayName={displayName} email={user.email ?? ""} avatarPath={avatarPath} isDeveloper={isSuperAdmin(user)} />
            </>
          ) : (
            <>
              <ThemeToggle className="hidden sm:inline-flex" />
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
  );
}
