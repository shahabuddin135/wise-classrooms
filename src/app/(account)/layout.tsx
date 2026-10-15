import { cookies } from "next/headers";
import { getUser } from "@/lib/auth/permissions";
import { isSuperAdmin } from "@/lib/auth/superadmin";
import { listMyPortals } from "@/lib/data/portals";
import { publicAssetUrl } from "@/lib/storage-url";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AccountSidebar } from "@/components/shell/account-sidebar";
import { AppTopbar } from "@/components/shell/app-topbar";

/**
 * Shell for the pages that sit above any one classroom: the classroom list,
 * settings, creating a classroom, the developer console.
 *
 * Signed-out visitors aren't redirected here — each page does that itself, with
 * the right `next` for where they were going (a layout can't see the path).
 */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const [user, cookieStore] = await Promise.all([getUser(), cookies()]);
  const mine = user ? await listMyPortals() : [];
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AccountSidebar
        isDeveloper={isSuperAdmin(user)}
        myPortals={mine.map(({ portal: p }) => ({
          slug: p.slug,
          name: p.name,
          iconUrl: p.icon_path ? publicAssetUrl(p.icon_path) : null,
          emoji: p.icon,
        }))}
      />
      <SidebarInset className="min-w-0">
        <AppTopbar />
        <main id="account-main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
