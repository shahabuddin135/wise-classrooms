-- =========================================================================
-- Wise Classrooms — schedule the reminder job with Supabase Cron
-- =========================================================================
--
-- Runs GET /api/cron/reminders on a schedule, which sends:
--   * "class starting soon"  reminders
--   * "class is live now"    pings as the Join button opens
--   * "assignment due soon"  nudges
--
-- WHY THIS FILE IS NOT A MIGRATION
-- It needs two values that must never live in the repo (your site URL and your
-- CRON_SECRET), and it enables extensions that a local `supabase start` may not
-- have. So it is run ONCE, by hand, in the Supabase SQL Editor — not by
-- `supabase db push`. Nothing else in the app depends on it.
--
-- WHY SUPABASE CRON RATHER THAN VERCEL CRON
-- Vercel's Hobby plan caps cron at one run per day and rejects anything more
-- frequent at deploy time. Supabase Cron (pg_cron) runs every 5 minutes — or
-- every 30 seconds — on the free plan, which is what makes a "class starts in
-- 20 minutes" reminder actually arrive 20 minutes before class.
--
-- HOW TO RUN
--   1. Deploy the app first — Supabase calls it over the public internet.
--   2. Open Supabase Dashboard → SQL Editor.
--   3. Replace the two {PLACEHOLDER} values in STEP 2 and run STEP 1 → 3.
--   4. Check STEP 4 after a few minutes to confirm it is firing.
-- =========================================================================


-- -------------------------------------------------------------------------
-- STEP 1 — Enable the two extensions
-- -------------------------------------------------------------------------
-- pg_cron schedules the job; pg_net lets Postgres make the HTTPS call.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;


-- -------------------------------------------------------------------------
-- STEP 2 — Store the URL and the secret in Vault
-- -------------------------------------------------------------------------
-- Vault keeps them encrypted at rest, so the scheduled command below contains a
-- lookup rather than the secret itself — `select * from cron.job` never shows
-- your token.
--
-- Replace both placeholders:
--   {SITE_URL}     your deployed origin, e.g. https://classrooms.example.com
--   {CRON_SECRET}  the exact value of the CRON_SECRET env var on your host
--
-- Re-running this is safe: it updates the existing secret instead of failing.

do $$
declare
  v_url    text := '{SITE_URL}/api/cron/reminders';
  v_secret text := '{CRON_SECRET}';
  v_id     uuid;
begin
  if v_url like '%{SITE_URL}%' or v_secret like '%{CRON_SECRET}%' then
    raise exception 'Replace the {SITE_URL} and {CRON_SECRET} placeholders before running this.';
  end if;

  select id into v_id from vault.secrets where name = 'wise_reminders_url';
  if v_id is null then
    perform vault.create_secret(v_url, 'wise_reminders_url', 'Wise Classrooms reminder endpoint');
  else
    perform vault.update_secret(v_id, v_url);
  end if;

  select id into v_id from vault.secrets where name = 'wise_cron_secret';
  if v_id is null then
    perform vault.create_secret(v_secret, 'wise_cron_secret', 'Bearer token for the reminder endpoint');
  else
    perform vault.update_secret(v_id, v_secret);
  end if;
end;
$$;


-- -------------------------------------------------------------------------
-- STEP 3 — Schedule it
-- -------------------------------------------------------------------------
-- Every 5 minutes. Pair this with REMINDER_WINDOW_MINUTES unset (30) on the app
-- so classes are announced ~30 minutes ahead.
--
-- The timeout matters: pg_net defaults to 2 SECONDS, which a cold serverless
-- function will blow through every time. 30s is generous. If a run does time
-- out, nothing is lost or duplicated — the route claims each reminder's
-- timestamp column before sending, so whatever it didn't reach is simply picked
-- up by the next run.

select cron.unschedule('wise-classrooms-reminders')
where exists (select 1 from cron.job where jobname = 'wise-classrooms-reminders');

select cron.schedule(
  'wise-classrooms-reminders',
  '*/5 * * * *',
  $job$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'wise_reminders_url'),
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'wise_cron_secret')
    ),
    timeout_milliseconds := 30000
  );
  $job$
);


-- -------------------------------------------------------------------------
-- STEP 4 — Verify (run these separately, a few minutes later)
-- -------------------------------------------------------------------------

-- Is the job registered?
--   select jobname, schedule, active from cron.job where jobname = 'wise-classrooms-reminders';

-- Did pg_cron run it? (This only says the SQL ran — not that the HTTP call
-- succeeded, because pg_net is fire-and-forget.)
--   select status, return_message, start_time
--     from cron.job_run_details
--    where jobid = (select jobid from cron.job where jobname = 'wise-classrooms-reminders')
--    order by start_time desc
--    limit 10;

-- Did the endpoint actually answer? Look for status_code 200 and a JSON body
-- like {"ok":true,...}. A 401 means CRON_SECRET doesn't match the app's env var.
-- Rows here are kept for 6 hours.
--   select status_code, content, error_msg, timed_out, created
--     from net._http_response
--    order by created desc
--    limit 10;


-- -------------------------------------------------------------------------
-- To stop it
-- -------------------------------------------------------------------------
--   select cron.unschedule('wise-classrooms-reminders');
--
-- To rotate the secret: change CRON_SECRET on your host, then re-run STEP 2.
-- The schedule itself doesn't need touching — it reads from Vault each run.
