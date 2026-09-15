```slc
@block TASK BE-P13-01
priority: medium
intent: "Give the course a structure — modules with outcomes, linked to the classes that teach them — ready for the owner's outline and for the assistant to explain"
scope: phase-13
depends_on: BE-P12-01

content:
  database:
    migration: "0025_course_catalogue.sql"
    tables: "course_modules (position, title, summary, Markdown body, outcomes[], is_published); portals.course_intro_md; class_sessions.module_id (composite same-portal FK, ON DELETE SET NULL on the column)"
    rls: "Same as classes: published modules readable where the portal is, drafts teacher-only, writes teacher-only"
    search: "Modules join search_documents (kind 'module', link course#module-{id}), searchable by summary, outcomes and body with the same visibility"
    verified: "PGlite: cross-portal link refused, outcome cap, deleting a module keeps classes, RLS for student/teacher/outsider, module search incl. hidden drafts"

  import:
    source: "src/lib/course/import-markdown.ts (pure; import-markdown.test.ts)"
    rules: "Module level = shallowest heading level that repeats; a single higher heading = course title; text before the first module = introduction; a list under 'Learning outcomes'/'Objectives'/'You will learn'/'Goals' = outcomes; first paragraph = summary; headings inside code fences ignored; CRLF/BOM tolerated; caps on size, modules, outcomes"
    safety: "Text in, text out. Raw HTML stays literal and is only rendered through SafeMarkdown; plain fields strip tags"
    action: "importCourseAction: append or replace. Replace inserts the new modules BEFORE deleting the old ones, so a failed import never leaves an empty outline"
    pdf: "Not imported automatically. PDF text extraction is a parser attack surface for little gain; the owner's PDF is converted to Markdown once, then imported"

  page:
    route: "/p/[slug]/course (sidebar: Classroom › Course)"
    students: "Introduction, numbered modules with summary, 'You'll be able to' outcomes, linked classes with dates, expandable details"
    teachers: "Introduction editor, Import outline (paste or .md file, strict UTF-8, live preview of detected modules and warnings), Add module, per-module Edit (outcomes one per line, Markdown details, link classes), Move up/down, Hide/Show, Delete"
    pre_migration: "Page explains that migration 0025 is needed (teachers) or that no outline is published (students); actions return the same message"

  waiting_on_owner: "The course catalogue itself (Markdown or PDF)"
@end
```
