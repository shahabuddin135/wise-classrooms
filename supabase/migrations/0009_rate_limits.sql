-- 0009_rate_limits.sql — DB-backed fixed-window rate limiter (BE-P7-01)
-- Works across serverless instances (unlike in-memory). Service-role only:
-- server actions call check_rate_limit via the admin client.

create table rate_limits (
  bucket       text primary key,
  count        integer not null default 0,
  window_start timestamptz not null default now()
);

create or replace function check_rate_limit(
  p_bucket text,
  p_max integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_count integer;
begin
  insert into rate_limits (bucket, count, window_start)
  values (p_bucket, 1, v_now)
  on conflict (bucket) do update set
    count = case
      when rate_limits.window_start < v_now - make_interval(secs => p_window_seconds)
      then 1 else rate_limits.count + 1 end,
    window_start = case
      when rate_limits.window_start < v_now - make_interval(secs => p_window_seconds)
      then v_now else rate_limits.window_start end
  returning count into v_count;

  return v_count <= p_max;
end;
$$;

revoke execute on function check_rate_limit(text, integer, integer)
  from public, anon, authenticated;

alter table rate_limits enable row level security; -- no policies: clients have no access
