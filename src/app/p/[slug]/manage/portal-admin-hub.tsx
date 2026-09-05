"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OnboardingTour } from "@/components/portal/onboarding-tour";
import { ManageBoard } from "./manage-board";
import { SchedulePanel } from "./schedule-panel";
import { MembersPanel } from "./members-panel";
import { SettingsClient } from "../settings/settings-client";
import type { Announcement, Resource, MediaItem } from "@/lib/data/content";
import type { Assignment } from "@/lib/data/assignments";
import type { PortalPublic, PortalMember } from "@/lib/data/portals";
import type { InviteRow } from "@/lib/data/invites";
import type { ClassSessionView } from "@/lib/class-schedule";
import type { ClassSettings } from "@/lib/data/schedule";

type Tab = "classes" | "content" | "members" | "settings";

export function PortalAdminHub({
  slug,
  portal,
  isOwner,
  initialTab,
  announcements,
  assignments,
  resources,
  media,
  members,
  invites,
  audit,
  sessions,
  classSettings,
  autoTourKey,
}: {
  slug: string;
  portal: PortalPublic;
  isOwner: boolean;
  initialTab: Tab;
  announcements: Announcement[];
  assignments: Assignment[];
  resources: Resource[];
  media: MediaItem[];
  members: PortalMember[];
  invites: InviteRow[];
  audit: { action: string; actor: string | null; created_at: string }[];
  sessions: ClassSessionView[];
  classSettings: ClassSettings;
  autoTourKey?: string;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);

  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: "classes", label: "Classes", show: true },
    { id: "content", label: "Content", show: true },
    { id: "members", label: "Members", show: true },
    { id: "settings", label: "Settings", show: isOwner },
  ];

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="tour-hub-title" className="text-2xl font-bold tracking-tight">
            Manage {portal.name}
          </h1>
          <p className="text-sm text-muted-foreground">Everything for your class, in one place.</p>
        </div>
        <div className="flex items-center gap-2">
          <OnboardingTour autoKey={autoTourKey} />
          <Button asChild variant="outline" size="sm" id="tour-back">
            <Link href={`/p/${slug}`}><ChevronLeft className="h-4 w-4" /> Class page</Link>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div id="tour-tabs" role="tablist" className="mb-6 inline-flex flex-wrap gap-1 rounded-full bg-muted p-1">
        {tabs.filter((t) => t.show).map((t) => (
          <button
            key={t.id}
            id={`tour-tab-${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-5 py-2 text-sm font-medium transition-colors ${
              tab === t.id ? "bg-card text-foreground shadow-elev1" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "classes" ? (
        <SchedulePanel portalId={portal.id} sessions={sessions} settings={classSettings} />
      ) : null}

      {tab === "content" ? (
        <ManageBoard
          portalId={portal.id}
          slug={slug}
          announcements={announcements}
          assignments={assignments}
          resources={resources}
          media={media}
        />
      ) : null}

      {tab === "members" ? (
        <MembersPanel
          portalId={portal.id}
          slug={slug}
          isOwner={isOwner}
          members={members}
          invites={invites}
        />
      ) : null}

      {tab === "settings" && isOwner ? (
        <SettingsClient portal={portal} members={members} audit={audit} />
      ) : null}
    </main>
  );
}
