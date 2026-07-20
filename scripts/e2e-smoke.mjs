// Backend happy-path smoke test (BE-P7-07). Exercises the core workflow against
// your live Supabase using the anon (publishable) + secret keys, then cleans up.
// Run:  pnpm e2e:smoke
//
// Flow: owner creates portal → publishes assignment → student joins by code →
// submits → admin requests changes → student resubmits → admin approves →
// XP awarded exactly once → badge unlocks → leaderboard updates → viewer blocked.

import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !secret) {
  console.error("Missing env (URL / PUBLISHABLE / SECRET). See .env.local.");
  process.exit(1);
}
const admin = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
const tag = randomBytes(4).toString("hex");
const hash = (c) => createHash("sha256").update(c.trim().toUpperCase()).digest("hex");
let ok = 0, fail = 0;
const check = (name, cond) => (cond ? (ok++, console.log(`  ✓ ${name}`)) : (fail++, console.error(`  ✗ ${name}`)));

async function makeUser(email) {
  const { data } = await admin.auth.admin.createUser({ email, password: "Smoke!" + tag, email_confirm: true });
  return data.user.id;
}
function userClient() {
  return createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
}
async function signIn(email) {
  const c = userClient();
  await c.auth.signInWithPassword({ email, password: "Smoke!" + tag });
  return c;
}

async function main() {
  console.log(`E2E smoke (tag ${tag})…`);
  const ownerEmail = `owner_${tag}@example.com`;
  const studentEmail = `stud_${tag}@example.com`;
  const ownerId = await makeUser(ownerEmail);
  const studentId = await makeUser(studentEmail);

  const owner = await signIn(ownerEmail);
  const student = await signIn(studentEmail);

  // Owner creates a portal (code join) via RPC.
  const code = "ABC234";
  const slug = `smoke-${tag}`;
  const { data: portal, error: cpErr } = await owner.rpc("create_portal", {
    p_name: "Smoke Portal", p_slug: slug, p_description: null, p_icon: null, p_accent: null,
    p_visibility: "public", p_join_mode: "code", p_join_code_hash: hash(code),
  });
  check("owner creates portal", !cpErr && portal?.id);
  const portalId = portal.id;

  // Owner publishes an assignment (XP 50) via admin (RLS-equivalent path).
  const { data: asgn } = await admin.from("assignments").insert({
    portal_id: portalId, title: "Task", xp_reward: 50, status: "published",
    published_at: new Date().toISOString(), created_by: ownerId,
    submission_config: { types: ["text"], max_files: 0, allowed_ext: [], max_bytes: 26214400 },
  }).select("id").single();

  // Viewer (anon) cannot submit before joining.
  const { error: preJoin } = await student.rpc("submit_assignment", { p_assignment: asgn.id, p_text: "x", p_url: null, p_files: null });
  check("non-member cannot submit", !!preJoin);

  // Student joins by code.
  const { error: joinErr } = await student.rpc("join_portal", { p_slug: slug, p_code_hash: hash(code) });
  check("student joins by code", !joinErr);

  // Student submits, owner requests changes, student resubmits.
  const { error: subErr } = await student.rpc("submit_assignment", { p_assignment: asgn.id, p_text: "v1", p_url: null, p_files: null });
  check("student submits", !subErr);
  const { data: sub } = await admin.from("submissions").select("id, current_version").eq("assignment_id", asgn.id).eq("student_id", studentId).single();
  await admin.from("submissions").update({ status: "needs_changes" }).eq("id", sub.id);
  const { error: reErr } = await student.rpc("submit_assignment", { p_assignment: asgn.id, p_text: "v2", p_url: null, p_files: null });
  check("student resubmits (history preserved)", !reErr);
  const { count: versionCount } = await admin.from("submission_versions").select("id", { count: "exact", head: true }).eq("submission_id", sub.id);
  check("two versions retained", versionCount === 2);

  // Owner approves → award XP (twice, idempotent) + evaluate badges.
  await admin.from("submissions").update({ status: "approved", reviewed_by: ownerId, reviewed_at: new Date().toISOString() }).eq("id", sub.id);
  for (let i = 0; i < 2; i++) {
    await admin.rpc("award_xp", { p_portal: portalId, p_user: studentId, p_amount: 50, p_event_type: "assignment_approved", p_assignment: asgn.id, p_submission: sub.id, p_badge: null, p_created_by: ownerId, p_reason: null, p_idempotency_key: `assignment_approved:${sub.id}` });
  }
  await admin.rpc("evaluate_badges", { p_portal: portalId, p_user: studentId });

  const { data: total } = await admin.from("leaderboard_totals").select("total_xp").eq("portal_id", portalId).eq("user_id", studentId).single();
  check("XP awarded exactly once (50, not 100)", total.total_xp === 50);
  const { count: badgeCount } = await admin.from("user_badges").select("id", { count: "exact", head: true }).eq("portal_id", portalId).eq("user_id", studentId);
  check("First Step badge unlocked", (badgeCount ?? 0) >= 1);
  const { count: xpRows } = await admin.from("xp_events").select("id", { count: "exact", head: true }).eq("portal_id", portalId).eq("idempotency_key", `assignment_approved:${sub.id}`);
  check("single XP ledger row (idempotency)", xpRows === 1);

  // Cleanup.
  await admin.from("portals").delete().eq("id", portalId);
  await admin.auth.admin.deleteUser(ownerId);
  await admin.auth.admin.deleteUser(studentId);

  console.log(`\n${fail === 0 ? "✅" : "❌"} ${ok} passed, ${fail} failed.`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
