"use client";

import { useEffect } from "react";
import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import { HelpCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";

/**
 * Guided walkthroughs, anchored on `data-tour` attributes in the real UI.
 *
 * Steps point at things that exist in the shell (sidebar entries, the bell, the
 * New menu) rather than page-specific ids, so a redesign of one page doesn't
 * silently break the tour. Steps whose anchor isn't on screen — the sidebar is
 * a closed sheet on phones, a teacher has no progress card — are skipped.
 */

export type TourKind = "student" | "teacher";

const STUDENT_STEPS: DriveStep[] = [
  {
    element: '[data-tour="search"]',
    popover: {
      title: "Find anything",
      description: "Search every class, assignment, announcement and recording in this classroom. Press Ctrl K (or /) from anywhere.",
    },
  },
  {
    element: '[data-tour="assistant"]',
    popover: {
      title: "Ask the course agent",
      description: "Opens a page where you can ask about this classroom — what's due, when a class is, what a module covers — and get help understanding the material. It won't do your assignments for you.",
    },
  },
  {
    element: '[data-tour="next-class"]',
    popover: {
      title: "Your next class",
      description:
        "A live countdown to the next class, shown in your own time zone. The Join button appears a few minutes before it starts.",
    },
  },
  {
    element: '[data-tour="due-soon"]',
    popover: {
      title: "Work that's due",
      description:
        "Your assignments, soonest deadline first, each with its status. Open one to read the instructions and hand in your work.",
    },
  },
  {
    element: '[data-tour="nav-classes"]',
    popover: {
      title: "Classes",
      description:
        "Every class has its own page holding its assignments, resources and recordings, so you never have to scroll to find last week's work.",
    },
  },
  {
    element: '[data-tour="nav-assignments"]',
    popover: {
      title: "All assignments",
      description: "The full list, with what's submitted, what needs changes and what's been approved.",
    },
  },
  {
    element: '[data-tour="notifications"]',
    popover: {
      title: "Notifications",
      description: "New work, feedback on your submissions, class changes and announcements. Each one opens the exact page it's about.",
    },
  },
  {
    element: '[data-tour="progress"], [data-tour="sidebar-progress"]',
    popover: {
      title: "XP and levels",
      description: "Approved work earns XP. Level up and collect badges as you go. The leaderboard shows how the class is doing.",
    },
  },
];

const TEACHER_STEPS: DriveStep[] = [
  {
    element: '[data-tour="search"]',
    popover: {
      title: "Find anything",
      description: "Search every class, assignment, announcement and recording in this classroom. Press Ctrl K (or /) from anywhere.",
    },
  },
  {
    element: '[data-tour="assistant"]',
    popover: {
      title: "The course agent",
      description: "Opens the agent's own page. Students can ask it about the course; it only ever sees what they can see. Ask it to summarise the outline or draft an announcement for you to review.",
    },
  },
  {
    element: '[data-tour="new-content"]',
    popover: {
      title: "Add anything from here",
      description:
        "Assignments, announcements, resources and media, created in place. Pick the class each one belongs to, and save as a draft until you publish.",
    },
  },
  {
    element: '[data-tour="next-class"]',
    popover: {
      title: "The next class",
      description: "What students see: the countdown and join button. Open the class to add work to it.",
    },
  },
  {
    element: '[data-tour="nav-classes"]',
    popover: {
      title: "Classes hold content",
      description:
        "Each class page collects its own work and materials. Anything already posted can be filed under a class from its ··· menu, using Move to class.",
    },
  },
  {
    element: '[data-tour="nav-assignments"]',
    popover: {
      title: "Review submissions",
      description: "Every assignment's ··· menu has Review, where you approve work, request changes and award XP.",
    },
  },
  {
    element: '[data-tour="nav-members"]',
    popover: {
      title: "Invite your class",
      description: "Share the class link and code, create invite links, and manage students and co-teachers.",
    },
  },
  {
    element: '[data-tour="nav-settings"]',
    popover: {
      title: "Settings",
      description: "The class name and pictures, who can see and join it, badges, and data export.",
    },
  },
  {
    element: '[data-tour="notifications"]',
    popover: {
      title: "Stay on top of it",
      description: "New submissions and new members arrive here, each linking straight to where you act on it.",
    },
  },
];

function onScreen(selector: string): boolean {
  const el = document.querySelector(selector);
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function startTour(kind: TourKind) {
  const steps: DriveStep[] = [];
  for (const s of kind === "teacher" ? TEACHER_STEPS : STUDENT_STEPS) {
    // A step may list alternatives; use the first one that is visible.
    const match = String(s.element).split(",").map((x) => x.trim()).find(onScreen);
    if (match) steps.push({ ...s, element: match });
  }
  if (steps.length === 0) return;

  driver({
    showProgress: true,
    allowClose: true,
    smoothScroll: true,
    stagePadding: 6,
    stageRadius: 8,
    popoverClass: "wp-tour",
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    steps,
  }).drive();
}

/** Starts the tour once per browser, the first time someone lands here. */
export function AutoTour({ kind, storageKey }: { kind: TourKind; storageKey: string }) {
  useEffect(() => {
    try {
      if (localStorage.getItem(storageKey)) return;
      localStorage.setItem(storageKey, "1");
    } catch {
      return; // storage blocked: skip the auto-start rather than repeat it every visit
    }
    const t = setTimeout(() => startTour(kind), 900);
    return () => clearTimeout(t);
  }, [kind, storageKey]);
  return null;
}

/** Replays the walkthrough on demand. */
export function TourButton({ kind, className }: { kind: TourKind; className?: string }) {
  return (
    <Button variant="ghost" size="sm" className={className} onClick={() => startTour(kind)}>
      <HelpCircle aria-hidden /> Tour
    </Button>
  );
}
