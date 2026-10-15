"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  LayoutGrid,
  Palette,
  Plus,
  ShieldCheck,
  Terminal,
  User,
  type AppIcon,
} from "@/components/icons";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { PortalMark, type SidebarPortal } from "@/components/shell/portal-sidebar";
import { portalHref } from "@/lib/portal-nav";
import { NAV_TONE_CLASSES, personTone } from "@/lib/ui/tones";
import { BRAND } from "@/lib/brand";

type NavItem = { href: string; label: string; Icon: AppIcon; tone: string; exact?: boolean };

const WORKSPACE: NavItem[] = [
  { href: "/me", label: "Classrooms", Icon: LayoutGrid, tone: "tone-brand", exact: true },
  { href: "/classrooms/new", label: "Create a classroom", Icon: Plus, tone: "tone-brand", exact: true },
];

const ACCOUNT: NavItem[] = [
  { href: "/settings/profile", label: "Profile", Icon: User, tone: "tone-brand" },
  { href: "/settings/appearance", label: "Appearance", Icon: Palette, tone: "tone-brand" },
  { href: "/settings/notifications", label: "Notifications", Icon: Bell, tone: "tone-brand" },
  { href: "/settings/account", label: "Account & security", Icon: ShieldCheck, tone: "tone-brand" },
];

/**
 * Navigation for everything outside a single classroom: the classroom list,
 * account settings and (for developer accounts) the console. Same rail as inside
 * a portal, so moving between the two never changes where things are.
 */
export function AccountSidebar({ myPortals, isDeveloper }: { myPortals: SidebarPortal[]; isDeveloper: boolean }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const onNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };
  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));

  const group = (label: string, items: NavItem[]) => (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.href} className={item.tone}>
              <SidebarMenuButton asChild isActive={isActive(item)} tooltip={item.label} className={NAV_TONE_CLASSES}>
                <Link href={item.href} onClick={onNavigate} aria-current={isActive(item) ? "page" : undefined}>
                  <item.Icon aria-hidden />
                  <span>{item.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip={BRAND.name}>
              <Link href="/me" onClick={onNavigate}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-[13px] font-bold text-primary-foreground">
                  W
                </span>
                <span className="grid min-w-0 flex-1 text-left leading-tight">
                  <span className="truncate font-semibold">{BRAND.name}</span>
                  <span className="truncate text-[11px] text-muted-foreground">Your workspace</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {group("Workspace", WORKSPACE)}

        {myPortals.length > 0 ? (
          <SidebarGroup>
            <SidebarGroupLabel>Your classrooms</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {myPortals.map((p) => (
                  <SidebarMenuItem key={p.slug} className={personTone(p.slug)}>
                    <SidebarMenuButton asChild tooltip={p.name} className="hover:bg-tone-soft/60">
                      <Link href={portalHref(p.slug)} onClick={onNavigate}>
                        <PortalMark portal={p} className="size-5 rounded" />
                        <span>{p.name}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        {group("Account", ACCOUNT)}

        {isDeveloper ? group("Platform", [{ href: "/developer", label: "Developer console", Icon: Terminal, tone: "tone-brand" }]) : null}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
