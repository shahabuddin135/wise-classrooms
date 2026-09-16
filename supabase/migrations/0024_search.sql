-- 0024_search.sql — classroom search index (R2 P12)
--
-- One row per searchable thing (class, assignment, announcement, resource,
-- media), kept current by triggers on the source tables, so search never runs
-- five ILIKE scans and never drifts from the content. Later (P14) the same rows
-- are the source the course assistant's knowledge index is built from.
--
-- Security model — the index must never be a side door:
--   * reads are protected by RLS that mirrors the source tables exactly: a
--     teacher of the classroom sees everything; anyone else sees only what the
--     source table would show them (published, and for announcements only
--     once publish_at has passed), and only for portals they may read;
--   * search_portal() is SECURITY INVOKER, so that RLS applies to every query;
--   * nobody writes the index directly: there are no write policies, and only
--     the SECURITY DEFINER trigger functions below maintain it.
--
-- Matching: Postgres full-text search with the 'simple' configuration (no
-- English stemming, so Urdu, code terms and names match as typed), prefix
-- matching on every word for type-ahead, and pg_trgm word similarity on titles
-- so a typo still finds the thing.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create table search_documents (
  id               uuid primary key default gen_random_uuid(),
  portal_id        uuid not null references portals (id) on delete cascade,
  kind             text not null,
  source_id        uuid not null,
  class_session_id uuid,
  title            text not null,
  body             text not null default '',
  -- Where the result opens, relative to /p/{slug}/.
  url_path         text not null,
  -- The source's own visibility rule, flattened.
  is_visible       boolean not null,
  visible_from     timestamptz,
  -- A class's start or an assignment's due date, for the preview.
  starts_at        timestamptz,
  updated_at       timestamptz not null default now(),
  tsv tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', left(coalesce(body, ''), 20000)), 'B')
  ) stored,
  constraint search_documents_kind check (kind in ('class', 'assignment', 'announcement', 'resource', 'media')),
  unique (kind, source_id)
);

create index search_documents_portal_idx on search_documents (portal_id);
create index search_documents_tsv_idx on search_documents using gin (tsv);
create index search_documents_title_trgm_idx on search_documents using gin (title extensions.gin_trgm_ops);

alter table search_documents enable row level security;
create policy search_documents_select on search_documents for select using (
  is_active_admin(portal_id)
  or (
    is_visible
    and (visible_from is null or visible_from <= now())
    and portal_published_readable(portal_id)
  )
);

-- ---------------------------------------------------------------------------
-- Maintenance
-- ---------------------------------------------------------------------------

create or replace function search_upsert(
  p_portal uuid, p_kind text, p_source uuid, p_class uuid, p_title text, p_body text,
  p_url text, p_visible boolean, p_visible_from timestamptz, p_starts timestamptz
) returns void
language sql
security definer
set search_path = public
as $$
  insert into search_documents (portal_id, kind, source_id, class_session_id, title, body, url_path, is_visible, visible_from, starts_at, updated_at)
  values (p_portal, p_kind, p_source, p_class, coalesce(p_title, ''), coalesce(p_body, ''), p_url, p_visible, p_visible_from, p_starts, now())
  on conflict (kind, source_id) do update set
    portal_id = excluded.portal_id,
    class_session_id = excluded.class_session_id,
    title = excluded.title,
    body = excluded.body,
    url_path = excluded.url_path,
    is_visible = excluded.is_visible,
    visible_from = excluded.visible_from,
    starts_at = excluded.starts_at,
    updated_at = now();
$$;
-- Supabase grants EXECUTE on new functions to anon and authenticated directly
-- (not via PUBLIC), which would expose this writer as an RPC anyone could call
-- to plant results in any classroom. Only the trigger path may use it.
revoke all on function search_upsert(uuid, text, uuid, uuid, text, text, text, boolean, timestamptz, timestamptz) from public, anon, authenticated;

