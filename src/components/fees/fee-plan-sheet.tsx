"use client";

import { useState } from "react";
import { Settings2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { FeePlanForm } from "./fee-plan-form";
import type { FeePlan } from "@/lib/data/fees";

/** Fee settings, one tap from the month: the same form as first-time setup. */
export function FeePlanSheet({ portalId, plan, thisMonth, today }: { portalId: string; plan: FeePlan; thisMonth: string; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <Settings2 aria-hidden /> Fee settings
        </Button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Fee settings</SheetTitle>
          <SheetDescription>How much, how often, and how families pay you.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <FeePlanForm portalId={portalId} plan={plan} thisMonth={thisMonth} today={today} onSaved={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
