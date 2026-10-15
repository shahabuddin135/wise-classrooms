-- ---------------------------------------------------------------------------
-- 0031 — Fees (MEMORY D47)
--
-- Fees are tracked and confirmed, not processed. A classroom has one fee plan;
-- billing a period creates one due per student; a payment is either recorded
-- by a teacher (confirmed at once) or claimed by the student with a screenshot
-- (pending until a teacher decides). A confirmed payment gets the classroom's
-- next receipt number. A mistaken one is voided, never deleted, so the
-- numbering stays honest.
--
-- Money is integer minor units (paisa, cents) beside an ISO currency code, so
-- nothing is ever a float.
--
-- Every write goes through the functions below. The tables have select
-- policies and nothing else: what a student may claim, what a teacher may
-- confirm and what a guest may not do are decided here, once.
-- ---------------------------------------------------------------------------

create type fee_cycle as enum ('monthly', 'once');
create type fee_due_status as enum ('open', 'paid', 'waived', 'cancelled');
create type fee_payment_status as enum ('pending', 'confirmed', 'rejected', 'void');
create type fee_payment_method as enum ('cash', 'bank', 'easypaisa', 'jazzcash', 'raast', 'card', 'other');

-- One plan per classroom. For 'monthly', starts_on is the first month billed
-- and due_day the day of the month; for 'once', starts_on is the due date.
create table fee_plans (
  portal_id    uuid primary key references portals (id) on delete cascade,
  currency     text not null default 'PKR' check (currency ~ '^[A-Z]{3}$'),
  amount_minor bigint not null check (amount_minor between 0 and 100000000000),
  cycle        fee_cycle not null default 'monthly',
  due_day      smallint not null default 10 check (due_day between 1 and 28),
  starts_on    date not null default (date_trunc('month', now()))::date,
  instructions text check (instructions is null or char_length(instructions) <= 1000),
  is_active    boolean not null default true,
  next_receipt integer not null default 1 check (next_receipt >= 1),
  created_by   uuid references profiles (id) on delete set null,
  updated_by   uuid references profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger fee_plans_set_updated_at
  before update on fee_plans
  for each row execute function set_updated_at();

-- A student's own fee: a different amount, or none at all.
create table fee_students (
  portal_id    uuid not null references portals (id) on delete cascade,
  user_id      uuid not null references profiles (id) on delete cascade,
  amount_minor bigint check (amount_minor is null or amount_minor between 0 and 100000000000),
  waived       boolean not null default false,
  note         text check (note is null or char_length(note) <= 300),
  updated_by   uuid references profiles (id) on delete set null,
  updated_at   timestamptz not null default now(),
  primary key (portal_id, user_id)
);

-- What one student owes for one period. The amount is fixed when billed:
-- changing the plan later changes the next bill, not this one.
create table fee_dues (
  id           uuid primary key default gen_random_uuid(),
  portal_id    uuid not null references portals (id) on delete cascade,
  user_id      uuid not null references profiles (id) on delete cascade,
  period       text not null check (period ~ '^([0-9]{4}-(0[1-9]|1[0-2])|once)$'),
  label        text not null check (char_length(label) between 1 and 60),
  amount_minor bigint not null check (amount_minor between 0 and 100000000000),
  currency     text not null check (currency ~ '^[A-Z]{3}$'),
  due_on       date not null,
  status       fee_due_status not null default 'open',
  note         text check (note is null or char_length(note) <= 300),
  created_by   uuid references profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (portal_id, user_id, period),
  unique (portal_id, id)
);

create index fee_dues_portal_period_idx on fee_dues (portal_id, period);
create index fee_dues_user_idx on fee_dues (user_id);

create trigger fee_dues_set_updated_at
  before update on fee_dues
  for each row execute function set_updated_at();

-- Money that changed hands, or that a student says did.
create table fee_payments (
  id           uuid primary key default gen_random_uuid(),
  portal_id    uuid not null references portals (id) on delete cascade,
  due_id       uuid not null,
  user_id      uuid not null references profiles (id) on delete cascade,
  amount_minor bigint not null check (amount_minor between 1 and 100000000000),
  method       fee_payment_method not null,
  reference    text check (reference is null or char_length(reference) <= 120),
  paid_on      date not null,
  proof_path   text check (proof_path is null or char_length(proof_path) <= 300),
  status       fee_payment_status not null,
  source       text not null check (source in ('student', 'teacher')),
  receipt_no   integer,
  note         text check (note is null or char_length(note) <= 300),
  recorded_by  uuid references profiles (id) on delete set null,
  decided_by   uuid references profiles (id) on delete set null,
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  -- A payment can only point at a due of its own classroom.
  foreign key (portal_id, due_id) references fee_dues (portal_id, id) on delete cascade,
  unique (portal_id, receipt_no),
  -- A receipt number exists exactly when money was confirmed (or confirmed and later voided).
  check ((status in ('confirmed', 'void')) = (receipt_no is not null))
);

create index fee_payments_due_idx on fee_payments (due_id);
create index fee_payments_portal_status_idx on fee_payments (portal_id, status);
create index fee_payments_user_idx on fee_payments (user_id);

-- ---------------------------------------------------------------------------
-- RLS — read only. A student sees their own fee rows (even after leaving the
-- class, so old receipts stay theirs); a teacher sees the classroom's. The
-- plan (amount and how to pay) is for every member.
-- ---------------------------------------------------------------------------
alter table fee_plans enable row level security;
alter table fee_students enable row level security;
alter table fee_dues enable row level security;
alter table fee_payments enable row level security;

create policy fee_plans_select on fee_plans for select using (is_portal_member(portal_id));
create policy fee_students_select on fee_students for select using (user_id = auth.uid() or is_active_admin(portal_id));
create policy fee_dues_select on fee_dues for select using (user_id = auth.uid() or is_active_admin(portal_id));
create policy fee_payments_select on fee_payments for select using (user_id = auth.uid() or is_active_admin(portal_id));

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable through the API).
-- ---------------------------------------------------------------------------

