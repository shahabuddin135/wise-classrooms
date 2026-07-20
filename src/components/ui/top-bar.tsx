import Link from "next/link";
import { getUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { AppBar } from "./app-bar";
import { AccountMenu } from "./account-menu";
import { Button } from "./button";

/** App bar with the account menu (or sign-in) resolved server-side. */
export async function TopBar({
  right,
  brandHref = "/",
}: {
  right?: React.ReactNode;
  brandHref?: string;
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

  return (
    <AppBar
      brandHref={brandHref}
      right={
        <>
          {right}
          {user ? (
            <AccountMenu displayName={displayName} email={user.email ?? ""} avatarPath={avatarPath} />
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
  );
}
