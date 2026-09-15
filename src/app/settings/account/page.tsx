import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, KeyRound, Mail, ShieldCheck } from "@/components/icons";
import { getUser } from "@/lib/auth/permissions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DeleteAccount } from "./delete-account";

export const metadata: Metadata = { title: "Account · Settings" };

export default async function AccountSettingsPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/settings/account");
  const email = user.email ?? "";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Sign-in</CardTitle>
          <CardDescription>How you get into Wise Classrooms.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3 rounded-md border p-3">
            <Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{email}</p>
              <p className="text-muted-foreground">Your sign-in address</p>
            </div>
            {user.email_confirmed_at ? (
              <Chip tone="success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Verified
              </Chip>
            ) : (
              <Chip tone="warning">Unverified</Chip>
            )}
          </div>

          <Link
            href="/forgot-password"
            className="flex items-center gap-3 rounded-md border p-3 transition-colors hover:bg-muted/60"
          >
            <KeyRound className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium">Change password</p>
              <p className="text-muted-foreground">We&apos;ll email you a reset link</p>
            </div>
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
            Your data
          </CardTitle>
          <CardDescription>
            Classes only ever show your display name — never your email address. Teachers
            see your submissions and progress in their own class, and nothing from any other.
          </CardDescription>
        </CardHeader>
      </Card>

      <DeleteAccount email={email} />
    </div>
  );
}
