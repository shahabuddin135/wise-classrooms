import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ChevronRight, KeyRound, Mail, Save, ShieldCheck } from "@/components/icons";
import { getUser, isGuest } from "@/lib/auth/permissions";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Panel } from "@/components/shell/page-header";
import { DeleteAccount } from "./delete-account";
import { SaveAccountForm, SetPasswordForm } from "./save-account";

export const metadata: Metadata = { title: "Account · Settings" };

/** A saved guest may choose a password here for an hour after confirming. */
const PASSWORD_WINDOW_MS = 60 * 60 * 1000;

export default async function AccountSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getUser();
  if (!user) redirect("/login?next=/settings/account");
  const email = user.email ?? "";
  const guest = isGuest(user);
  const justSaved =
    !guest &&
    (await searchParams).saved === "1" &&
    !!user.email_confirmed_at &&
    Date.now() - Date.parse(user.email_confirmed_at) < PASSWORD_WINDOW_MS;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Settings" }, { label: "Account" }]}
        title="Account & security"
        description={guest ? "Keep what you've made by saving this account." : "How you sign in, and what happens to your data."}
        icon={KeyRound}
        tone="tone-brand"
      />
      <div className="space-y-4">
        {guest ? (
          <Panel title="Save your account" tone="tone-warning" icon={Save}>
            <div className="space-y-4">
              <p className="text-[13px] text-muted-foreground">
                You&apos;re using a guest account. It lives in this browser only: if you sign out, clear your
                browser or change phones, it&apos;s gone. Add your email and everything stays exactly where it is,
                your classrooms, your work and your XP.
              </p>
              <SaveAccountForm />
            </div>
          </Panel>
        ) : null}

        {justSaved ? (
          <Panel title="Your account is saved" tone="tone-success" icon={CheckCircle2}>
            <div className="space-y-4">
              <p className="text-[13px] text-muted-foreground">
                Everything you made as a guest is still here. Choose a password so you can sign in on another device.
              </p>
              <SetPasswordForm />
            </div>
          </Panel>
        ) : null}

        {guest ? null : (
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
        )}

        <Panel title="Your data" tone="tone-brand" icon={ShieldCheck}>
          <div className="flex gap-3 text-[13px] text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-tone" aria-hidden />
            <p>
              Classes only ever show your display name, never your email address. Teachers see your submissions and
              progress in their own class, and nothing from any other.
              {guest
                ? " A guest account nobody has used for 30 days may be removed, unless it is part of a saved teacher's class."
                : null}
            </p>
          </div>
        </Panel>

        {guest ? null : (
          <div>
            <h2 className="mb-2 mt-8 text-sm font-semibold text-danger">Danger zone</h2>
            <DeleteAccount email={email} />
          </div>
        )}
      </div>
    </>
  );
}
