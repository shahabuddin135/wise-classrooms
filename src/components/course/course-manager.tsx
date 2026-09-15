"use client";

import { useMemo, useState, useTransition } from "react";
import { BookOpen, ChevronDown, ChevronUp, EyeOff, FileText, Pencil, Plus, Trash2, Eye } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ContentSheet, RowMenu } from "@/components/content/content-sheet";
import { toast } from "@/components/ui/toast";
import {
  createModuleAction,
  deleteModuleAction,
  importCourseAction,
  reorderModulesAction,
  setModuleClassesAction,
  updateCourseIntroAction,
  updateModuleAction,
} from "@/lib/actions/course";
import { IMPORT_LIMITS, importCourseMarkdown } from "@/lib/course/import-markdown";
import { formatInZone, viewerTimeZone } from "@/lib/datetime";
import type { ActionResult } from "@/lib/errors";
import type { CourseModule, ModuleClass } from "@/lib/data/course";

function useAction() {
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const run = <T,>(fn: () => Promise<ActionResult<T>>, onOk: (d: T) => void) => {
    setFormError(null);
    setFieldErrors({});
    start(async () => {
      const res = await fn();
      if (res.ok) onOk(res.data);
      else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        setFormError(res.message);
      }
    });
  };
  return { pending, formError, fieldErrors, run };
}

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-4 border-t bg-popover px-4 py-3">
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : label}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

function ImportForm({ portalId, hasModules, onDone }: { portalId: string; hasModules: boolean; onDone: () => void }) {
  const [markdown, setMarkdown] = useState("");
  const [mode, setMode] = useState<"append" | "replace">(hasModules ? "append" : "replace");
  const [setIntro, setSetIntro] = useState(true);
  const { pending, formError, fieldErrors, run } = useAction();
  const preview = useMemo(() => (markdown.trim() ? importCourseMarkdown(markdown) : null), [markdown]);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => importCourseAction(portalId, { markdown, mode, set_intro: setIntro }),
          (d) => {
            toast(`Imported ${d.imported} module${d.imported === 1 ? "" : "s"}`, "success");
            onDone();
          }
        );
      }}
    >
      <FormError message={formError} />
      <p className="text-[13px] text-muted-foreground">
        Paste your course outline in Markdown, or pick a .md file. Each module starts with a heading such as
        <code className="mx-1 rounded bg-muted px-1">## Week 1 · Web foundations</code>. A list under “Learning outcomes”
        becomes the module&apos;s outcomes.
      </p>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="outline">Outline</Label>
          <label className="cursor-pointer text-xs font-medium text-primary hover:underline">
            Choose .md file
            <input
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (file.size > IMPORT_LIMITS.maxChars * 4) {
                  toast("That file is too large for an outline.", "error");
                  return;
                }
                try {
                  // Strict UTF-8, same rule as submitted Markdown.
                  const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
                  setMarkdown(text.slice(0, IMPORT_LIMITS.maxChars));
                } catch {
                  toast("That file isn't UTF-8 text. Save it as UTF-8 and try again.", "error");
                }
              }}
            />
          </label>
        </div>
        <Textarea
          id="outline"
          rows={10}
          value={markdown}
          onChange={(e) => setMarkdown(e.target.value)}
          maxLength={IMPORT_LIMITS.maxChars}
          className="font-mono text-[12px]"
          placeholder={"# My course\n\nWhat the course is about.\n\n## Week 1 · Topic\nSummary\n\n### Learning outcomes\n- …"}
        />
        <FieldError id="markdown-error" messages={fieldErrors.markdown} />
      </div>

      {preview ? (
        <div className="rounded-md border bg-muted/30 p-3 text-[13px]" aria-live="polite">
          {preview.modules.length === 0 ? (
            <p className="text-danger">{preview.warnings[0] ?? "No modules found."}</p>
          ) : (
            <>
              <p className="font-medium">
                {preview.courseTitle ? `${preview.courseTitle} · ` : ""}
                {preview.modules.length} module{preview.modules.length === 1 ? "" : "s"}
              </p>
              <ol className="mt-2 max-h-48 list-decimal space-y-1 overflow-y-auto pl-5">
                {preview.modules.map((m, i) => (
                  <li key={i}>
                    <span className="font-medium">{m.title}</span>
                    {m.outcomes.length ? <span className="text-muted-foreground"> · {m.outcomes.length} outcomes</span> : null}
                  </li>
                ))}
              </ol>
              {preview.warnings.map((w) => (
                <p key={w} className="mt-1 text-warning">
                  {w}
                </p>
              ))}
            </>
          )}
        </div>
      ) : null}

      {hasModules ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Existing modules</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="mode" checked={mode === "append"} onChange={() => setMode("append")} className="accent-primary" />
            Add these after the current modules
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="mode" checked={mode === "replace"} onChange={() => setMode("replace")} className="accent-primary" />
            Replace the current modules (classes stay, just unlinked)
          </label>
        </fieldset>
      ) : null}
      <label className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5">
        <span className="text-sm font-medium">Use the outline&apos;s introduction as the course introduction</span>
        <Switch checked={setIntro} onCheckedChange={setSetIntro} />
      </label>
      <Submit pending={pending} label={preview?.modules.length ? `Import ${preview.modules.length} modules` : "Import"} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Module form
