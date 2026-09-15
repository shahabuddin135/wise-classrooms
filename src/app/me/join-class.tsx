"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

/** Enter a class link or short URL to open the portal and join. */
export function JoinClass() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function go(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const raw = value.trim();
    // Accept a full link (…/p/slug) or a bare slug.
    let slug = raw;
    const m = raw.match(/\/p\/([a-z0-9-]{3,40})/i);
    if (m) slug = m[1]!;
    slug = slug.replace(/^\/+|\/+$/g, "").toLowerCase();
    if (!/^[a-z0-9-]{3,40}$/.test(slug)) {
      setError("Paste the class link your teacher shared.");
      return;
    }
    router.push(`/p/${slug}`);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Join a class</CardTitle>
        <CardDescription>Paste the class link your teacher shared.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={go} className="flex gap-2">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="wiseportals.app/p/ai-summer-camp"
            aria-label="Class link"
            aria-invalid={!!error}
          />
          <Button type="submit" aria-label="Open class"><ArrowRight className="h-4 w-4" /></Button>
        </form>
        {error ? <p className="mt-2 text-sm text-danger" role="alert">{error}</p> : null}
      </CardContent>
    </Card>
  );
}
