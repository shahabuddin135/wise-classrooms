/**
 * Messages a teacher sends from their own WhatsApp (MEMORY D45, D47).
 *
 * A wa.me link with no number opens WhatsApp with the text filled in and asks
 * whom to send it to. Nothing is sent by the app, no API or key is involved,
 * and no phone number is stored: the teacher picks the parent's chat, reads the
 * message, and presses send themselves.
 */

/** https://wa.me/?text=..., the text encoded once (double encoding breaks the link). */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** "10 Oct" from "2026-10-10", without the runtime's locale or timezone. */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (!y || !m || !d) return iso;
  return `${d} ${months[m - 1]}`;
}

export function feeReminderText(input: {
  studentName: string;
  label: string;
  amount: string;
  dueOn: string;
  overdue: boolean;
  classroom: string;
  teacherName: string | null;
  instructions: string | null;
}): string {
  const when = input.overdue ? `was due on ${shortDate(input.dueOn)}` : `is due on ${shortDate(input.dueOn)}`;
  const lines = [
    "Assalam o Alaikum.",
    `A reminder that ${input.studentName}'s fee for ${input.label} (${input.amount}) ${when}.`,
    input.instructions ? `How to pay: ${input.instructions}` : null,
    "If it's already paid, please send the screenshot and I'll confirm it.",
    `Thank you. ${input.teacherName ? `${input.teacherName}, ` : ""}${input.classroom}`,
  ];
  return lines.filter(Boolean).join("\n");
}

export function receiptText(input: {
  receipt: string;
  classroom: string;
  studentName: string;
  label: string;
  amount: string;
  paidOn: string;
}): string {
  return [
    `Receipt ${input.receipt} from ${input.classroom}`,
    `${input.amount} received from ${input.studentName} for ${input.label}, paid on ${shortDate(input.paidOn)}.`,
    "Thank you.",
  ].join("\n");
}
