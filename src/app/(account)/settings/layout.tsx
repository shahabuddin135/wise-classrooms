import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth/permissions";
import { SettingsNav } from "./settings-nav";

export const metadata: Metadata = { title: "Settings" };

/**
 * Account settings: one route per section.
 *
 * Splitting settings across real routes (rather than stacking every card onto
 * one page) is what keeps destructive actions out of arm's reach — deleting an
 * account takes a deliberate trip to its own page. The sections live in the
 * sidebar; the tab strip here is for phones, where the sidebar is a sheet.
 */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login?next=/settings/profile");

  return (
    <div className="mx-auto max-w-3xl">
      <SettingsNav />
      {children}
    </div>
  );
}