-- A teacher of this classroom, on a saved account. Money needs an owner who
-- can always sign back in (MEMORY D46).
create or replace function fees_assert_teacher(p_portal uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  if not is_active_admin(p_portal) then raise exception 'FORBIDDEN'; end if;
  if is_guest() then raise exception 'SAVE_ACCOUNT'; end if;
end;
$$;

-- Paid when confirmed payments cover the amount; open otherwise. A waived or
-- cancelled due is the teacher's decision and is left alone.
create or replace function fees_refresh_due(p_due uuid)
returns fee_dues
language plpgsql
security definer
set search_path = public
as $$
declare
  v_due  fee_dues;
  v_paid bigint;
begin
  select * into v_due from fee_dues where id = p_due for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_due.status in ('waived', 'cancelled') then return v_due; end if;

  select coalesce(sum(amount_minor), 0) into v_paid
    from fee_payments where due_id = p_due and status = 'confirmed';

  update fee_dues
     set status = case when v_paid >= v_due.amount_minor then 'paid'::fee_due_status else 'open'::fee_due_status end
   where id = p_due
  returning * into v_due;
  return v_due;
end;
$$;

-- The next receipt number for a classroom, taken atomically.
create or replace function fees_next_receipt(p_portal uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_no integer;
begin
  update fee_plans set next_receipt = next_receipt + 1
   where portal_id = p_portal
  returning next_receipt - 1 into v_no;
  if v_no is null then raise exception 'NO_PLAN'; end if;
  return v_no;
end;
$$;

revoke execute on function fees_assert_teacher(uuid) from public, anon, authenticated;
revoke execute on function fees_refresh_due(uuid) from public, anon, authenticated;
revoke execute on function fees_next_receipt(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- FEE-01 — save the plan.
-- ---------------------------------------------------------------------------
create or replace function fees_save_plan(
  p_portal       uuid,
  p_amount_minor bigint,
  p_currency     text,
  p_cycle        fee_cycle,
  p_due_day      integer,
  p_starts_on    date,
  p_instructions text,
  p_active       boolean default true
)
returns fee_plans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan fee_plans;
begin
  perform fees_assert_teacher(p_portal);
  if p_amount_minor is null or p_amount_minor < 0 or p_amount_minor > 100000000000
     or p_currency is null or p_currency !~ '^[A-Z]{3}$'
     or p_cycle is null or p_due_day is null or p_due_day not between 1 and 28
     or p_starts_on is null
     or char_length(coalesce(p_instructions, '')) > 1000 then
    raise exception 'INVALID_PLAN';
  end if;

  insert into fee_plans (portal_id, currency, amount_minor, cycle, due_day, starts_on, instructions, is_active, created_by, updated_by)
  values (
    p_portal, p_currency, p_amount_minor, p_cycle, p_due_day,
    case when p_cycle = 'monthly' then (date_trunc('month', p_starts_on))::date else p_starts_on end,
    nullif(btrim(coalesce(p_instructions, '')), ''),
    coalesce(p_active, true), auth.uid(), auth.uid()
  )
  on conflict (portal_id) do update
     set currency     = excluded.currency,
         amount_minor = excluded.amount_minor,
         cycle        = excluded.cycle,
         due_day      = excluded.due_day,
         starts_on    = excluded.starts_on,
         instructions = excluded.instructions,
         is_active    = excluded.is_active,
         updated_by   = auth.uid()
  returning * into v_plan;
  return v_plan;
end;
$$;

-- ---------------------------------------------------------------------------
-- FEE-02 — one student's own fee (a different amount, or waived).
-- ---------------------------------------------------------------------------
create or replace function fees_set_student(
  p_portal       uuid,
  p_user         uuid,
  p_amount_minor bigint,
  p_waived       boolean,
  p_note         text default null
)
returns fee_students
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row fee_students;
begin
  perform fees_assert_teacher(p_portal);
  if not exists (
    select 1 from portal_members
     where portal_id = p_portal and user_id = p_user and status = 'active' and role = 'student'
  ) then raise exception 'NOT_MEMBER'; end if;
  if p_amount_minor is not null and (p_amount_minor < 0 or p_amount_minor > 100000000000) then
    raise exception 'BAD_AMOUNT';
  end if;

  insert into fee_students (portal_id, user_id, amount_minor, waived, note, updated_by)
  values (p_portal, p_user, p_amount_minor, coalesce(p_waived, false), nullif(btrim(coalesce(p_note, '')), ''), auth.uid())
  on conflict (portal_id, user_id) do update
     set amount_minor = excluded.amount_minor,
         waived       = excluded.waived,
         note         = excluded.note,
         updated_by   = auth.uid(),
         updated_at   = now()
  returning * into v_row;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- FEE-03 — bill a period: one due per active student who has none yet.
-- Running it again bills only late joiners, so it is the same button for both.
-- ---------------------------------------------------------------------------
create or replace function fees_bill(p_portal uuid, p_period text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan   fee_plans;
  v_month  date;
  v_due_on date;
  v_label  text;
  v_count  integer := 0;
begin
  perform fees_assert_teacher(p_portal);
  select * into v_plan from fee_plans where portal_id = p_portal;
  if not found then raise exception 'NO_PLAN'; end if;
  if not v_plan.is_active then raise exception 'PLAN_INACTIVE'; end if;

  if v_plan.cycle = 'once' then
    if p_period is distinct from 'once' then raise exception 'BAD_PERIOD'; end if;
    v_due_on := v_plan.starts_on;
    v_label := 'Course fee';
  else
    if p_period is null or p_period !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then raise exception 'BAD_PERIOD'; end if;
    v_month := to_date(p_period || '-01', 'YYYY-MM-DD');
    -- Not before the plan starts, and not more than a month ahead.
    if v_month < (date_trunc('month', v_plan.starts_on))::date
       or v_month > (date_trunc('month', now()) + interval '1 month')::date then
      raise exception 'BAD_PERIOD';
    end if;
    v_due_on := v_month + (v_plan.due_day - 1);
    v_label := to_char(v_month, 'FMMonth YYYY');
  end if;

  insert into fee_dues (portal_id, user_id, period, label, amount_minor, currency, due_on, status, created_by)
  select p_portal,
         m.user_id,
         p_period,
         v_label,
         coalesce(s.amount_minor, v_plan.amount_minor),
         v_plan.currency,
         v_due_on,
         case
           when coalesce(s.waived, false) or coalesce(s.amount_minor, v_plan.amount_minor) = 0
             then 'waived'::fee_due_status
           else 'open'::fee_due_status
         end,
         auth.uid()
    from portal_members m
    left join fee_students s on s.portal_id = m.portal_id and s.user_id = m.user_id
   where m.portal_id = p_portal
     and m.status = 'active'
     and m.role = 'student'
  on conflict (portal_id, user_id, period) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- FEE-04 — a teacher records money received: confirmed at once, numbered.
-- ---------------------------------------------------------------------------
create or replace function fees_record_payment(
  p_due          uuid,
  p_amount_minor bigint,
  p_method       fee_payment_method,
  p_reference    text,
  p_paid_on      date,
  p_note         text default null
)
returns fee_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_due fee_dues;
  v_pay fee_payments;
begin
  select * into v_due from fee_dues where id = p_due;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform fees_assert_teacher(v_due.portal_id);
  if v_due.status in ('waived', 'cancelled') then raise exception 'DUE_CLOSED'; end if;
  if v_due.status = 'paid' then raise exception 'ALREADY_PAID'; end if;
  if p_amount_minor is null or p_amount_minor < 1 or p_amount_minor > 100000000000 then raise exception 'BAD_AMOUNT'; end if;
  if p_paid_on is not null and (p_paid_on > current_date + 1 or p_paid_on < date '2000-01-01') then raise exception 'BAD_DATE'; end if;

  insert into fee_payments (portal_id, due_id, user_id, amount_minor, method, reference, paid_on,
                            status, source, receipt_no, note, recorded_by, decided_by, decided_at)
  values (v_due.portal_id, v_due.id, v_due.user_id, p_amount_minor, p_method,
          nullif(btrim(coalesce(p_reference, '')), ''), coalesce(p_paid_on, current_date),
          'confirmed', 'teacher', fees_next_receipt(v_due.portal_id),
          nullif(btrim(coalesce(p_note, '')), ''), auth.uid(), auth.uid(), now())
  returning * into v_pay;

  perform fees_refresh_due(v_due.id);
  return v_pay;
end;
$$;

-- ---------------------------------------------------------------------------
-- FEE-05 — the student says "I've paid", optionally with a screenshot.
-- The proof's storage key must be one the server minted for this student and
-- this due; the action has already checked the bytes.
-- ---------------------------------------------------------------------------
create or replace function fees_claim_payment(
  p_due          uuid,
  p_amount_minor bigint,
  p_method       fee_payment_method,
  p_reference    text,
  p_paid_on      date,
  p_proof_path   text default null
)
returns fee_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_due     fee_dues;
  v_pay     fee_payments;
  v_pending integer;
begin
  if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_due from fee_dues where id = p_due;
  -- Someone else's due is "not found", not "forbidden": it is not theirs to know about.
  if not found or v_due.user_id <> auth.uid() then raise exception 'NOT_FOUND'; end if;
  if not is_portal_member(v_due.portal_id) then raise exception 'FORBIDDEN'; end if;
  if v_due.status <> 'open' then raise exception 'DUE_CLOSED'; end if;
  if p_amount_minor is null or p_amount_minor < 1 or p_amount_minor > 100000000000 then raise exception 'BAD_AMOUNT'; end if;
  if p_paid_on is not null and (p_paid_on > current_date + 1 or p_paid_on < date '2000-01-01') then raise exception 'BAD_DATE'; end if;
  if p_proof_path is not null and (
       position('..' in p_proof_path) > 0
       or p_proof_path not like v_due.portal_id::text || '/' || auth.uid()::text || '/fees/' || v_due.id::text || '/%'
     ) then
    raise exception 'INVALID_PROOF';
  end if;

  select count(*) into v_pending from fee_payments where due_id = p_due and status = 'pending';
  if v_pending >= 3 then raise exception 'TOO_MANY_CLAIMS'; end if;

  insert into fee_payments (portal_id, due_id, user_id, amount_minor, method, reference, paid_on,
                            proof_path, status, source, recorded_by)
  values (v_due.portal_id, v_due.id, auth.uid(), p_amount_minor, p_method,
          nullif(btrim(coalesce(p_reference, '')), ''), coalesce(p_paid_on, current_date),
          p_proof_path, 'pending', 'student', auth.uid())
  returning * into v_pay;
  return v_pay;
end;
$$;

-- ---------------------------------------------------------------------------
-- FEE-06 — a teacher confirms (numbered receipt) or rejects (with a reason).
-- ---------------------------------------------------------------------------
create or replace function fees_decide_payment(p_payment uuid, p_confirm boolean, p_reason text default null)
returns fee_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay fee_payments;
  v_due fee_dues;
begin
  select * into v_pay from fee_payments where id = p_payment for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform fees_assert_teacher(v_pay.portal_id);
  if v_pay.status <> 'pending' then raise exception 'NOT_PENDING'; end if;

  if coalesce(p_confirm, false) then
    select * into v_due from fee_dues where id = v_pay.due_id;
    if v_due.status in ('waived', 'cancelled') then raise exception 'DUE_CLOSED'; end if;
    update fee_payments
       set status = 'confirmed',
           receipt_no = fees_next_receipt(v_pay.portal_id),
           decided_by = auth.uid(),
           decided_at = now()
     where id = p_payment
    returning * into v_pay;
    perform fees_refresh_due(v_pay.due_id);
  else
    update fee_payments
       set status = 'rejected',
           note = nullif(btrim(coalesce(p_reason, '')), ''),
           decided_by = auth.uid(),
           decided_at = now()
     where id = p_payment
    returning * into v_pay;
  end if;
  return v_pay;
end;
$$;

-- ---------------------------------------------------------------------------
-- FEE-07 — waive, cancel or reopen a due. 'paid' only ever comes from payments.
-- ---------------------------------------------------------------------------
create or replace function fees_set_due(p_due uuid, p_status fee_due_status, p_note text default null)
returns fee_dues
language plpgsql
security definer
set search_path = public
as $$
declare
  v_due fee_dues;
begin
  select * into v_due from fee_dues where id = p_due for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform fees_assert_teacher(v_due.portal_id);
  if p_status is null or p_status = 'paid' then raise exception 'BAD_STATUS'; end if;
  if p_status = 'cancelled' and exists (
    select 1 from fee_payments where due_id = p_due and status = 'confirmed'
  ) then raise exception 'HAS_PAYMENTS'; end if;

  update fee_dues
     set status = p_status,
         note = coalesce(nullif(btrim(coalesce(p_note, '')), ''), note)
   where id = p_due
  returning * into v_due;

  if p_status = 'open' then
    v_due := fees_refresh_due(p_due);
  end if;
  return v_due;
end;
$$;

-- ---------------------------------------------------------------------------
-- FEE-08 — void a confirmed payment recorded by mistake. It keeps its receipt
-- number (marked void) and stops counting; the due reopens if it now falls short.
-- ---------------------------------------------------------------------------
create or replace function fees_void_payment(p_payment uuid, p_reason text)
returns fee_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay fee_payments;
begin
  select * into v_pay from fee_payments where id = p_payment for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform fees_assert_teacher(v_pay.portal_id);
  if v_pay.status <> 'confirmed' then raise exception 'NOT_CONFIRMED'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED'; end if;

  update fee_payments
     set status = 'void',
         note = left(btrim(p_reason), 300),
         decided_by = auth.uid(),
         decided_at = now()
   where id = p_payment
  returning * into v_pay;

  perform fees_refresh_due(v_pay.due_id);
  return v_pay;
end;
$$;

-- Functions are executable by PUBLIC unless revoked, and anon inherits PUBLIC,
-- so revoking from anon alone would change nothing.
revoke execute on function fees_save_plan(uuid, bigint, text, fee_cycle, integer, date, text, boolean) from public, anon;
revoke execute on function fees_set_student(uuid, uuid, bigint, boolean, text) from public, anon;
revoke execute on function fees_bill(uuid, text) from public, anon;
revoke execute on function fees_record_payment(uuid, bigint, fee_payment_method, text, date, text) from public, anon;
revoke execute on function fees_claim_payment(uuid, bigint, fee_payment_method, text, date, text) from public, anon;
revoke execute on function fees_decide_payment(uuid, boolean, text) from public, anon;
revoke execute on function fees_set_due(uuid, fee_due_status, text) from public, anon;
revoke execute on function fees_void_payment(uuid, text) from public, anon;
grant execute on function fees_save_plan(uuid, bigint, text, fee_cycle, integer, date, text, boolean) to authenticated;
grant execute on function fees_set_student(uuid, uuid, bigint, boolean, text) to authenticated;
grant execute on function fees_bill(uuid, text) to authenticated;
grant execute on function fees_record_payment(uuid, bigint, fee_payment_method, text, date, text) to authenticated;
grant execute on function fees_claim_payment(uuid, bigint, fee_payment_method, text, date, text) to authenticated;
grant execute on function fees_decide_payment(uuid, boolean, text) to authenticated;
grant execute on function fees_set_due(uuid, fee_due_status, text) to authenticated;
grant execute on function fees_void_payment(uuid, text) to authenticated;

-- In-app only (not in the email list): the student when billed or decided,
-- the teachers when a student says they've paid.
alter type notification_type add value if not exists 'fee_due';
alter type notification_type add value if not exists 'fee_claimed';
alter type notification_type add value if not exists 'fee_confirmed';
alter type notification_type add value if not exists 'fee_rejected';
