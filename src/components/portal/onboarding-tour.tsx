"use client";

import { useEffect } from "react";
import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import { HelpCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";

const HUB_STEPS: DriveStep[] = [
  {
    element: "#tour-hub-title",
    popover: {
      title: "Welcome to your class hub 👋",
      description: "Everything you need to run this class lives on this one page. Here's a 30-second tour.",
    },
  },
  {
    element: "#tour-tabs",
    popover: {
      title: "One place for everything",
      description: "Switch between Content, Members, and Settings — no more hunting across pages.",
    },
  },
  {
    element: "#tour-add",
    popover: {
      title: "Add content",
      description: "Post announcements, create assignments, and add resources or media. Publish when you're ready.",
    },
  },
  {
    element: "#tour-tab-members",
    popover: {
      title: "Invite students & co-teachers",
      description: "In Members, generate an invite link, add a co-teacher, or share the class code.",
    },
  },
  {
    element: "#tour-tab-settings",
    popover: {
      title: "Branding, access & rewards",
      description: "Set your class picture and cover, control who can see and join, and manage badges — all in Settings.",
    },
  },
  {
    element: "#tour-back",
    popover: {
      title: "See the live page",
      description: "Open the class page your students see anytime. That's it — you're ready!",
    },
  },
];

const CLASS_STEPS: DriveStep[] = [
  {
    element: "#home",
    popover: {
      title: "Welcome to your class 👋",
      description: "Everything your teacher shares — announcements, assignments, resources, and media — shows up right here.",
    },
  },
  {
    element: "#tour-progress",
    popover: {
      title: "Track your progress",
      description: "Complete work to earn XP, level up, and collect badges. Your progress lives here.",
    },
  },
  {
    element: "#tour-portal-sections",
    popover: {
      title: "Class content",
      description: "Read announcements and open an assignment to submit your work in a couple of taps.",
    },
  },
  {
    element: "#tour-manage",
    popover: {
      title: "Teacher tools",
      description: "As a teacher, jump into Manage to post content, invite people, and change settings.",
    },
  },
];

function runTour(steps: DriveStep[]) {
  driver({
    showProgress: true,
    allowClose: true,
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Got it",
    steps: steps.filter((s) => {
      const sel = s.element as string;
      return typeof document === "undefined" || document.querySelector(sel);
    }),
  }).drive();
}

export function startPortalTour() {
  runTour(HUB_STEPS);
}

export function startClassTour() {
  runTour(CLASS_STEPS);
}

/** Auto-start a tour once per stored key (per browser). */
function useAutoTour(autoKey: string | undefined, run: () => void) {
  useEffect(() => {
    if (!autoKey) return;
    try {
      if (localStorage.getItem(autoKey)) return;
      localStorage.setItem(autoKey, "1");
    } catch {
      return;
    }
    const t = setTimeout(run, 700);
    return () => clearTimeout(t);
  }, [autoKey, run]);
}

/** "Tour" button for the admin hub; auto-starts once per owner. */
export function OnboardingTour({ autoKey }: { autoKey?: string }) {
  useAutoTour(autoKey, startPortalTour);
  return (
    <Button variant="outline" size="sm" onClick={startPortalTour}>
      <HelpCircle className="h-4 w-4" /> Tour
    </Button>
  );
}

/** Auto-only walkthrough for the student-facing class page (first visit). */
export function ClassTour({ autoKey }: { autoKey?: string }) {
  useAutoTour(autoKey, startClassTour);
  return null;
}

/** Manual "Tour" trigger for the class page — replay the walkthrough anytime. */
export function ClassTourButton({ className }: { className?: string }) {
  return (
    <Button variant="ghost" size="sm" className={className} onClick={() => startClassTour()}>
      <HelpCircle className="h-4 w-4" /> Tour
    </Button>
  );
}
