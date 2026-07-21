import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/ui/brand";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <Brand />
      <div className="space-y-2">
        <p className="text-5xl font-bold tracking-tight text-primary">404</p>
        <h1 className="text-xl font-semibold">We couldn&apos;t find that page</h1>
        <p className="text-pretty text-muted-foreground">
          The link may be broken, or the portal might be private or removed. Check the
          address, or open one of your classes.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/me">Your classrooms</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Home</Link>
        </Button>
      </div>
    </main>
  );
}
