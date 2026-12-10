-- Gym Log cloud storage.
--
-- The app is local-first: the phone keeps the working copy in IndexedDB and syncs here
-- in the background. Every row belongs to one user and row-level security keeps it private.
-- Deletes are soft (deleted = true) so other devices learn about them when they pull.
-- updated_at is set by the server on every write and is the pull cursor.

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Workouts --------------------------------------------------------------------

create table public.workouts (
  id            uuid primary key,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  started_at    timestamptz not null,
  ended_at      timestamptz,
  routine_id    text check (routine_id in ('push', 'pull', 'legs')),
  -- exercises shown on the workout screen, in order (including ones with no sets yet)
  exercise_ids  text[] not null default '{}',
  deleted       boolean not null default false,
  updated_at    timestamptz not null default now(),
  unique (id, user_id)
);

create index workouts_user_updated on public.workouts (user_id, updated_at);

-- Sets ------------------------------------------------------------------------

create table public.sets (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id   uuid not null,
  exercise_id  text not null,
  -- kg; for bodyweight exercises this is added weight
  weight_kg    numeric(6, 2) not null check (weight_kg >= 0),
  -- reps, or seconds for timed exercises such as planks
  reps         numeric(6, 1) not null check (reps > 0),
  warmup       boolean not null default false,
  logged_at    timestamptz not null,
  deleted      boolean not null default false,
  updated_at   timestamptz not null default now(),
  -- the workout must belong to the same user
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);

create index sets_user_updated on public.sets (user_id, updated_at);
create index sets_workout on public.sets (workout_id);

-- Exercises you create (built-in ones live in the app) --------------------------

create table public.custom_exercises (
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id                 text not null,
  name               text not null check (length(name) between 1 and 80),
  equipment          text not null check (equipment in ('barbell', 'dumbbell', 'cable', 'machine', 'bodyweight')),
  primary_regions    text[] not null check (cardinality(primary_regions) > 0),
  secondary_regions  text[] not null default '{}',
  rest_sec           integer not null check (rest_sec between 0 and 900),
  unit               text not null check (unit in ('reps', 'seconds')),
  deleted            boolean not null default false,
  updated_at         timestamptz not null default now(),
  primary key (user_id, id)
);

create index custom_exercises_user_updated on public.custom_exercises (user_id, updated_at);

-- Body weight: one entry per day --------------------------------------------------

create table public.body_weights (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  kg          numeric(5, 1) not null check (kg between 20 and 400),
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);

create index body_weights_user_updated on public.body_weights (user_id, updated_at);

-- AI calls: one row per Gemini request, for a per-user daily limit ------------------

create table public.ai_calls (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('insights', 'voice')),
  created_at  timestamptz not null default now()
);

create index ai_calls_user_created on public.ai_calls (user_id, created_at);

-- updated_at triggers -------------------------------------------------------------

create trigger workouts_touch before insert or update on public.workouts
  for each row execute function public.touch_updated_at();
create trigger sets_touch before insert or update on public.sets
  for each row execute function public.touch_updated_at();
create trigger custom_exercises_touch before insert or update on public.custom_exercises
  for each row execute function public.touch_updated_at();
create trigger body_weights_touch before insert or update on public.body_weights
  for each row execute function public.touch_updated_at();

-- Row-level security: each user sees and changes only their own rows ---------------

alter table public.workouts         enable row level security;
alter table public.sets             enable row level security;
alter table public.custom_exercises enable row level security;
alter table public.body_weights     enable row level security;
alter table public.ai_calls         enable row level security;

create policy "Users manage their own workouts" on public.workouts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own sets" on public.sets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own exercises" on public.custom_exercises
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own weights" on public.body_weights
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- AI calls can be recorded and counted, never edited or deleted (so the limit holds).
create policy "Users read their own AI calls" on public.ai_calls
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users record their own AI calls" on public.ai_calls
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Table access: signed-in users only. Nothing for anonymous visitors. --------------

revoke all on public.workouts, public.sets, public.custom_exercises, public.body_weights, public.ai_calls from anon;
grant select, insert, update, delete on public.workouts, public.sets, public.custom_exercises, public.body_weights to authenticated;
grant select, insert on public.ai_calls to authenticated;
