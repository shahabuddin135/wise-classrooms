import Link from "next/link";
import { Github } from "@/components/icons";
import { BRAND } from "@/lib/brand";

const SLC_MASCOT = "https://res.cloudinary.com/dqkt0g0he/image/upload/v1784145648/image_rqmhmm.png";

/** Shared page footer: product tagline, developer credit, and SLC attribution. */
export function SiteFooter() {
  return (
    <footer className="relative mt-12 overflow-hidden border-t bg-card">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-8 sm:px-6 md:pr-40">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {BRAND.name}: simple to a child, useful to a teacher, safe to an owner.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link href="/privacy" className="text-muted-foreground transition-colors hover:text-foreground">
              Privacy Policy
            </Link>
            <a
              href="https://github.com/shahabuddin135"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary"
            >
              <Github className="h-4 w-4" aria-hidden /> Built by Shahabuddin
            </a>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Made using the{" "}
          <a
            href="https://slc.wewiselabs.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary hover:underline"
          >
            SLC framework
          </a>{" "}
          · slc.wewiselabs.com
        </p>
      </div>

      {/* SLC mascot peeking in from the right. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={SLC_MASCOT}
        alt=""
        aria-hidden
        className="pointer-events-none absolute bottom-0 right-2 hidden h-28 w-auto select-none md:block"
      />
    </footer>
  );
}
