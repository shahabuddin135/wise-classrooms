import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safeInternalPath } from "@/lib/safe-redirect";
import { AuthShell, FormError } from "@/components/auth/auth-shell";
import { getUser } from "@/lib/auth/permissions";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const ERROR_MESSAGES: Record<string, string> = {
  verify: "That verification link didn't work. Try signing in or resend the email.",
  oauth: "Google sign-in didn't complete. Please try again.",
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

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your classrooms."
      footer={
        <>
          New here?{" "}
          <Link href={signupHref} className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {errorKey ? <FormError message={ERROR_MESSAGES[errorKey] ?? "Something went wrong."} /> : null}
      <LoginForm next={next} />
    </AuthShell>
  );
}
