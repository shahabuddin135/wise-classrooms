"use client";

import { useEffect } from "react";
import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const STEPS: DriveStep[] = [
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

export function startPortalTour() {
  driver({
    showProgress: true,
    allowClose: true,
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Got it",
    steps: STEPS.filter((s) => {
      const sel = s.element as string;
      return typeof document === "undefined" || document.querySelector(sel);
    }),
  }).drive();
}

/** "Tour" button; auto-starts once per owner (keyed in localStorage). */
export function OnboardingTour({ autoKey }: { autoKey?: string }) {
  useEffect(() => {
    if (!autoKey) return;
    try {
      if (localStorage.getItem(autoKey)) return;
      localStorage.setItem(autoKey, "1");
    } catch {
      return;
    }
    const t = setTimeout(() => startPortalTour(), 700);
    return () => clearTimeout(t);
  }, [autoKey]);

  return (
    <Button variant="outline" size="sm" onClick={() => startPortalTour()}>
      <HelpCircle className="h-4 w-4" /> Tour
    </Button>
  );
}
