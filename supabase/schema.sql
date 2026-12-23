-- Everything the fitness tracker stores online. Run once in Supabase: SQL Editor > New query > paste > Run.
-- It is one transaction: if any line fails, nothing is created.
--
-- Every row belongs to one login (user_id). The phone or computer makes the ids, so a retried upload
-- updates the same row instead of adding a copy. Rows are never deleted, only marked deleted, so the
-- deletion reaches the other device too. There are no links (foreign keys) between these tables on
-- purpose: a set may upload before its workout after a dropped connection, and must not be refused.
begin;

create table public.settings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  start_date date not null,
  dumbbells jsonb not null,
  rest_main numeric not null,
  rest_other numeric not null,
  updated_at bigint not null,           -- when it was edited, in milliseconds, by the device's clock
  rev bigint not null default 0,        -- set by the database; devices ask for "everything after rev N"
  primary key (user_id, id)
);

create table public.program_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  weekday integer not null,             -- 0 = Monday
  title text not null,
  kind text not null,
  cardio jsonb,
  updated_at bigint not null,
  rev bigint not null default 0,
  primary key (user_id, id)
);

create table public.program_exercises (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  day_id text not null,
  "order" integer not null,
  exercise_id text not null,
  type text not null,
  sets integer not null,
  start_weight numeric,
  fixed_reps jsonb,
  updated_at bigint not null,
  rev bigint not null default 0,
  primary key (user_id, id)
);

create table public.sessions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  slot text,
  week integer not null,
  date date not null,
  title text not null,
  kind text not null,
  status text not null,
  started_at bigint,
  finished_at bigint,
  note text not null,
  cardio_plan jsonb,
  deleted boolean not null,
  updated_at bigint not null,
  rev bigint not null default 0,
  primary key (user_id, id)
);

-- What was planned is stored beside what was done, so editing the program never changes history.
create table public.session_exercises (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  session_id text not null,
  "order" integer not null,
  exercise_id text not null,
  target jsonb not null,
  planned_exercise_id text not null,
  planned jsonb not null,
  note text not null,
  deleted boolean not null,
  updated_at bigint not null,
  rev bigint not null default 0,
  primary key (user_id, id)
);

create table public.sets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  session_id text not null,
  session_exercise_id text not null,
  exercise_id text not null,
  kind text not null,
  weight numeric,                       -- null = bodyweight or band
  reps numeric not null,
  rir numeric,
  logged_at bigint not null,
  deleted boolean not null,
  updated_at bigint not null,
  rev bigint not null default 0,
  primary key (user_id, id)
);

create table public.cardio (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  session_id text not null,
  date date not null,
  type text not null,
  minutes numeric not null,
  speed numeric,
  incline numeric,
  distance numeric,
  effort numeric,
  intervals numeric,
  deleted boolean not null,
  updated_at bigint not null,
  rev bigint not null default 0,
  primary key (user_id, id)
);

create table public.guides (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  cues text not null,
  video jsonb,
  painful boolean,
  deleted boolean not null,
  updated_at bigint not null,
  rev bigint not null default 0,
  primary key (user_id, id)
);

create sequence public.sync_rev;

-- Runs before every write. An edit that isn't newer than what is stored is dropped: the latest edit wins,
-- whatever order devices reconnect in. Accepted rows get the next rev number.
create function public.keep_latest() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  -- One write at a time per person, so rev numbers become visible in order and no device skips one.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;
  end if;
  new.rev := pg_catalog.nextval('public.sync_rev');
  return new;
end $$;

-- Nobody may use these by default. A signed-in person may read, add and change their own rows only.
revoke all on sequence public.sync_rev from public, anon, authenticated;
grant usage on sequence public.sync_rev to authenticated;
revoke all on function public.keep_latest() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['settings', 'program_days', 'program_exercises', 'sessions', 'session_exercises', 'sets', 'cardio', 'guides'] loop
    execute format('create index %I on public.%I (user_id, rev)', t || '_rev', t);
    execute format('create trigger keep_latest before insert or update on public.%I for each row execute function public.keep_latest()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy "read own rows" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "add own rows" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "change own rows" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

commit;