// ---------------------------------------------------------------------------

function ModuleForm({
  portalId,
  module,
  classes,
  onDone,
}: {
  portalId: string;
  module?: CourseModule;
  classes: ModuleClass[];
  onDone: () => void;
}) {
  const { pending, formError, fieldErrors, run } = useAction();
  const [linked, setLinked] = useState<string[]>(() => classes.filter((c) => module && c.module_id === module.id).map((c) => c.id));
  const zone = viewerTimeZone();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const payload = {
          title: String(fd.get("title") ?? ""),
          summary: String(fd.get("summary") ?? "") || null,
          body_md: String(fd.get("body_md") ?? ""),
          outcomes: String(fd.get("outcomes") ?? "")
            .split("\n")
            .map((x) => x.replace(/^\s*[-*•]\s*/, "").trim())
            .filter(Boolean),
          is_published: fd.get("is_published") === "on",
        };
        run(
          async (): Promise<ActionResult<unknown>> => {
            const saved = module ? await updateModuleAction(portalId, module.id, payload) : await createModuleAction(portalId, payload);
            if (!saved.ok) return saved;
            const id = module ? module.id : (saved.data as { id: string }).id;
            return setModuleClassesAction(portalId, id, { class_ids: linked });
          },
          () => {
            toast(module ? "Module saved" : "Module added", "success");
            onDone();
          }
        );
      }}
    >
      <FormError message={formError} />
      <div className="space-y-1.5">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" defaultValue={module?.title ?? ""} required maxLength={200} placeholder="Week 4 · Python data structures" />
        <FieldError id="title-error" messages={fieldErrors.title} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="summary">Summary</Label>
        <Textarea id="summary" name="summary" rows={2} defaultValue={module?.summary ?? ""} maxLength={600} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="outcomes">Learning outcomes</Label>
        <Textarea
          id="outcomes"
          name="outcomes"
          rows={4}
          defaultValue={(module?.outcomes ?? []).join("\n")}
          placeholder={"One per line\nExplain…\nBuild…"}
        />
        <FieldError id="outcomes-error" messages={fieldErrors.outcomes} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="body_md">Details (Markdown)</Label>
        <Textarea id="body_md" name="body_md" rows={8} defaultValue={module?.body_md ?? ""} maxLength={50000} className="font-mono text-[12px]" />
      </div>
      {classes.length > 0 ? (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Classes that teach it</legend>
          <div className="scroll-slim max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
            {classes.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  className="accent-primary"
                  checked={linked.includes(c.id)}
                  onChange={(e) => setLinked((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)))}
                />
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                <span className="shrink-0 text-muted-foreground">{formatInZone(c.starts_at, zone, "date")}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <label className="flex items-center justify-between gap-4 rounded-md border px-3 py-2.5">
        <span className="text-sm font-medium">Visible to students</span>
        <Switch name="is_published" defaultChecked={module?.is_published ?? true} />
      </label>
      <Submit pending={pending} label={module ? "Save module" : "Add module"} />
    </form>
  );
}

