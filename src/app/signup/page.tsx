import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safeInternalPath } from "@/lib/safe-redirect";
import { AuthDivider, AuthShell } from "@/components/auth/auth-shell";
import { GoogleButton } from "@/components/auth/google-button";
import { getUser } from "@/lib/auth/permissions";
import { getAuthProviders } from "@/lib/auth/providers";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account" };

function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await getUser()) redirect("/me");
  const nextParam = firstParam((await searchParams).next);
  const safe = safeInternalPath(nextParam, "");
  const next = safe || undefined;
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  const { google } = await getAuthProviders();
  const guestHref = next ? `/start?next=${encodeURIComponent(next)}` : "/start";
  return (
    <AuthShell
      title="Create your account"
      subtitle="Start a classroom or join your class."
      footer={
        <>
          Already have an account?{" "}
          <Link href={loginHref} className="font-medium text-primary hover:underline">
            Sign in
          </Link>
          <span className="mt-2 block">
            Just looking?{" "}
            <Link href={guestHref} className="font-medium text-primary hover:underline">
              Try it as a guest
            </Link>
          </span>
        </>
      }
    >
      {google ? (
        <>
          <GoogleButton next={next ?? "/me"} />
          <AuthDivider />
        </>
      ) : null}
      <SignupForm next={next} />
      <p className="mt-4 text-center text-xs text-muted-foreground">
        By creating an account you agree to our{" "}
        <Link href="/privacy" className="font-medium text-primary hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </AuthShell>
  );
}
