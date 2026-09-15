"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Users, ArrowUpRight, Building2 } from "@/components/icons";
import type { DevPortalRow } from "@/lib/data/developer";

type Filter = "all" | "active" | "deleted" | "private";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "deleted", label: "Deleted" },
  { id: "private", label: "Private" },
];

export function PortalsExplorer({ portals }: { portals: DevPortalRow[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return portals.filter((p) => {
      if (filter === "active" && p.deleted) return false;
      if (filter === "deleted" && !p.deleted) return false;
      if (filter === "private" && p.visibility !== "private") return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q)
      );
    });
  }, [portals, query, filter]);

  return (
    <section className="rounded-2xl border bg-card p-4 shadow-elev1 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Building2 className="h-5 w-5 text-primary" aria-hidden />
          All classes
          <span className="text-sm font-normal text-muted-foreground">({portals.length})</span>
        </h2>
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, slug, owner…"
            aria-label="Search classes"
            className="h-9 w-full rounded-full border bg-background pl-9 pr-3 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:w-72"
          />
        </label>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
              filter === f.id ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No classes match.</p>
      ) : (
        <ul className="divide-y">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{p.name}</span>
                  {p.deleted ? (
                    <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-semibold text-danger">deleted</span>
                  ) : null}
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">
                    {p.visibility}
                  </span>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  /{p.slug} · owner {p.ownerName}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="h-3.5 w-3.5" aria-hidden /> {p.memberCount}
              </span>
              <Link
                href={`/p/${p.slug}`}
                className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1.5 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                Visit <ArrowUpRight className="h-4 w-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
