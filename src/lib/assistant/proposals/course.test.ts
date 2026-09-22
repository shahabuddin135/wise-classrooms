import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = {
  createModuleAction: vi.fn(),
  updateModuleAction: vi.fn(),
  deleteModuleAction: vi.fn(),
  setModuleClassesAction: vi.fn(),
  updateCourseIntroAction: vi.fn(),
  updateLessonAction: vi.fn(),
  setQuizPublishedAction: vi.fn(),
};
vi.mock("@/lib/actions/course", () => ({
  createModuleAction: (...a: unknown[]) => actions.createModuleAction(...a),
  updateModuleAction: (...a: unknown[]) => actions.updateModuleAction(...a),
  deleteModuleAction: (...a: unknown[]) => actions.deleteModuleAction(...a),
  setModuleClassesAction: (...a: unknown[]) => actions.setModuleClassesAction(...a),
  updateCourseIntroAction: (...a: unknown[]) => actions.updateCourseIntroAction(...a),
}));
vi.mock("@/lib/actions/lessons", () => ({
  updateLessonAction: (...a: unknown[]) => actions.updateLessonAction(...a),
  setQuizPublishedAction: (...a: unknown[]) => actions.setQuizPublishedAction(...a),
}));

import { courseModuleTool, lessonTool, type CourseLookups } from "./course";
import { isRefusal, type Prepared, type Refusal } from "./types";
import { newProposal } from "./token";
import type { ToolContext } from "../tool-types";

const ctx: ToolContext = { portalId: "portal-1", slug: "voyagers", role: "owner", timeZone: "Asia/Karachi", userId: "teacher-1" };
const MOD = "99999999-9999-4999-8999-999999999991";
const OTHER = "99999999-9999-4999-8999-999999999992";
const C1 = "c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1";
const C2 = "c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2";
const C3 = "c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3";
const L = "1e551111-1111-4111-8111-111111111111";

function world(over: Partial<CourseLookups> = {}): CourseLookups {
  const classes = [
    { id: C1, title: "Class 1", module_id: MOD },
    { id: C2, title: "Class 2", module_id: null },
    { id: C3, title: "Class 3", module_id: OTHER },
  ];
  return {
    findClass: async () => null,
    activeStudents: async () => 24,
    emailOn: () => true,
    now: () => Date.now(),
    findModule: async (_c, id) => (id === MOD ? { id, title: "World 1 · Signal Belt", summary: null, body_md: "", outcomes: ["Explain a request"], is_published: true } : null),
    moduleClasses: async (_c, id) => classes.filter((c) => c.module_id === id).map(({ id: i, title }) => ({ id: i, title })),
    classModules: async (_c, ids) => classes.filter((c) => ids.includes(c.id)),
    findLesson: async (_c, id) => (id === L ? { id, title: "Loops", summary: "for and while", body_md: "A loop repeats.", practice_md: "Print 1 to 5.", urdu_md: "لوپ", estimated_minutes: 20, is_published: true } : null),
    lessonQuiz: async (_c, id) => (id === L ? { id: "quiz-1", is_published: true } : null),
    ...over,
  };
}
const ok = async (p: Promise<Prepared | Refusal>) => {
  const r = await p;
  if (isRefusal(r)) throw new Error(`refused: ${r.why}`);
  return r;
};
const no = async (p: Promise<Prepared | Refusal>) => {
  const r = await p;
  if (!isRefusal(r)) throw new Error("expected a refusal");
  return r;
};
const mod = (input: unknown) => courseModuleTool(world()).prepare(ctx, input);
const les = (input: unknown) => lessonTool(world()).prepare(ctx, input);

describe("propose_course_module", () => {
  it("adds classes by default, naming who joins and who is taken from another module", async () => {
    const p = await ok(mod({ op: "link_classes", module_id: MOD, class_ids: [C2, C3] }));
    expect(p.input).toEqual({ module_id: MOD, class_ids: [C1, C2, C3] });
    expect(p.summary[0]).toBe("Joining “World 1 · Signal Belt”: Class 2, Class 3");
    expect(p.warnings).toEqual(["Taken from another module: Class 3."]);
  });

  it("replace sends exactly the given list and says who leaves", async () => {
    const p = await ok(mod({ op: "link_classes", module_id: MOD, class_ids: [C2], mode: "replace" }));
    expect(p.input).toEqual({ module_id: MOD, class_ids: [C2] });
    expect(p.summary).toContain("Leaving it: Class 1");
  });

  it("refuses classes from elsewhere, and a list that changes nothing", async () => {
    expect((await no(mod({ op: "link_classes", module_id: MOD, class_ids: ["deadbeef-dead-4bee-8bee-deadbeefdead"] }))).why).toMatch(/Not classes in this classroom/);
    expect((await no(mod({ op: "link_classes", module_id: MOD, class_ids: [C1] }))).why).toMatch(/already exactly/);
  });

  it("shows a rewritten description and introduction in full", async () => {
    const body = "Everything a request carries.\n\nHeaders, then a body.";
    expect((await ok(mod({ op: "update", module_id: MOD, body }))).details).toEqual([{ label: "Description", text: body }]);
    expect((await ok(mod({ op: "set_intro", intro: "Welcome.\n\nStart with World 1." }))).details).toEqual([{ label: "Introduction", text: "Welcome.\n\nStart with World 1." }]);
  });

  it("deleting a module keeps its classes", async () => {
    expect((await ok(mod({ op: "delete", module_id: MOD }))).summary.join(" ")).toMatch(/stay on the schedule/);
  });

  it("an edit never slips in defaults (it would unpublish or clear outcomes)", async () => {
    expect((await ok(mod({ op: "update", module_id: MOD, title: "World 1 · The Signal Belt" }))).input).toEqual({ module_id: MOD, patch: { title: "World 1 · The Signal Belt" } });
  });
});

