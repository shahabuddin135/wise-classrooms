// Seed a recurring weekend class schedule.
//
// Run:  pnpm seed:classes                          (matches the default slug below)
//       pnpm seed:classes voyagers-academy         (partial slugs and names work)
//       pnpm seed:classes voyagers-academy --replace   (wipe the portal first)
//
// Defaults match the Voyagers Academy series:
//   every Saturday and Sunday, 20:00–21:30 UTC,
//   from 5 September 2026 to 18 December 2026,
//   joining at https://meet.google.com/qer-wmsz-wip
//
// Idempotent: a class already sitting at the same start time is skipped, so
// re-running after a partial failure (or to extend the range) is safe.
//
// Times are built in UTC deliberately. The series is defined in UTC, and
// `starts_at` is an absolute instant — every student sees it converted to their
// own clock, and the portal's class_timezone label says which zone it was set in.

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY. See .env.local.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

// --- Arguments ------------------------------------------------------------
// `--replace` wipes the portal's existing classes first. Off by default: a
// portal usually has real history in it, and quietly deleting a term's worth of
// schedule because someone re-ran a seed script is not a recoverable mistake.
const ARGS = process.argv.slice(2);
const REPLACE = ARGS.includes("--replace");
// Strip leading dashes from the slug: `pnpm seed:classes --my-class` (an easy
// typo for `-- my-class`) otherwise arrives as the literal string "--my-class".
const QUERY = (ARGS.find((a) => a !== "--replace") || "voyagers-academy").replace(/^-+/, "");

// --- The series -----------------------------------------------------------
const MEET_URL = "https://meet.google.com/qer-wmsz-wip";
const WEEKDAYS = [0, 6]; // Sunday, Saturday
const START_UTC_HOUR = 20; // 20:00 UTC
const START_UTC_MINUTE = 0;
const DURATION_MINUTES = 90; // 20:00 → 21:30
const FIRST_DAY = Date.UTC(2026, 8, 5); // 5 September 2026
const LAST_DAY = Date.UTC(2026, 11, 18); // 18 December 2026 (series end)
const TIMEZONE_LABEL = "UTC";

/** Every Sat/Sun start instant in the range, as ISO strings. */
function buildSchedule() {
  const out = [];
  for (let day = FIRST_DAY; day <= LAST_DAY; day += 86_400_000) {
    const d = new Date(day);
    if (!WEEKDAYS.includes(d.getUTCDay())) continue;
    out.push(
      new Date(
        Date.UTC(
          d.getUTCFullYear(),
          d.getUTCMonth(),
          d.getUTCDate(),
          START_UTC_HOUR,
          START_UTC_MINUTE
        )
      ).toISOString()
    );
  }
  return out;
}

function label(iso) {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Find the portal by slug. Falls back to a case-insensitive partial match on the
 * slug or the name, because real slugs pick up suffixes ("…-vac-01") that nobody
 * remembers, and making someone re-run a command to read a list is unkind.
 */
async function findPortal(query) {
  const { data: portals, error } = await db
    .from("portals")
    .select("id, name, slug, owner_id")
    .is("deleted_at", null)
    .limit(200);
  if (error) throw error;

  const needle = query.toLowerCase();
  const exact = portals.find((p) => p.slug.toLowerCase() === needle);
  if (exact) return { portal: exact, portals };

  const partial = portals.filter(
    (p) => p.slug.toLowerCase().includes(needle) || p.name.toLowerCase().includes(needle)
  );
  // Only auto-pick when there is no ambiguity about which class was meant.
  if (partial.length === 1) return { portal: partial[0], portals, matchedOn: query };
  return { portal: null, portals, candidates: partial };
}

async function main() {
  const { portal, portals, matchedOn, candidates } = await findPortal(QUERY);

  if (!portal) {
    console.error(`No portal matching "${QUERY}".`);
    const list = candidates?.length ? candidates : portals;
    console.error("");
    console.error(candidates?.length > 1 ? "Did you mean one of these?" : "Available portals:");
    for (const p of list) console.error(`  ${p.slug}  (${p.name})`);
    console.error("");
    console.error("Usage: pnpm seed:classes <portal-slug>");
    process.exit(1);
  }

  if (matchedOn) {
    console.log(`Matched "${matchedOn}" to ${portal.slug}.`);
  }

  // The recurring link and timezone label live on the portal, so a class with no
  // link of its own still gets a working Join button.
  const { error: settingsError } = await db
    .from("portals")
    .update({
      default_meet_url: MEET_URL,
      class_timezone: TIMEZONE_LABEL,
      class_join_lead_minutes: 10,
    })
    .eq("id", portal.id);
  if (settingsError) throw settingsError;

  if (REPLACE) {
    const { count } = await db
      .from("class_sessions")
      .select("id", { count: "exact", head: true })
      .eq("portal_id", portal.id);
    const { error: wipeError } = await db
      .from("class_sessions")
      .delete()
      .eq("portal_id", portal.id);
    if (wipeError) throw wipeError;
    console.log(`Removed ${count ?? 0} existing class${count === 1 ? "" : "es"} (--replace).`);
  }

  const schedule = buildSchedule();

  const { data: existingRows, error: existingError } = await db
    .from("class_sessions")
    .select("starts_at")
    .eq("portal_id", portal.id);
  if (existingError) throw existingError;
  const existing = new Set((existingRows ?? []).map((r) => new Date(r.starts_at).toISOString()));

  const toInsert = [];
  let n = 0;
  for (const startsAt of schedule) {
    n += 1;
    if (existing.has(startsAt)) continue;
    toInsert.push({
      portal_id: portal.id,
      created_by: portal.owner_id,
      title: `Class ${n}`,
      starts_at: startsAt,
      duration_minutes: DURATION_MINUTES,
      meet_url: MEET_URL,
      is_published: true,
      position: n,
    });
  }

  console.log(`Portal: ${portal.name} (${portal.slug})`);
  console.log(`Series: ${schedule.length} classes, ${label(schedule[0])} → ${label(schedule.at(-1))} UTC`);
  console.log(`Meeting link set on the portal: ${MEET_URL}`);

  if (toInsert.length === 0) {
    console.log("All classes already scheduled — nothing to add.");
    return;
  }

  const { error: insertError } = await db.from("class_sessions").insert(toInsert);
  if (insertError) throw insertError;

  console.log(`Added ${toInsert.length} class${toInsert.length === 1 ? "" : "es"}.`);
  console.log(`Skipped ${schedule.length - toInsert.length} already present.`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
