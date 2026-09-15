/**
 * What editing a series does to its classes — decided here, without I/O, so
 * the rules are tested rather than trusted.
 *
 * Only classes that are in the future, still "scheduled", and not detached
 * (never changed by hand) follow the new rule. They are paired with the new
 * rule's future start times in order:
 *   * each pair whose time, length or link differs is re-timed;
 *   * new times left over become new classes;
 *   * classes left over are deleted — unless something is attached to them,
 *     in which case they're kept and detached, so work is never lost.
 * Everything else (past, moved, cancelled, hand-edited) is untouched.
 */

export type PlanSession = {
  id: string;
  starts_at: string;
  duration_minutes: number;
  meet_url: string | null;
  status: string;
  detached: boolean;
};

export type SeriesPlan = {
  retime: { id: string; starts_at: string; meet_url: string | null }[];
  insert: string[];
  remove: string[];
  detach: string[];
  untouched: string[];
};

export function planSeriesUpdate(args: {
  sessions: PlanSession[];
  newStarts: number[];
  now: number;
  durationMinutes: number;
  oldMeetUrl: string | null;
  newMeetUrl: string | null;
  hasContent: (id: string) => boolean;
}): SeriesPlan {
  const { now } = args;
  const ordered = [...args.sessions].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const editable = ordered.filter((s) => Date.parse(s.starts_at) > now && s.status === "scheduled" && !s.detached);
  const untouched = ordered.filter((s) => !editable.includes(s)).map((s) => s.id);
  const starts = args.newStarts.filter((ms) => ms > now).sort((a, b) => a - b);

  const plan: SeriesPlan = { retime: [], insert: [], remove: [], detach: [], untouched };
  const pairs = Math.min(editable.length, starts.length);
  for (let i = 0; i < pairs; i++) {
    const s = editable[i]!;
    // A class still on the series' old link follows the new one; its own link stays.
    const meet = s.meet_url === args.oldMeetUrl ? args.newMeetUrl : s.meet_url;
    if (Date.parse(s.starts_at) === starts[i] && s.duration_minutes === args.durationMinutes && meet === s.meet_url) continue;
    plan.retime.push({ id: s.id, starts_at: new Date(starts[i]!).toISOString(), meet_url: meet });
  }
  for (const s of editable.slice(pairs)) (args.hasContent(s.id) ? plan.detach : plan.remove).push(s.id);
  plan.insert = starts.slice(pairs).map((ms) => new Date(ms).toISOString());
  return plan;
}
