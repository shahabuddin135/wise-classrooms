// Seed the demonstration portal "AI Summer Camp — Batch 4" (BE-P7-05).
// Run:  pnpm seed        (= node --env-file=.env.local scripts/seed.mjs)
//
// Idempotent: if the demo portal already exists it exits without changes.
// Creates demo auth users on example.com with email_confirm=true. Never commit
// the printed credentials; this is for local/demo exploration only.

import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY. See .env.local.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

const SLUG = "ai-summer-camp-batch-4";
const rand = () => randomBytes(9).toString("base64url");

async function ensureUser(email, displayName, password) {
  const { data: created, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (!error && created?.user) return created.user.id;
  // Already exists — look it up by listing (small demo scale).
  const { data: list } = await db.auth.admin.listUsers({ perPage: 200 });
  const found = list?.users.find((u) => u.email === email);
  if (!found) throw new Error(`Could not create or find user ${email}: ${error?.message}`);
  return found.id;
}

async function main() {
  const existing = await db.from("portals").select("id").eq("slug", SLUG).maybeSingle();
  if (existing.data) {
    console.log(`Demo portal "${SLUG}" already exists — nothing to seed.`);
    return;
  }

  console.log("Creating demo users…");
  const teacherPassword = "WiseDemo!" + rand().slice(0, 6);
  const teacherId = await ensureUser("teacher@example.com", "Sam Rivera", teacherPassword);

  const studentNames = [
    "Ada Lovelace", "Alan Turing", "Grace Hopper", "Katherine Johnson",
    "Charles Babbage", "Hedy Lamarr", "Claude Shannon", "Radia Perlman",
  ];
  const students = [];
  for (let i = 0; i < studentNames.length; i++) {
    const id = await ensureUser(`student${i + 1}@example.com`, studentNames[i], "WiseDemo!" + rand());
    students.push({ id, name: studentNames[i] });
  }

  console.log("Creating portal…");
  const { data: portal } = await db
    .from("portals")
    .insert({
      owner_id: teacherId,
      name: "AI Summer Camp — Batch 4",
      slug: SLUG,
      description: "A friendly 4-week intro to building with AI. Ship something you're proud of!",
      icon: "🤖",
      accent: "indigo",
      visibility: "public",
      join_mode: "code",
      leaderboard_visibility: "everyone",
      leaderboard_name_mode: "first_initial",
    })
    .select("id")
    .single();
  const portalId = portal.id;

  await db.from("portal_members").insert([
    { portal_id: portalId, user_id: teacherId, role: "owner", status: "active", joined_at: new Date().toISOString() },
    ...students.map((s) => ({
      portal_id: portalId, user_id: s.id, role: "student", status: "active", joined_at: new Date().toISOString(),
    })),
  ]);

  console.log("Announcements, resources, media…");
  await db.from("announcements").insert([
    { portal_id: portalId, title: "Welcome to Batch 4!", body: "So glad you're here. Read the syllabus and say hi.", importance: "important", is_pinned: true, status: "published", created_by: teacherId },
    { portal_id: portalId, title: "Office hours Fridays", body: "Drop in 3–4pm for help with your project.", status: "published", created_by: teacherId },
    { portal_id: portalId, title: "Showcase day is coming", body: "Week 4 we demo projects. Start thinking about ideas!", importance: "normal", status: "published", created_by: teacherId },
  ]);
  await db.from("resources").insert([
    { portal_id: portalId, title: "Syllabus", resource_type: "document", url: "https://example.com/syllabus", status: "published", is_featured: true, sort_order: 0, created_by: teacherId },
    { portal_id: portalId, title: "Prompting guide", resource_type: "link", url: "https://example.com/prompting", status: "published", sort_order: 1, created_by: teacherId },
    { portal_id: portalId, title: "Starter repo", resource_type: "repo", url: "https://example.com/starter", status: "published", sort_order: 2, created_by: teacherId },
    { portal_id: portalId, title: "Design tokens", resource_type: "tool", url: "https://example.com/tokens", status: "published", sort_order: 3, created_by: teacherId },
    { portal_id: portalId, title: "Reading: ML basics", resource_type: "pdf", url: "https://example.com/ml.pdf", status: "published", sort_order: 4, created_by: teacherId },
    { portal_id: portalId, title: "Slides week 1", resource_type: "presentation", url: "https://example.com/w1", status: "published", sort_order: 5, created_by: teacherId },
  ]);
  await db.from("media_items").insert([
    { portal_id: portalId, title: "Kickoff talk", media_type: "embed", source_url: "https://www.youtube.com/embed/dQw4w9WgXcQ", status: "published", sort_order: 0, created_by: teacherId },
    { portal_id: portalId, title: "Demo: first app", media_type: "embed", source_url: "https://www.youtube.com/embed/aqz-KE-bpKQ", status: "published", sort_order: 1, created_by: teacherId },
    { portal_id: portalId, title: "Camp photo", media_type: "image", storage_path: "placeholder/camp.jpg", status: "published", sort_order: 2, created_by: teacherId },
    { portal_id: portalId, title: "Whiteboard session", media_type: "image", storage_path: "placeholder/board.jpg", status: "published", sort_order: 3, created_by: teacherId },
  ]);

  console.log("Assignments (varied states)…");
  const now = Date.now();
  const day = 86400000;
  const { data: asgns } = await db
    .from("assignments")
    .insert([
      { portal_id: portalId, title: "Hello, AI", summary: "Your first prompt", instructions: "Write a prompt and share the result.", xp_reward: 40, status: "published", published_at: new Date().toISOString(), due_at: new Date(now + 7 * day).toISOString(), submission_config: { types: ["text", "url"], max_files: 0, allowed_ext: [], max_bytes: 26214400 }, created_by: teacherId },
      { portal_id: portalId, title: "Build a mini app", summary: "Ship something small", instructions: "Use the starter repo. Submit a link.", xp_reward: 80, status: "published", published_at: new Date().toISOString(), due_at: new Date(now + 14 * day).toISOString(), submission_config: { types: ["url"], max_files: 0, allowed_ext: [], max_bytes: 26214400 }, created_by: teacherId },
      { portal_id: portalId, title: "Reflection", summary: "What did you learn?", instructions: "A short paragraph.", xp_reward: 30, status: "published", published_at: new Date().toISOString(), submission_config: { types: ["text"], max_files: 0, allowed_ext: [], max_bytes: 26214400 }, created_by: teacherId },
      { portal_id: portalId, title: "Final project (draft)", summary: "Coming soon", instructions: "Details in week 3.", xp_reward: 120, status: "draft", submission_config: { types: ["text", "url", "file"], max_files: 3, allowed_ext: ["pdf", "png", "zip"], max_bytes: 26214400 }, created_by: teacherId },
    ])
    .select("id, xp_reward");

  console.log("Submissions + approvals (awards XP once, evaluates badges)…");
  const a1 = asgns[0];
  // 6 students submit assignment 1; approve 5 of them.
  for (let i = 0; i < 6; i++) {
    const s = students[i];
    const { data: sub } = await db
      .from("submissions")
      .insert({ portal_id: portalId, assignment_id: a1.id, student_id: s.id, current_version: 1, status: "submitted", submitted_at: new Date().toISOString() })
      .select("id")
      .single();
    await db.from("submission_versions").insert({ submission_id: sub.id, version_number: 1, text_response: `${s.name}'s first prompt result.` });
    if (i < 5) {
      await db.from("submission_feedback").insert({ submission_id: sub.id, author_id: teacherId, message: "Nice work!", decision: "approve" });
      await db.from("submissions").update({ status: "approved", reviewed_by: teacherId, reviewed_at: new Date().toISOString() }).eq("id", sub.id);
      await db.rpc("award_xp", { p_portal: portalId, p_user: s.id, p_amount: a1.xp_reward, p_event_type: "assignment_approved", p_assignment: a1.id, p_submission: sub.id, p_badge: null, p_created_by: teacherId, p_reason: null, p_idempotency_key: `assignment_approved:${sub.id}` });
      await db.rpc("evaluate_badges", { p_portal: portalId, p_user: s.id });
    } else {
      await db.from("submission_feedback").insert({ submission_id: sub.id, author_id: teacherId, message: "Add a bit more detail, please.", decision: "request_changes" });
      await db.from("submissions").update({ status: "needs_changes", reviewed_by: teacherId, reviewed_at: new Date().toISOString() }).eq("id", sub.id);
    }
  }
  // Give the top student a couple more approvals for "On a Roll".
  const a2 = asgns[1], a3 = asgns[2];
  for (const a of [a2, a3]) {
    const s = students[0];
    const { data: sub } = await db.from("submissions").insert({ portal_id: portalId, assignment_id: a.id, student_id: s.id, current_version: 1, status: "approved", submitted_at: new Date().toISOString(), reviewed_by: teacherId, reviewed_at: new Date().toISOString() }).select("id").single();
    await db.from("submission_versions").insert({ submission_id: sub.id, version_number: 1, url_response: "https://example.com/project" });
    await db.rpc("award_xp", { p_portal: portalId, p_user: s.id, p_amount: a.xp_reward, p_event_type: "assignment_approved", p_assignment: a.id, p_submission: sub.id, p_badge: null, p_created_by: teacherId, p_reason: null, p_idempotency_key: `assignment_approved:${sub.id}` });
    await db.rpc("evaluate_badges", { p_portal: portalId, p_user: s.id });
  }

  console.log("\n✅ Seed complete.");
  console.log(`   Portal:   /p/${SLUG}`);
  console.log(`   Teacher:  teacher@example.com  /  ${teacherPassword}`);
  console.log("   Students: student1..8@example.com (random passwords)");
  console.log("   (Do not use these demo accounts in production.)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
