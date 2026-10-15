import { describe, expect, it } from "vitest";
import { systemFor } from "./prompt";
import { assistantTools, type ToolContext } from "./tools";

/**
 * The prefix every step re-sends: tool definitions and the system prompt.
 *
 * Two properties are guarded here. It stays small, because the configured
 * provider limits tokens per minute and every step pays for the whole prefix
 * again. And it stays byte-identical for everyone in a role, because that is
 * the only way the provider's prompt cache ever hits. A tool or prompt edit
 * that breaks either fails this file before it reaches anyone.
 *
 * Tokens are estimated at four characters each, the same rule the spec uses
 * (arch/agent_context.md). It is rough, but it is consistent, which is what a
 * budget needs.
 */

const TARGET = { student: 2600, teacher: 5000 };
const tokens = (s: string) => Math.ceil(s.length / 4);

async function prefix(ctx: ToolContext) {
  const set = assistantTools(ctx);
  const defs: { name: string; description: string | undefined; parameters: unknown }[] = [];
  for (const [name, t] of Object.entries(set)) {
    const tool = t as { description?: string; inputSchema: { jsonSchema: unknown } };
    defs.push({ name, description: tool.description, parameters: await tool.inputSchema.jsonSchema });
  }
  const tools = JSON.stringify(defs);
  const system = systemFor(ctx.role);
  return { tools, system, defs, total: tokens(tools) + tokens(system) };
}

const student: ToolContext = { portalId: "portal-a", slug: "voyagers", role: "student", timeZone: "Asia/Karachi", userId: "user-1" };
const otherStudent: ToolContext = { portalId: "portal-b", slug: "night-batch", role: "student", timeZone: "Europe/London", userId: "user-2" };
const owner: ToolContext = { portalId: "portal-a", slug: "voyagers", role: "owner", timeZone: "Asia/Karachi", userId: "user-3" };
const coTeacher: ToolContext = { portalId: "portal-c", slug: "weekend", role: "admin", timeZone: "America/New_York", userId: "user-4" };

describe("the prompt prefix budget", () => {
  it("measures real schemas, not empty ones", async () => {
    const { defs } = await prefix(student);
    expect(defs.length).toBeGreaterThan(0);
    for (const d of defs) expect(d.parameters, d.name).toMatchObject({ type: "object" });
  });

  it(`keeps a student's prefix under ${TARGET.student} tokens`, async () => {
    const { total } = await prefix(student);
    expect(total).toBeLessThanOrEqual(TARGET.student);
  });

  it(`keeps a teacher's prefix under ${TARGET.teacher} tokens`, async () => {
    const { total } = await prefix(owner);
    expect(total).toBeLessThanOrEqual(TARGET.teacher);
  });
});

describe("tool schemas providers will accept", () => {
  // Regression, twice over: Groq checks tool arguments against the schema itself
  // and throws the WHOLE reply away on a mismatch. A model sent {"module": null}
  // for an optional integer, and later left out a proposal's op; both times the
  // person got an empty answer. The schema sent out is lenient, and our own
  // validation (strict, with a message the model can act on) does the checking.
  it("lets every field be null and requires nothing at the provider", async () => {
    for (const ctx of [student, owner]) {
      const { defs } = await prefix(ctx);
      for (const d of defs) {
        const schema = d.parameters as { properties?: Record<string, { type?: unknown; enum?: unknown[] }>; required?: string[] };
        expect(schema.required ?? [], d.name).toEqual([]);
        for (const [key, prop] of Object.entries(schema.properties ?? {})) {
          if (prop.type) expect(prop.type, `${d.name}.${key}`).toEqual(expect.arrayContaining(["null"]));
          if (prop.enum) expect(prop.enum, `${d.name}.${key}`).toContain(null);
        }
      }
    }
  });

  it("still tells the model which fields it must give", async () => {
    const { defs } = await prefix(owner);
    const lesson = defs.find((d) => d.name === "get_lesson")!.parameters as { properties: Record<string, { description?: string }> };
    expect(lesson.properties.lesson_id!.description).toMatch(/^Required\./);
    const assignment = defs.find((d) => d.name === "propose_assignment")!.parameters as { properties: Record<string, { description?: string }> };
    expect(assignment.properties.op!.description).toMatch(/^Required\./);
  });
});

describe("the prompt prefix is cacheable", () => {
  it("is byte-identical for two students in different classrooms and zones", async () => {
    const a = await prefix(student);
    const b = await prefix(otherStudent);
    expect(b.tools).toBe(a.tools);
    expect(b.system).toBe(a.system);
  });

  it("is byte-identical for the owner and a co-teacher", async () => {
    const a = await prefix(owner);
    const b = await prefix(coTeacher);
    expect(b.tools).toBe(a.tools);
    expect(b.system).toBe(a.system);
  });

  it("holds nothing that changes from day to day or classroom to classroom", () => {
    for (const role of ["student", "owner"] as const) {
      const s = systemFor(role);
      expect(s, role).not.toMatch(/\b20\d\d\b/);
      expect(s, role).not.toMatch(/^Classroom:/m);
      expect(s, role).not.toMatch(/^Now:/m);
      expect(systemFor(role)).toBe(s);
    }
  });

  it("gives each role only its own guidance", () => {
    expect(systemFor("student")).toContain("The person asking is a student");
    expect(systemFor("student")).not.toContain("teacher of this classroom");
    expect(systemFor("owner")).toContain("teacher of this classroom");
    expect(systemFor("owner")).not.toContain("The person asking is a student");
    expect(systemFor("admin")).toBe(systemFor("owner"));
  });
});