create or replace function search_sync() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text := tg_argv[0];
begin
  if tg_op = 'DELETE' then
    delete from search_documents where kind = v_kind and source_id = old.id;
    return old;
  end if;

  if v_kind = 'class' then
    perform search_upsert(new.portal_id, 'class', new.id, new.id, new.title, coalesce(new.topic, ''),
      'classes/' || new.id, new.is_published, null, new.starts_at);
  elsif v_kind = 'assignment' then
    perform search_upsert(new.portal_id, 'assignment', new.id, new.class_session_id, new.title,
      concat_ws(E'\n', new.summary, new.instructions),
      'a/' || new.id, new.status = 'published', null, new.due_at);
  elsif v_kind = 'announcement' then
    perform search_upsert(new.portal_id, 'announcement', new.id, null, new.title, new.body,
      'announcements', new.status = 'published', new.publish_at, null);
  elsif v_kind = 'resource' then
    perform search_upsert(new.portal_id, 'resource', new.id, new.class_session_id, new.title,
      concat_ws(E'\n', new.description, new.category), 'resources', new.status = 'published', null, null);
  elsif v_kind = 'media' then
    perform search_upsert(new.portal_id, 'media', new.id, new.class_session_id, new.title,
      concat_ws(E'\n', new.caption, new.category), 'media', new.status = 'published', null, null);
  end if;
  return new;
end;
$$;
revoke all on function search_sync() from public, anon, authenticated;

create trigger search_sync_class after insert or update or delete on class_sessions
  for each row execute function search_sync('class');
create trigger search_sync_assignment after insert or update or delete on assignments
  for each row execute function search_sync('assignment');
create trigger search_sync_announcement after insert or update or delete on announcements
  for each row execute function search_sync('announcement');
create trigger search_sync_resource after insert or update or delete on resources
  for each row execute function search_sync('resource');
create trigger search_sync_media after insert or update or delete on media_items
  for each row execute function search_sync('media');

-- Backfill what already exists.
select search_upsert(portal_id, 'class', id, id, title, coalesce(topic, ''), 'classes/' || id, is_published, null, starts_at) from class_sessions;
select search_upsert(portal_id, 'assignment', id, class_session_id, title, concat_ws(E'\n', summary, instructions), 'a/' || id, status = 'published', null, due_at) from assignments;
select search_upsert(portal_id, 'announcement', id, null, title, body, 'announcements', status = 'published', publish_at, null) from announcements;
select search_upsert(portal_id, 'resource', id, class_session_id, title, concat_ws(E'\n', description, category), 'resources', status = 'published', null, null) from resources;
select search_upsert(portal_id, 'media', id, class_session_id, title, concat_ws(E'\n', caption, category), 'media', status = 'published', null, null) from media_items;

-- ---------------------------------------------------------------------------
-- Query
-- ---------------------------------------------------------------------------

-- Words of the query, each matched as a prefix ("assig" finds "assignment").
-- Operators and quotes are stripped and every word is passed as a quoted
-- lexeme, so no input can change the query's structure or raise a syntax error.
create or replace function search_portal(p_portal uuid, p_query text, p_limit integer default 20)
returns table (
  kind text,
  source_id uuid,
  class_session_id uuid,
  title text,
  snippet text,
  url_path text,
  starts_at timestamptz,
  rank real
)
language plpgsql
stable
security invoker
set search_path = public, extensions
as $$
declare
  v_clean text := btrim(regexp_replace(left(coalesce(p_query, ''), 100), '[&|!():*<>''"\\\s]+', ' ', 'g'));
  v_tsq tsquery;
begin
  if v_clean = '' then
    return;
  end if;
  select to_tsquery('simple', string_agg(format('%L', lower(w)) || ':*', ' & '))
    into v_tsq
    from unnest(string_to_array(v_clean, ' ')) as w
    where w <> '';

  return query
  select d.kind, d.source_id, d.class_session_id, d.title,
         ts_headline('simple', left(d.body, 4000), v_tsq,
           'StartSel=⟦, StopSel=⟧, MaxWords=26, MinWords=8, ShortWord=2, MaxFragments=1') as snippet,
         d.url_path, d.starts_at,
         (ts_rank(d.tsv, v_tsq) + word_similarity(v_clean, d.title) * 0.4)::real as rank
  from search_documents d
  where d.portal_id = p_portal
    and (d.tsv @@ v_tsq or word_similarity(v_clean, d.title) >= 0.45)
  order by rank desc, d.updated_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;
