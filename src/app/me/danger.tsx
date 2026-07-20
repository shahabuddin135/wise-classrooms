"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ReauthDialog } from "@/components/auth/reauth-dialog";
import { deleteAccountAction } from "@/lib/actions/account";

export function DangerZone() {
  const router = useRouter();
  const [reauth, setReauth] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function doDelete() {
    start(async () => {
      const res = await deleteAccountAction();
      if (res.ok) { router.push("/"); router.refresh(); }
      else setError(res.message);
    });
  }

  return (
    <Card className="border-danger/30">
      <CardHeader>
        <CardTitle className="text-danger">Delete account</CardTitle>
        <CardDescription>
          Permanently deletes your account and data. Transfer or delete any portals you own first.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? <p className="mb-3 text-sm text-danger" role="alert">{error}</p> : null}
        <Button
          variant="danger"
          disabled={pending}
          onClick={() => {
            if (confirm("Delete your account permanently? This cannot be undone.")) setReauth(true);
          }}
        >
          {pending ? "Deleting…" : "Delete my account"}
        </Button>
      </CardContent>
      <ReauthDialog open={reauth} onClose={() => setReauth(false)} onConfirmed={doDelete} />
    </Card>
  );
}
