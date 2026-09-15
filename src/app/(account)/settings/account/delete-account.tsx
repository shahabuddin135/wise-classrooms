"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronDown } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReauthDialog } from "@/components/auth/reauth-dialog";
import { deleteAccountAction } from "@/lib/actions/account";

/**
 * Account deletion, deliberately awkward.
 *
 * It used to be a red button sitting one scroll below the class list, guarded
 * only by a native confirm() — a dialog people dismiss reflexively. Now it takes
 * four separate intentions: navigate to this page, expand the section, type your
 * own email address exactly, and re-enter your password.
 *
 * That is the right amount of friction for the one action in the app that cannot
 * be undone. Everything else here stays fast.
 */
export function DeleteAccount({ email }: { email: string }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [typed, setTyped] = useState("");
  const [reauth, setReauth] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Case-insensitive so a phone's autocapitalise doesn't block a correct answer.
  const confirmed = typed.trim().toLowerCase() === email.trim().toLowerCase();

  function doDelete() {
    start(async () => {
      const res = await deleteAccountAction();
      if (res.ok) {
        router.push("/");
        router.refresh();
      } else {
        setError(res.message);
      }
    });
  }

  return (
    <section className="overflow-hidden rounded-lg border border-danger/30">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-danger/5"
      >
        <AlertTriangle className="h-4 w-4 shrink-0 text-danger" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-danger">Delete account</span>
          <span className="block text-muted-foreground">
            Permanently removes your account, submissions and progress.
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {expanded ? (
        <div className="space-y-4 border-t border-danger/30 bg-danger/5 p-4">
          <ul className="list-inside list-disc space-y-1 text-muted-foreground">
            <li>This cannot be undone — there is no restore.</li>
            <li>Transfer or permanently delete any class you own first.</li>
            <li>Your submissions and XP history are removed from every class.</li>
          </ul>

          {error ? (
            <p className="rounded-md bg-danger/10 px-3 py-2 font-medium text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <div>
            <Label htmlFor="confirm-email">
              Type <span className="font-mono font-semibold text-foreground">{email}</span> to confirm
            </Label>
            <Input
              id="confirm-email"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={email}
              className="mt-1.5"
            />
          </div>

          <Button
            variant="danger"
            disabled={!confirmed || pending}
            onClick={() => setReauth(true)}
          >
            {pending ? "Deleting…" : "Delete my account permanently"}
          </Button>
          {!confirmed && typed.length > 0 ? (
            <p className="text-muted-foreground">That doesn&apos;t match your email address.</p>
          ) : null}
        </div>
      ) : null}

      <ReauthDialog open={reauth} onClose={() => setReauth(false)} onConfirmed={doDelete} />
    </section>
  );
}
