import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safeInternalPath } from "@/lib/safe-redirect";
import { AuthDivider, AuthShell, FormError } from "@/components/auth/auth-shell";
import { GoogleButton } from "@/components/auth/google-button";
import { getUser } from "@/lib/auth/permissions";
import { getAuthProviders } from "@/lib/auth/providers";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const ERROR_MESSAGES: Record<string, string> = {
  verify: "That verification link didn't work. Try signing in or resend the email.",
  oauth: "Google sign-in didn't complete. Please try again.",
  reauth: "That was a different Google account, so you've been signed out. Sign in again to continue.",
};

function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await getUser()) redirect("/me");
  const params = await searchParams;
  const nextParam = firstParam(params.next);
  const next = safeInternalPath(nextParam, "/me");
  const errorKey = firstParam(params.error);
  const signupHref = next !== "/me" ? `/signup?next=${encodeURIComponent(next)}` : "/signup";
  const { google } = await getAuthProviders();
  // A class link or an invite brought them here: a guest can go straight on.
  const guestHref = next !== "/me" ? `/start?intent=learn&next=${encodeURIComponent(next)}` : "/start";

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your classrooms."
      footer={
        <>
          New here?{" "}
          <Link href={signupHref} className="font-medium text-primary hover:underline">
            Create an account
          </Link>{" "}
          or{" "}
          <Link href={guestHref} className="font-medium text-primary hover:underline">
            continue as a guest
          </Link>
        </>
      }
    >
      {errorKey ? <FormError message={ERROR_MESSAGES[errorKey] ?? "Something went wrong."} /> : null}
      {google ? (
        <>
          <GoogleButton next={next} />
          <AuthDivider />
        </>
      ) : null}
      <LoginForm next={next} />
    </AuthShell>
  );
}
