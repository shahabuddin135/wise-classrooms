import type { StudentSignals } from "./triage";
import { shortDate } from "@/lib/fees/whatsapp";

/**
 * The note to a family (MEMORY D45), drafted from facts and edited by the
 * teacher before it goes.
 *
 * Shaped by what worked in the trials: the real numbers (parents underestimate
 * absences by half, Rogers and Feller), and one specific thing to improve
 * rather than general praise (Kraft and Rogers). Plain words, no em dashes,
 * short enough to read in a WhatsApp preview.
 */

export const NOTE_MAX = 700;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const quote = (title: string) => `"${title.length > 60 ? `${title.slice(0, 57)}...` : title}"`;
const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export function draftNote(input: {
  signals: StudentSignals;
  classroom: string;
  teacherName: string | null;
  from: string;
  to: string;
  /** The classroom's next class, already worded: "Thursday 7 pm". */
  nextClass: string | null;
  familyUrl: string | null;
  money: (minor: number, currency: string) => string;
}): string {
  const s = input.signals;
  const name = firstName(s.name);
  const lines: string[] = [];

  lines.push(`Assalam o Alaikum. ${name}'s week in ${input.classroom} (${shortDate(input.from)} to ${shortDate(input.to)}):`);

  const facts: string[] = [];
  if (s.classes.held > 0) {
    facts.push(`came to ${s.classes.attended} of ${plural(s.classes.held, "class", "classes")}${s.classes.late ? ` (late to ${s.classes.late})` : ""}`);
  }
  if (s.work.due > 0) facts.push(`handed in ${s.work.handedIn} of ${plural(s.work.due, "task")}`);
  if (s.quizzes.passed > 0) facts.push(`passed ${plural(s.quizzes.passed, "quiz", "quizzes")}`);
  if (facts.length === 0) {
    lines.push("There were no classes with a register or tasks due this week.");
  } else {
    const sentence = facts.length === 1 ? facts[0]! : `${facts.slice(0, -1).join(", ")} and ${facts[facts.length - 1]}`;
    lines.push(`${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`);
  }

  const perfect = s.classes.held > 0 && s.classes.attended === s.classes.held && s.work.missingThisWeek.length === 0 && s.work.stillMissing.length === 0;
  if (perfect) lines.push("A very good week. Thank you for your support.");

  // One next step: the most useful thing to do this week, nothing more.
  const missing = s.work.missingThisWeek[0] ?? null;
  const older = s.work.stillMissing[0] ?? null;
  if (missing) {
    lines.push(`This week: please make sure ${name} hands in ${quote(missing.title)}.`);
  } else if (older) {
    lines.push(`This week: please help ${name} finish ${quote(older.title)}, which is still not handed in.`);
  } else if (s.work.sentBack[0]) {
    lines.push(`This week: ${name} needs to fix ${quote(s.work.sentBack[0].title)} and send it again.`);
  } else if (s.classes.absent > 0 && input.nextClass) {
    lines.push(`This week: the next class is ${input.nextClass}. Please make sure ${name} joins.`);
  } else if (s.quizzes.notPassed[0]) {
    lines.push(`This week: ${name} should try the ${s.quizzes.notPassed[0].title} quiz again.`);
  } else if (s.lastSeenDays === null || s.lastSeenDays >= 7) {
    lines.push(`This week: ${name} hasn't opened the classroom for a while. Ten minutes on the next lesson would help.`);
  } else if (!perfect) {
    lines.push("Keep it up.");
  }

  if (s.fee.state === "overdue") {
    lines.push(`The fee for ${s.fee.label} (${input.money(s.fee.leftMinor, s.fee.currency)}) was due on ${shortDate(s.fee.dueOn)}.`);
  }
  if (input.familyUrl) lines.push(`See ${name}'s classes and work: ${input.familyUrl}`);
  lines.push(input.teacherName ? `${input.teacherName}, ${input.classroom}` : input.classroom);

  const text = lines.join("\n");
  return text.length <= NOTE_MAX ? text : `${text.slice(0, NOTE_MAX - 3)}...`;
}
