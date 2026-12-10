-- Push notifications: which phones to notify, what to remind you about, and rest alerts booked on the server.
-- The schedule that sends them is in the next migration.

-- One row per phone/browser that turned notifications on. The endpoint is the address the browser's push
-- service gave it; p256dh and auth are the keys the message is encrypted with (only that browser can read it).
create table public.push_subscriptions (
  endpoint    text primary key check (endpoint ~ '^https://'),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index push_subscriptions_user on public.push_subscriptions (user_id);

-- Your reminder choices. Times are local to `timezone`; weekdays are 0 = Sunday … 6 = Saturday.
create table public.reminder_settings (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  timezone       text not null default 'UTC' check (length(timezone) between 1 and 64),
  workout_on     boolean not null default true,
  workout_days   smallint[] not null default '{1,3,5,6}' check (workout_days <@ '{0,1,2,3,4,5,6}'),
  workout_time   time not null default '18:00',
  streak_on      boolean not null default true,
  weigh_in_on    boolean not null default false,
  weigh_in_time  time not null default '08:00',
  wrapped_on     boolean not null default true,
  rest_on        boolean not null default true,
  -- kind → local date it was last sent ("2026-12-10"), so each reminder goes out once a day
  last_sent      jsonb not null default '{}',
  updated_at     timestamptz not null default now()
);

-- A rest alert booked by the app when a rest starts, sent by the server if the app can't (it was frozen or
-- closed). The app deletes it when it shows the alert itself, so you never get two. One per person and kind.
create table public.scheduled_pushes (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind      text not null check (kind in ('rest')),
  send_at   timestamptz not null,
  -- only this phone gets it (the one that started the rest)
  endpoint  text not null,
  payload   jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 3000),
  primary key (user_id, kind)
);

create index scheduled_pushes_due on public.scheduled_pushes (send_at);

create trigger push_subscriptions_touch before update on public.push_subscriptions
  for each row execute function public.touch_updated_at();
create trigger reminder_settings_touch before insert or update on public.reminder_settings
  for each row execute function public.touch_updated_at();

alter table public.push_subscriptions enable row level security;
alter table public.reminder_settings  enable row level security;
alter table public.scheduled_pushes   enable row level security;

create policy "Users manage their own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own reminder settings" on public.reminder_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own scheduled pushes" on public.scheduled_pushes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.push_subscriptions, public.reminder_settings, public.scheduled_pushes from anon;
grant select, insert, update, delete on public.push_subscriptions, public.reminder_settings, public.scheduled_pushes to authenticated;
