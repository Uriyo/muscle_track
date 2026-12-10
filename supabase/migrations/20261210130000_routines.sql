-- Training days you can edit, and room for more days than push / pull / legs.
--
-- The starter plan lives in the app. A row here exists only for a day you've changed; resetting a
-- day to the starter plan soft-deletes its row (deleted = true) so your other devices reset too.

-- A workout's day was limited to push / pull / legs. Allow any short slug (upper, and later your own).
alter table public.workouts drop constraint if exists workouts_routine_id_check;
alter table public.workouts
  add constraint workouts_routine_id_check check (routine_id ~ '^[a-z0-9-]{1,40}$');

create table public.routines (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null check (id ~ '^[a-z0-9-]{1,40}$'),
  -- [{ "exerciseId": "bench-press", "sets": 4, "reps": [6, 8], "alt": "db-bench-press" }, …] in order
  items       jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 40),
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create index routines_user_updated on public.routines (user_id, updated_at);

create trigger routines_touch before insert or update on public.routines
  for each row execute function public.touch_updated_at();

alter table public.routines enable row level security;

create policy "Users manage their own routines" on public.routines
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.routines from anon;
grant select, insert, update, delete on public.routines to authenticated;
