import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, KeyRound, Mail, ShieldCheck } from "@/components/icons";
import { getUser } from "@/lib/auth/permissions";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { DeleteAccount } from "./delete-account";

export const metadata: Metadata = { title: "Account · Settings" };

export default async function AccountSettingsPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/settings/account");
  const email = user.email ?? "";

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings" }, { label: "Account" }]}
        title="Account & security"
        description="How you sign in, and what happens to your data."
        icon={KeyRound}
        tone="tone-brand"
      />
      <div className="space-y-4">
        <Panel title="Sign-in" bodyClassName="p-0" tone="tone-brand" icon={KeyRound}>
          <ul className="divide-y">
            <li className="flex items-center gap-3 px-4 py-3">
              <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{email}</p>
                <p className="text-[12px] text-muted-foreground">Your sign-in address</p>
              </div>
              {user.email_confirmed_at ? (
                <Badge variant="outline" className="text-success">Verified</Badge>
              ) : (
                <Badge variant="outline" className="text-warning">Unverified</Badge>
              )}
            </li>
            <li>
              <Link href="/forgot-password" className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/60">
                <KeyRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Change password</p>
                  <p className="text-[12px] text-muted-foreground">We&apos;ll email you a reset link</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          </ul>
        </Panel>

        <Panel title="Your data" tone="tone-brand" icon={ShieldCheck}>
          <div className="flex gap-3 text-[13px] text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-tone" aria-hidden />
            <p>
              Classes only ever show your display name, never your email address. Teachers see your submissions and
              progress in their own class, and nothing from any other.
            </p>
          </div>
        </Panel>

        <div>
          <h2 className="mb-2 mt-8 text-sm font-semibold text-danger">Danger zone</h2>
          <DeleteAccount email={email} />
        </div>
      </div>
    </>
  );
}
