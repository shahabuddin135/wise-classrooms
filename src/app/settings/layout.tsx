import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth/permissions";
import { TopBar } from "@/components/ui/top-bar";
import { SiteFooter } from "@/components/ui/site-footer";
import { SettingsNav } from "./settings-nav";

export const metadata: Metadata = { title: "Settings" };

/**
 * Account settings shell: a persistent section rail beside the content.
 *
 * Splitting settings across real routes (rather than stacking every card onto
 * one page) is what keeps destructive actions out of arm's reach — deleting an
 * account now takes a deliberate trip to its own page, instead of sitting one
 * scroll below the class list.
 */
export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  if (!user) redirect("/login?next=/settings/profile");

  return (
    <>
      <TopBar brandHref="/me" />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <header className="mb-5">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Settings</h1>
          <p className="text-muted-foreground">Your profile, appearance, and account.</p>
        </header>

        <div className="md:grid md:grid-cols-[200px_minmax(0,1fr)] md:gap-8">
          <SettingsNav />
          <div className="min-w-0">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
