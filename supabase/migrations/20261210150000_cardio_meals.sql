-- Cardio and sport sessions, and meals (protein), synced like the rest. Meal photos are never stored: only the numbers.

create table public.cardio_sessions (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  started_at   timestamptz not null,
  -- cardio and sports (see CARDIO_TYPES in src/lib/cardio.ts)
  type         text not null check (type in (
                 'walk', 'run', 'cycle', 'row', 'elliptical', 'stairs', 'swim', 'hike', 'skipping', 'hiit',
                 'badminton', 'cricket', 'football', 'tennis', 'table-tennis', 'basketball', 'volleyball',
                 'yoga', 'dance', 'other')),
  minutes      numeric(5, 1) not null check (minutes > 0 and minutes <= 600),
  distance_km  numeric(6, 2) check (distance_km >= 0 and distance_km <= 500),
  -- the workout it was part of (a treadmill finisher), if any
  workout_id   uuid,
  deleted      boolean not null default false,
  updated_at   timestamptz not null default now()
);

create table public.meals (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_at    timestamptz not null,
  name        text not null check (length(name) between 1 and 120),
  protein_g   numeric(5, 1) not null check (protein_g >= 0 and protein_g <= 500),
  calories    integer check (calories >= 0 and calories <= 10000),
  -- how it was logged: a photo estimate, a quick +g button, or typed in
  source      text not null check (source in ('photo', 'quick', 'manual')),
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now()
);

create index cardio_sessions_user_updated on public.cardio_sessions (user_id, updated_at);
create index meals_user_updated on public.meals (user_id, updated_at);

create trigger cardio_sessions_touch before insert or update on public.cardio_sessions
  for each row execute function public.touch_updated_at();
create trigger meals_touch before insert or update on public.meals
  for each row execute function public.touch_updated_at();

alter table public.cardio_sessions enable row level security;
alter table public.meals enable row level security;

create policy "Users manage their own cardio" on public.cardio_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own meals" on public.meals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.cardio_sessions, public.meals from anon;
grant select, insert, update, delete on public.cardio_sessions, public.meals to authenticated;

-- Meal estimates count towards the coach's daily limit.
alter table public.ai_calls drop constraint if exists ai_calls_kind_check;
alter table public.ai_calls add constraint ai_calls_kind_check check (kind in ('insights', 'voice', 'meal'));
