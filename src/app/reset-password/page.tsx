import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Set a new password" };

/**
 * Reached via the email recovery link (→ /auth/confirm establishes a recovery
 * session → redirects here). The action re-checks the session server-side.
 */
export default function ResetPasswordPage() {
  return (
    <AuthShell title="Set a new password" subtitle="Choose a new password for your account.">
      <ResetForm />
    </AuthShell>
  );
}
