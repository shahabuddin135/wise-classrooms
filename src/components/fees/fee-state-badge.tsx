import { AlertTriangle, Ban, CheckCircle2, Circle, Clock, Wallet, XCircle, type AppIcon } from "@/components/icons";
import { ToneBadge } from "@/components/ui/tone";
import { TONE } from "@/lib/ui/tones";
import { DUE_STATE_LABEL, type DueState } from "@/lib/fees/periods";

/** A due's state as a word, an icon and a tone, never colour alone. */
const LOOK: Record<DueState | "unbilled", { tone: string; icon: AppIcon; label: string }> = {
  paid: { tone: TONE.success, icon: CheckCircle2, label: DUE_STATE_LABEL.paid },
  part: { tone: TONE.warning, icon: Clock, label: DUE_STATE_LABEL.part },
  waiting: { tone: TONE.brand, icon: Clock, label: DUE_STATE_LABEL.waiting },
  due: { tone: TONE.neutral, icon: Wallet, label: DUE_STATE_LABEL.due },
  overdue: { tone: TONE.danger, icon: AlertTriangle, label: DUE_STATE_LABEL.overdue },
  waived: { tone: TONE.neutral, icon: Ban, label: DUE_STATE_LABEL.waived },
  cancelled: { tone: TONE.neutral, icon: XCircle, label: DUE_STATE_LABEL.cancelled },
  unbilled: { tone: TONE.neutral, icon: Circle, label: "Not billed" },
};

export function FeeStateBadge({ state, className }: { state: DueState | "unbilled"; className?: string }) {
  const look = LOOK[state];
  return (
    <ToneBadge tone={look.tone} icon={look.icon} solid={state === "overdue"} className={className}>
      {look.label}
    </ToneBadge>
  );
}