function IntroForm({ portalId, intro, onDone }: { portalId: string; intro: string | null; onDone: () => void }) {
  const { pending, formError, run } = useAction();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const intro_md = String(new FormData(e.currentTarget).get("intro") ?? "");
        run(() => updateCourseIntroAction(portalId, { intro_md }), () => {
          toast("Introduction saved", "success");
          onDone();
        });
      }}
    >
      <FormError message={formError} />
      <div className="space-y-1.5">
        <Label htmlFor="intro">Introduction (Markdown)</Label>
        <Textarea id="intro" name="intro" rows={12} defaultValue={intro ?? ""} maxLength={20000} className="font-mono text-[12px]" />
      </div>
      <Submit pending={pending} label="Save introduction" />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Page controls
// ---------------------------------------------------------------------------

type Sheet = { kind: "import" } | { kind: "module"; module?: CourseModule } | { kind: "intro" } | null;

export function CourseToolbar({
  portalId,
  modules,
  classes,
  intro,
}: {
  portalId: string;
  modules: CourseModule[];
  classes: ModuleClass[];
  intro: string | null;
}) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const close = () => setSheet(null);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setSheet({ kind: "intro" })}>
        <FileText aria-hidden /> Introduction
      </Button>
      <Button size="sm" variant="outline" onClick={() => setSheet({ kind: "import" })}>
        <BookOpen aria-hidden /> Import outline
      </Button>
      <Button size="sm" onClick={() => setSheet({ kind: "module" })}>
        <Plus aria-hidden /> Add module
      </Button>
      <ContentSheet open={sheet?.kind === "import"} onOpenChange={(o) => !o && close()} title="Import a course outline">
        {sheet?.kind === "import" ? <ImportForm portalId={portalId} hasModules={modules.length > 0} onDone={close} /> : null}
      </ContentSheet>
      <ContentSheet open={sheet?.kind === "module"} onOpenChange={(o) => !o && close()} title="Add a module">
        {sheet?.kind === "module" ? <ModuleForm portalId={portalId} classes={classes} onDone={close} /> : null}
      </ContentSheet>
      <ContentSheet open={sheet?.kind === "intro"} onOpenChange={(o) => !o && close()} title="Course introduction">
        {sheet?.kind === "intro" ? <IntroForm portalId={portalId} intro={intro} onDone={close} /> : null}
      </ContentSheet>
    </>
  );
}

export function ModuleMenu({
  portalId,
  module,
  modules,
  classes,
}: {
  portalId: string;
  module: CourseModule;
  modules: CourseModule[];
  classes: ModuleClass[];
}) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pending, start] = useTransition();
  const index = modules.findIndex((m) => m.id === module.id);
  const move = (delta: number) => {
    const ids = modules.map((m) => m.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + delta, 0, moved!);
    start(async () => {
      const res = await reorderModulesAction(portalId, { ids });
      if (!res.ok) toast(res.message, "error");
    });
  };
  const act = (fn: () => Promise<ActionResult<unknown>>, ok: string) =>
    start(async () => {
      const res = await fn();
      toast(res.ok ? ok : res.message, res.ok ? "success" : "error");
    });

  return (
    <>
      <RowMenu label={`Manage ${module.title}`} disabled={pending}>
        <DropdownMenuItem onSelect={() => setEditing(true)}>
          <Pencil aria-hidden /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index <= 0} onSelect={() => move(-1)}>
          <ChevronUp aria-hidden /> Move up
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index >= modules.length - 1} onSelect={() => move(1)}>
          <ChevronDown aria-hidden /> Move down
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() =>
            act(
              () => updateModuleAction(portalId, module.id, { is_published: !module.is_published }),
              module.is_published ? "Hidden from students" : "Visible to students"
            )
          }
        >
          {module.is_published ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {module.is_published ? "Hide from students" : "Show to students"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
          <Trash2 aria-hidden /> Delete
        </DropdownMenuItem>
      </RowMenu>
      <ContentSheet open={editing} onOpenChange={setEditing} title={`Edit ${module.title}`}>
        {editing ? <ModuleForm portalId={portalId} module={module} classes={classes} onDone={() => setEditing(false)} /> : null}
      </ContentSheet>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {module.title}?</AlertDialogTitle>
            <AlertDialogDescription>The module is removed from the outline. Its classes and their work stay.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-danger text-white hover:bg-danger/90" onClick={() => act(() => deleteModuleAction(portalId, module.id), "Module deleted")}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

