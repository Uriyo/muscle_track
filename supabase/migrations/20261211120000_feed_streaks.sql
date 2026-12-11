-- Streaks on the Feed: your weekly streak (weeks in a row with 3+ workouts) next to your name on your posts, in
-- the people list and on your profile, only if you turn it on.
--
-- The app works the streak out from your own log and keeps a copy here while show_streak is on: how many weeks,
-- and the Monday of the latest week that counted. Readers show it only while that week is this week or last
-- week, so a streak that lapses disappears on its own, even if the app is never opened again. With show_streak
-- off (or never answered), nothing about your training is kept here.

alter table public.profiles
  -- null: not asked yet; false: no thanks; true: show it
  add column show_streak boolean,
  add column streak_weeks int check (streak_weeks between 1 and 1000),
  add column streak_week date check (extract(isodow from streak_week) = 1),
  add constraint profiles_streak_pair check ((streak_weeks is null) = (streak_week is null)),
  add constraint profiles_streak_shown check (coalesce(show_streak, false) or streak_weeks is null);

-- The read functions now also return the streak. Their result types change, so they're dropped and created again.

drop function public.feed(text, uuid, uuid, timestamptz, int);
create function public.feed(
  scope text default 'everyone',
  author uuid default null,
  single uuid default null,
  before timestamptz default null,
  page_size int default 20
)
returns table (
  id uuid,
  user_id uuid,
  handle text,
  display_name text,
  avatar_url text,
  streak_weeks int,
  streak_week date,
  kind text,
  source_id text,
  title text,
  caption text,
  stats jsonb,
  photo_path text,
  created_at timestamptz,
  props int,
  comments int,
  propped boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id, p.user_id, pr.handle, pr.display_name, pr.avatar_url, pr.streak_weeks, pr.streak_week, p.kind, p.source_id,
    p.title, p.caption, p.stats, p.photo_path, p.created_at,
    (select count(*) from public.props x where x.post_id = p.id)::int,
    (select count(*) from public.comments c where c.post_id = p.id)::int,
    exists (select 1 from public.props x where x.post_id = p.id and x.user_id = (select auth.uid()))
  from public.posts p
  join public.profiles pr on pr.user_id = p.user_id
  where (single is null or p.id = single)
    and (author is null or p.user_id = author)
    and (
      scope <> 'following'
      or p.user_id = (select auth.uid())
      or exists (select 1 from public.follows f where f.follower = (select auth.uid()) and f.followee = p.user_id)
    )
    and (before is null or p.created_at < before)
    and not exists (select 1 from public.reports r where r.reporter = (select auth.uid()) and r.post_id = p.id)
  order by p.created_at desc
  limit least(greatest(page_size, 1), 50)
$$;
revoke all on function public.feed(text, uuid, uuid, timestamptz, int) from public, anon;
grant execute on function public.feed(text, uuid, uuid, timestamptz, int) to authenticated;

drop function public.profile_card(text);
create function public.profile_card(h text)
returns table (
  user_id uuid,
  handle text,
  display_name text,
  bio text,
  avatar_url text,
  streak_weeks int,
  streak_week date,
  created_at timestamptz,
  posts int,
  followers int,
  following int,
  i_follow boolean,
  follows_me boolean,
  i_blocked boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    pr.user_id, pr.handle, pr.display_name, pr.bio, pr.avatar_url, pr.streak_weeks, pr.streak_week, pr.created_at,
    (select count(*) from public.posts p where p.user_id = pr.user_id)::int,
    (select count(*) from public.follows f where f.followee = pr.user_id)::int,
    (select count(*) from public.follows f where f.follower = pr.user_id)::int,
    exists (select 1 from public.follows f where f.follower = (select auth.uid()) and f.followee = pr.user_id),
    exists (select 1 from public.follows f where f.follower = pr.user_id and f.followee = (select auth.uid())),
    exists (select 1 from public.blocks b where b.blocker = (select auth.uid()) and b.blocked = pr.user_id)
  from public.profiles pr
  where pr.handle = lower(h)
$$;
revoke all on function public.profile_card(text) from public, anon;
grant execute on function public.profile_card(text) to authenticated;

drop function public.search_people(text);
create function public.search_people(q text)
returns table (user_id uuid, handle text, display_name text, avatar_url text, streak_weeks int, streak_week date, i_follow boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select pr.user_id, pr.handle, pr.display_name, pr.avatar_url, pr.streak_weeks, pr.streak_week,
    exists (select 1 from public.follows f where f.follower = (select auth.uid()) and f.followee = pr.user_id)
  from public.profiles pr
  where pr.user_id <> (select auth.uid())
    and (
      (btrim(coalesce(q, '')) = '' and exists (select 1 from public.posts p where p.user_id = pr.user_id))
      or (btrim(coalesce(q, '')) <> '' and (
        strpos(pr.handle, lower(btrim(ltrim(btrim(q), '@')))) > 0
        or strpos(lower(pr.display_name), lower(btrim(q))) > 0
      ))
    )
  order by
    (pr.handle = lower(btrim(ltrim(btrim(coalesce(q, '')), '@')))) desc,
    (select max(p.created_at) from public.posts p where p.user_id = pr.user_id) desc nulls last,
    pr.display_name
  limit 30
$$;
revoke all on function public.search_people(text) from public, anon;
grant execute on function public.search_people(text) to authenticated;
