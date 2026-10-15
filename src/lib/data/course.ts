import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

export type CourseModule = Database["public"]["Tables"]["course_modules"]["Row"];
export type ModuleClass = { id: string; title: string; starts_at: string; status: string; module_id: string | null };

export type Course = {
  /** False before migration 0025 exists; the page explains instead of erroring. */
  available: boolean;
  intro: string | null;
  modules: CourseModule[];
  classes: ModuleClass[];
};

async function reader(ghost: boolean) {
  return ghost ? createAdminClient() : await createClient();
}

/** The course outline for a classroom. RLS hides draft modules from students. */
export const getCourse = cache(async (portalId: string, ghost = false): Promise<Course> => {
  const supabase = await reader(ghost);
  let modulesQuery = supabase.from("course_modules").select("*").eq("portal_id", portalId);
  if (ghost) modulesQuery = modulesQuery.eq("is_published", true);
  const [modules, portal, classes] = await Promise.all([
    modulesQuery.order("position", { ascending: true }).order("created_at", { ascending: true }).returns<CourseModule[]>(),
    supabase.from("portals").select("course_intro_md").eq("id", portalId).maybeSingle<{ course_intro_md: string | null }>(),
    (ghost
      ? supabase.from("class_sessions").select("id, title, starts_at, status, module_id").eq("portal_id", portalId).eq("is_published", true)
      : supabase.from("class_sessions").select("id, title, starts_at, status, module_id").eq("portal_id", portalId)
    )
      .order("starts_at", { ascending: true })
      .limit(500)
      .returns<ModuleClass[]>(),
  ]);
  if (modules.error) return { available: false, intro: null, modules: [], classes: [] };
  return {
    available: true,
    intro: portal.data?.course_intro_md ?? null,
    modules: modules.data ?? [],
    classes: classes.error ? [] : classes.data ?? [],
  };
});