describe("propose_lesson", () => {
  it("shows a rewrite's size and first line, and flags the course style", async () => {
    const p = await ok(les({ op: "update", lesson_id: L, body: "Loops repeat code — like a playlist on repeat.\n\nMore text." }));
    expect(p.summary[0]).toMatch(/^Lesson text: 15 characters → \d+ characters, starting “Loops repeat code — like a playlist on repeat\.”/);
    expect(p.warnings).toContain("The new text uses em dashes, which the course writing style avoids.");
    expect(p.warnings).toContain("Students reading this lesson see the new text straight away.");
  });

  it("puts each rewritten text on the card in full, one click away", async () => {
    const body = "Loops repeat code.\n\n~~~py\nfor i in range(3):\n    print(i)\n~~~";
    const p = await ok(les({ op: "update", lesson_id: L, body, urdu: "لوپ ایک کام کو بار بار کرتا ہے۔", summary: "Short." }));
    expect(p.details).toEqual([
      { label: "Lesson text", text: body },
      { label: "Urdu recap", text: "لوپ ایک کام کو بار بار کرتا ہے۔" },
    ]);
    // A title change alone has nothing to read in full.
    expect((await ok(les({ op: "update", lesson_id: L, title: "Loops, again" }))).details).toEqual([]);
  });

  it("checks that the Urdu recap is in Urdu script", async () => {
    expect((await ok(les({ op: "update", lesson_id: L, urdu: "Loop ek kaam dohrata hai." }))).warnings).toContain("The Urdu recap isn't in Urdu script.");
    expect((await ok(les({ op: "update", lesson_id: L, urdu: "لوپ ایک کام کو بار بار کرتا ہے۔" }))).warnings).not.toContain("The Urdu recap isn't in Urdu script.");
  });

  it("hides and shows the quiz, refusing what is already so", async () => {
    expect((await ok(les({ op: "hide_quiz", lesson_id: L }))).input).toEqual({ lesson_id: L, quiz_id: "quiz-1", published: false });
    expect((await no(les({ op: "show_quiz", lesson_id: L }))).why).toMatch(/already shown/);
  });

  it("needs a lesson from this classroom", async () => {
    expect((await no(les({ op: "publish" }))).why).toBe("lesson_id is required.");
    expect((await no(les({ op: "publish", lesson_id: L }))).why).toMatch(/already visible/);
  });

  describe("approval runs the course's own actions", () => {
    beforeEach(() => Object.values(actions).forEach((f) => f.mockReset().mockResolvedValue({ ok: true, data: { id: "m-new" } })));
    const run = async (tool: ReturnType<typeof lessonTool>, input: unknown) => {
      const p = (await tool.prepare(ctx, input)) as Prepared;
      return tool.execute(newProposal({ portal_id: "portal-1", slug: "voyagers", user_id: "teacher-1", tool: tool.definition.name, ...p }));
    };
    it("edits the lesson text byte for byte", async () => {
      const body = "Loops repeat code.\n\n~~~py\nfor i in range(3):\n    print(i)\n~~~";
      await run(lessonTool(world()), { op: "update", lesson_id: L, body });
      expect(actions.updateLessonAction).toHaveBeenCalledWith("portal-1", L, { body_md: body });
    });
    it("hides the quiz through setQuizPublishedAction", async () => {
      await run(lessonTool(world()), { op: "hide_quiz", lesson_id: L });
      expect(actions.setQuizPublishedAction).toHaveBeenCalledWith("portal-1", "quiz-1", false);
    });
    it("links classes through setModuleClassesAction with the full final list", async () => {
      await run(courseModuleTool(world()), { op: "link_classes", module_id: MOD, class_ids: [C2] });
      expect(actions.setModuleClassesAction).toHaveBeenCalledWith("portal-1", MOD, { class_ids: [C1, C2] });
    });
  });
});
