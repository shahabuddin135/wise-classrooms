```slc
@block TASK BE-P12-01
priority: high
intent: "Find any class, assignment, announcement, resource or recording in a classroom in a keystroke, without search ever showing more than the pages would"
scope: phase-12
depends_on: BE-P11-01

content:
  index:
    migration: "0024_search.sql"
    table: "search_documents: one row per class/assignment/announcement/resource/media, with title, plain-text body, url_path, class, and the source's visibility flattened (is_visible, visible_from)"
    maintenance: "AFTER INSERT/UPDATE/DELETE triggers on the five source tables (SECURITY DEFINER search_sync → search_upsert); existing rows backfilled by the migration"
    matching: "tsvector with the 'simple' config (title weight A, body B) — no English stemming, so Urdu, names and code terms match as typed; every word matched as a prefix; pg_trgm word_similarity on titles for typos; ts_headline snippet with ⟦ ⟧ markers"
    p14: "The same rows are the source the assistant's knowledge index chunks from"

  security:
    rls: "Mirrors the source tables exactly: classroom teachers see everything; others see only published items (announcements only after publish_at) in portals they can read"
    query: "search_portal() is SECURITY INVOKER; operator characters and quotes are stripped and each word is passed as a quoted lexeme, so input can't change the query or raise an error"
    writes: "No write policies. search_upsert/search_sync EXECUTE revoked from public, anon AND authenticated — Supabase grants new functions to those roles directly, so revoking from PUBLIC alone would have left the writer callable as an RPC (found in review, verified with Supabase's default grants simulated)"
    api: "GET /api/search: UUID-validated portal resolved through RLS (unknown or private → 404), 100-char query cap, 120 requests/min per user (or IP), responses private no-store"
    rendering: "Snippet markers become <mark> elements in React; no HTML from the server is ever rendered"

  client:
    source: "src/components/search/search-palette.tsx in the portal top bar"
    open: "Ctrl/⌘ K anywhere, or / when not typing"
    fetching: "180 ms debounce; each keystroke aborts the previous request (a route handler, not a server action, so requests don't queue and can be cancelled); in-memory LRU of 40 queries for 30 s (src/lib/search/client-cache.ts)"
    empty_state: "Recent searches (removable), recently opened results, quick links to each section"
    results: "Grouped by kind with class and snippet; preview pane on desktop with kind, class, start/due time in the viewer's zone and snippet"
    history: "src/lib/search/history.ts — per classroom, localStorage only, every access guarded; stored links are only offered back if they are /p/ paths"

  pre_migration: "Before 0024 the API falls back to title matches on the source tables (same RLS), so search works in production today, less cleverly"

  verification:
    database: "PGlite: all source rows indexed; edits and deletes reflected immediately; prefix, body and typo matching; hostile input (operators, quotes, injection text) neither errors nor alters the query; drafts and future announcements hidden from students; outsiders and other classrooms get nothing; direct index writes refused; writer not executable under Supabase-style grants"
    unit: "LRU TTL/eviction, history dedupe/cap/per-portal/unsafe-link filtering/corrupt storage"
    end_to_end: "Browser against a production build: Ctrl+K, quick links, one request for six keystrokes, preview, student can't find a draft, cached repeat query, Enter opens, history remembered, clean empty state for hostile input, teacher finds drafts, 404/400/no-store at the API, signed-out visitor gets 404 for a private classroom"
@end
```
