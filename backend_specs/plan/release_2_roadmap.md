# Release 2 — Roadmap (P8–P14)

> Classes-first LMS: content organised by class, fast optimistic UI, a smart
> scheduler, search, a course catalogue, and a course assistant that keeps
> itself current. Phases are ordered by **dependency**, so each one is the
> foundation the next builds on and nothing has to be reworked later.
> Scope unlock recorded in MEMORY D27.

## Why this order

Everything downstream reads content *by class*: class pages, calendar,
search results, and the assistant's knowledge. So the class model lands first
(P8). The cache and optimistic-UI layer comes next (P9), because its cache tags
must be keyed on portal **and** class — building it on the old flat queries
would mean rebuilding it. Search (P12) defines the index the assistant (P14)
chunks from, and the catalogue (P13) supplies the structure the assistant
explains, so both precede it. Secure submissions (P10) depend on nothing
after P9 and are pulled forward because students are blocked today.

```
P8 class containers ──► P9 speed + caching ──┬─► P10 secure submissions
                                             ├─► P11 smart scheduler + calendar
                                             └─► P12 search ──► P13 catalogue ──► P14 assistant
```

```slc
@block PLAN release_2_roadmap
priority: high
intent: "Dependency-ordered R2 phases with the design decisions each one fixes"
scope: global
depends_on: MEMORY.memory

content:
  phases:
    - id: P8
      name: "Cleanup + class containers"
      status_source: "tasks/task_index.task_index"
      depends_on: []
      delivers:
        - "Remove the broken scheduler panel, weekly generator and their actions; keep class_sessions data and the countdown"
        - "Nullable class_session_id on assignments/resources/media_items; composite FK (portal_id, class_session_id) so cross-portal attach is impossible at the DB level"
        - "ON DELETE SET NULL (class_session_id): deleting a class returns its work to portal-wide, never deletes it"
        - "ClassScope on the existing list queries (undefined=all, null=portal-wide, id=one class) — one query path, one row shape"
        - "getClassWithContent read + setContentClassAction (admin-only, FK-backed)"
      done_when: "Migrations 0001–0021 apply in order; cross-portal attach rejected with 23503; class delete detaches without data loss"

    - id: P9
      name: "Speed, caching, class pages"
      depends_on: [P8]
      root_cause: >
        Every manage board shares ONE useTransition, so one click disables every
        button until the server action and a full router.refresh() finish; there
        is no optimistic state anywhere; and Next.js dispatches a client's server
        actions serially, so rapid clicks queue behind each other.
      delivers:
        - "Tagged server cache: portal:{id}, portal:{id}:{kind}, class:{id}. Every mutation invalidates exactly its tags; blanket router.refresh() removed"
        - "useOptimisticList hook (create/update/delete/reorder/publish) with per-row pending and rollback-on-error"
        - "Inline editing for admins on the class and portal pages; separate Manage screen reduced to settings"
        - "Class detail page /p/[slug]/c/[classId]; portal page reorganised around classes"
        - "shadcn/ui primitives vendored into the repo (see ui_components)"

    - id: P10
      name: "Secure submission formats"
      depends_on: [P9]
      delivers:
        - "Accept .md, .docx, .pdf alongside images, per-assignment"
        - "Verify the stored bytes server-side; never trust client-declared mime or size (current gap: both are accepted as sent)"
      security:
        all: "Magic-byte sniff; per-file and per-submission size caps enforced on the stored object; private bucket + short-lived signed URLs (D8)"
        docx: >
          DOCX is a ZIP. Inspect the central directory WITHOUT inflating: cap entry
          count, total declared uncompressed size, and per-entry compression ratio
          (zip-bomb defence); reject path-traversal names, nested archives,
          vbaProject.bin and macroEnabled content types (renamed .docm).
        pdf: "PDFs can carry JavaScript: never render in our origin. Serve via signed URL with Content-Disposition: attachment and X-Content-Type-Options: nosniff"
        md: "Must be valid UTF-8; rendered only as sanitised restricted Markdown, never raw HTML"

    - id: P11
      name: "Smart scheduler + calendar"
      depends_on: [P9]
      design:
        - "class_series stores an RRULE and an IANA timezone; occurrences are computed in that zone so DST lands on the right wall-clock time, then stored as absolute instants"
        - "Occurrences are real class_sessions rows — they must be, because content attaches to them (P8)"
        - "Editing a series updates only future, unmodified occurrences; editing one occurrence detaches it as an exception (the calendar-app model)"
        - "Cancel/move keeps its reason and history on the row"
        - "Supabase Realtime on class_sessions: countdown and calendar update live when a class moves"
      ui: "Calendar component chosen from MIT-licensed options at phase start"

    - id: P12
      name: "Search"
      depends_on: [P9]
      design:
        - "search_documents index over classes/assignments/resources/media/announcements, maintained by triggers"
        - "Postgres full-text search + pg_trgm for typo-tolerant suggestions"
        - "RLS-safe: carries portal_id and visibility so a student never sees a draft in results"
        - "Designed as the chunk source for the P14 knowledge index"
      client:
        - "Command palette (cmdk) with a preview pane"
        - "Debounced input; AbortController cancels superseded requests so stale results never overwrite fresh ones"
        - "In-memory LRU of recent query results with a short TTL, invalidated by the same tags as P9"
        - "Search history in localStorage only — it never leaves the device; clearable"

    - id: P13
      name: "Course catalogue"
      depends_on: [P12]
      blocked_on: "Owner supplies the catalogue (Markdown or PDF)"
      design:
        - "course_modules table; class_sessions.module_id added as a nullable column (additive, no rework of P8)"
        - "Importer: Markdown parsed directly; PDF text extracted server-side first"

    - id: P14
      name: "Voyagers course assistant + knowledge pipeline"
      depends_on: [P12, P13]
      blocked_on: "Owner chooses the LLM provider and the embeddings provider (API keys + cost)"
      design:
        - "Vercel AI SDK with tool calling; model chosen against current provider docs at phase start"
        - "Tools run as the ASKING student through RLS — the assistant can only see what that student can see"
        - "pgvector knowledge_chunks(portal_id, source_type, source_id, content_hash, embedding)"
        - "Pipeline: content triggers write to an indexing_jobs outbox; a worker embeds only rows whose content_hash changed; deletes propagate. New classes and assignments become known without manual steps"
      guardrails:
        - "No grading or marking of student work (CONTEXT non-goal: AI grading)"
        - "Never reveals another student's submissions or feedback"
        - "Cites the class/assignment/resource it answers from; says so when it doesn't know"
        - "Per-student rate limit and per-portal cost cap"

  ui_components:
    choice: "shadcn/ui (already named in CONSTRAINTS) + cmdk"
    why_safe: >
      shadcn copies component source into the repo instead of installing a
      runtime package, so every line is committed and reviewable and nothing
      changes under us on an npm update. Primitives are Radix (MIT, widely
      audited). Versions pinned; no third-party registries beyond the official one.

  open_decisions:
    - "P13: catalogue file (owner will provide)"
    - "P14: LLM provider + key; embeddings provider + key"
@end
```
