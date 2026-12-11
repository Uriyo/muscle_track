-- Yoga flows you make yourself (Library → Yoga → Make a flow), synced like your training days.
-- Built-in flows live in the app. Also: a yoga session logged from a flow keeps the flow's name.

create table public.yoga_flows (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 40 and name !~ '[[:cntrl:]]'),
  -- what a session of it is logged as (yoga styles in src/data/cardio.ts)
  style       text not null check (style in ('yoga', 'hatha', 'vinyasa', 'power-yoga', 'yin', 'stretching', 'mobility')),
  -- [{ "pose": "downward-dog", "sec": 30, "side": "right" }, …] in order
  steps       jsonb not null check (
                jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 60 and octet_length(steps::text) <= 8000),
  created_at  timestamptz not null default now(),
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now()
);

create index yoga_flows_user_updated on public.yoga_flows (user_id, updated_at);

create trigger yoga_flows_touch before insert or update on public.yoga_flows
  for each row execute function public.touch_updated_at();

alter table public.yoga_flows enable row level security;

create policy "Users manage their own yoga flows" on public.yoga_flows
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.yoga_flows from anon;
grant select, insert, update, delete on public.yoga_flows to authenticated;

-- "Sun Salutation A, 6 min" in Body → Yoga.
alter table public.cardio_sessions
  add column title text check (char_length(title) <= 60 and title !~ '[[:cntrl:]]');
