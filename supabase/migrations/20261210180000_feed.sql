-- The Feed: an open community. Anyone signed in can find you by name or handle, follow you and see what you
-- share, and only that: a post is a copy of the stats you chose to share, and your log, weight and food stay
-- private under their own rules. Nothing here is visible without signing in.
--
-- Safety for an open community: blocking (both ways: neither of you sees the other's posts, props or comments,
-- and follows between you are removed), reporting (a reported post or comment is hidden for you straight away,
-- and for everyone once three people report it), length limits on everything, and a cap on how fast anyone
-- can post, comment or follow.

-- ---------- People ----------

create table public.profiles (
  user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- lowercase letters, digits and underscores; unique
  handle        text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 40 and display_name !~ '[[:cntrl:]]'),
  bio           text not null default '' check (char_length(bio) <= 160),
  -- only the person's own Google photo, and only if they chose to show it
  avatar_url    text check (avatar_url is null or (avatar_url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/' and char_length(avatar_url) <= 600)),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.follows (
  follower    uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  followee    uuid not null references public.profiles (user_id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);
create index follows_followee on public.follows (followee);

create table public.blocks (
  blocker     uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  blocked     uuid not null references public.profiles (user_id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index blocks_blocked on public.blocks (blocked);

-- ---------- Posts, props, comments ----------

create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  kind        text not null check (kind in ('workout')),
  -- the workout it came from (one post per workout)
  source_id   text check (source_id is null or char_length(source_id) <= 64),
  title       text not null check (char_length(btrim(title)) between 1 and 80),
  caption     text not null default '' check (char_length(caption) <= 500),
  -- what was shared: time, sets, exercises, bests, muscles worked (see src/lib/postStats.ts)
  stats       jsonb not null check (jsonb_typeof(stats) = 'object' and octet_length(stats::text) <= 8000),
  -- a photo in the post-photos bucket, in the author's own folder: <user id>/<post id>.jpg
  photo_path  text check (photo_path is null or photo_path = user_id::text || '/' || id::text || '.jpg'),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create unique index posts_source on public.posts (user_id, source_id) where source_id is not null;
create index posts_created on public.posts (created_at desc);
create index posts_user_created on public.posts (user_id, created_at desc);

create table public.props (
  post_id     uuid not null references public.posts (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index props_user on public.props (user_id);

create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 500),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index comments_post on public.comments (post_id, created_at);
create index comments_user on public.comments (user_id);

create table public.reports (
  id          bigint generated always as identity primary key,
  reporter    uuid not null default auth.uid() references public.profiles (user_id) on delete cascade,
  post_id     uuid references public.posts (id) on delete cascade,
  comment_id  uuid references public.comments (id) on delete cascade,
  reason      text not null check (reason in ('spam', 'abuse', 'nudity', 'other')),
  created_at  timestamptz not null default now(),
  check ((post_id is null) <> (comment_id is null)),
  unique (reporter, post_id),
  unique (reporter, comment_id)
);

-- ---------- Helpers ----------

-- Whether you and `other` have blocked each other (either way). Only ever about the caller.
create or replace function public.blocked_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker = (select auth.uid()) and b.blocked = other) or (b.blocker = other and b.blocked = (select auth.uid()))
  )
$$;
revoke all on function public.blocked_with(uuid) from public, anon;
grant execute on function public.blocked_with(uuid) to authenticated;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Blocking someone ends follows between you.
create or replace function public.blocks_unfollow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows
  where (follower = new.blocker and followee = new.blocked) or (follower = new.blocked and followee = new.blocker);
  return new;
end;
$$;
create trigger blocks_unfollow after insert on public.blocks
  for each row execute function public.blocks_unfollow();

-- Three reports from different people hide a post or comment for everyone.
create or replace function public.reports_hide()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.post_id is not null and (select count(*) from public.reports where post_id = new.post_id) >= 3 then
    update public.posts set hidden = true where id = new.post_id;
  end if;
  if new.comment_id is not null and (select count(*) from public.reports where comment_id = new.comment_id) >= 3 then
    update public.comments set hidden = true where id = new.comment_id;
  end if;
  return new;
end;
$$;
create trigger reports_hide after insert on public.reports
  for each row execute function public.reports_hide();

-- A cap on how fast anyone can post, comment or follow.
create or replace function public.feed_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent int;
  cap int;
begin
  if tg_table_name = 'posts' then
    select count(*) into recent from public.posts where user_id = new.user_id and created_at > now() - interval '1 hour';
    cap := 20;
  elsif tg_table_name = 'comments' then
    select count(*) into recent from public.comments where user_id = new.user_id and created_at > now() - interval '1 hour';
    cap := 60;
  else
    select count(*) into recent from public.follows where follower = new.follower and created_at > now() - interval '1 hour';
    cap := 100;
  end if;
  if recent >= cap then
    raise exception 'Slow down a little: too many in the last hour. Try again later.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger posts_rate before insert on public.posts for each row execute function public.feed_rate_limit();
create trigger comments_rate before insert on public.comments for each row execute function public.feed_rate_limit();
create trigger follows_rate before insert on public.follows for each row execute function public.feed_rate_limit();

-- ---------- Row-level security ----------

alter table public.profiles enable row level security;
alter table public.follows  enable row level security;
alter table public.blocks   enable row level security;
alter table public.posts    enable row level security;
alter table public.props    enable row level security;
alter table public.comments enable row level security;
alter table public.reports  enable row level security;

create policy "Signed-in people see profiles, except across a block" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()) or not public.blocked_with(user_id));
create policy "You create your own profile" on public.profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "You edit your own profile" on public.profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "You delete your own profile" on public.profiles
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Follows are visible, except across a block" on public.follows
  for select to authenticated using (not public.blocked_with(follower) and not public.blocked_with(followee));
create policy "You follow people who haven't blocked you" on public.follows
  for insert to authenticated with check (follower = (select auth.uid()) and not public.blocked_with(followee));
create policy "You unfollow, or remove a follower" on public.follows
  for delete to authenticated using (follower = (select auth.uid()) or followee = (select auth.uid()));

create policy "You see and manage your own blocks" on public.blocks
  for all to authenticated using (blocker = (select auth.uid())) with check (blocker = (select auth.uid()));

create policy "Posts are visible unless hidden or across a block" on public.posts
  for select to authenticated using (user_id = (select auth.uid()) or (not hidden and not public.blocked_with(user_id)));
create policy "You post as yourself" on public.posts
  for insert to authenticated with check (user_id = (select auth.uid()) and not hidden);
create policy "You edit your own posts" on public.posts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "You delete your own posts" on public.posts
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Props on posts you can see" on public.props
  for select to authenticated using (exists (select 1 from public.posts p where p.id = post_id) and not public.blocked_with(user_id));
create policy "You give props to other people's posts you can see" on public.props
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = post_id and p.user_id <> (select auth.uid()))
  );
create policy "You take back your own props" on public.props
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Comments on posts you can see" on public.comments
  for select to authenticated using (
    exists (select 1 from public.posts p where p.id = post_id)
    and (user_id = (select auth.uid()) or (not hidden and not public.blocked_with(user_id)))
  );
create policy "You comment as yourself on posts you can see" on public.comments
  for insert to authenticated with check (
    user_id = (select auth.uid()) and not hidden and exists (select 1 from public.posts p where p.id = post_id)
  );
create policy "You delete your comments, or any on your post" on public.comments
  for delete to authenticated using (
    user_id = (select auth.uid()) or exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
  );

create policy "You report what you can see, and see your own reports" on public.reports
  for select to authenticated using (reporter = (select auth.uid()));
create policy "You file reports as yourself" on public.reports
  for insert to authenticated with check (
    reporter = (select auth.uid())
    and (post_id is null or exists (select 1 from public.posts p where p.id = post_id and p.user_id <> (select auth.uid())))
    and (comment_id is null or exists (select 1 from public.comments c where c.id = comment_id and c.user_id <> (select auth.uid())))
  );

revoke all on public.profiles, public.follows, public.blocks, public.posts, public.props, public.comments, public.reports from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, delete on public.follows, public.blocks, public.props, public.comments to authenticated;
grant select, insert, delete on public.posts to authenticated;
-- After posting you can fix the title and caption; the stats, photo and visibility stay as they were.
grant update (title, caption) on public.posts to authenticated;
grant select, insert on public.reports to authenticated;

-- ---------- Reading the feed ----------

-- Posts newest first, with author, props and comment counts, and whether you've given props.
-- scope 'following': you and the people you follow; 'everyone': all posts. `author` limits to one person,
-- `single` to one post. Posts you reported are left out. Runs with your permissions (row-level security applies).
create or replace function public.feed(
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
    p.id, p.user_id, pr.handle, pr.display_name, pr.avatar_url, p.kind, p.source_id, p.title, p.caption, p.stats,
    p.photo_path, p.created_at,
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

-- A profile by handle with its counts, and whether you follow them / they follow you.
create or replace function public.profile_card(h text)
returns table (
  user_id uuid,
  handle text,
  display_name text,
  bio text,
  avatar_url text,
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
    pr.user_id, pr.handle, pr.display_name, pr.bio, pr.avatar_url, pr.created_at,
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

-- Find people by name or handle (plain text match, no wildcards). An empty search lists people who posted lately.
create or replace function public.search_people(q text)
returns table (user_id uuid, handle text, display_name text, avatar_url text, i_follow boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select pr.user_id, pr.handle, pr.display_name, pr.avatar_url,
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

-- ---------- Photos ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-photos', 'post-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

create policy "Upload post photos to your own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'post-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Delete your own post photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "See photos of posts you can see" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'post-photos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or exists (select 1 from public.posts p where p.photo_path = name))
  );

-- ---------- Notifications: props, comments, new followers ----------

-- Waiting to be sent by the `push` function (the 5-second schedule picks them up). Not readable by the app.
create table public.social_notices (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  payload     jsonb not null,
  created_at  timestamptz not null default now()
);
alter table public.social_notices enable row level security;
revoke all on public.social_notices from anon, authenticated;

alter table public.reminder_settings add column social_on boolean not null default true;

create or replace function public.social_notice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner  uuid;
  ptitle text;
  who    text;
  n      int;
begin
  if tg_table_name = 'follows' then
    select display_name into who from public.profiles where user_id = new.follower;
    insert into public.social_notices (user_id, payload)
    select new.followee, jsonb_build_object(
      'title', who || ' started following you',
      'body', 'Tap to see their profile.',
      'tag', 'follow-' || new.follower,
      'url', './#/feed/u/' || pr.handle)
    from public.profiles pr where pr.user_id = new.follower;
    return new;
  end if;

  select p.user_id, p.title into owner, ptitle from public.posts p where p.id = new.post_id;
  if owner is null or owner = new.user_id then
    return new;
  end if;
  select display_name into who from public.profiles where user_id = new.user_id;
  if tg_table_name = 'props' then
    select count(*) into n from public.props where post_id = new.post_id;
    insert into public.social_notices (user_id, payload) values (owner, jsonb_build_object(
      'title', who || ' gave you props',
      'body', ptitle || ': ' || n || case when n = 1 then ' prop' else ' props' end,
      'tag', 'props-' || new.post_id,
      'url', './#/feed/post/' || new.post_id));
  else
    insert into public.social_notices (user_id, payload) values (owner, jsonb_build_object(
      'title', who || ' commented on ' || ptitle,
      'body', left(new.body, 140),
      'tag', 'comment-' || new.id,
      'url', './#/feed/post/' || new.post_id));
  end if;
  return new;
end;
$$;
create trigger props_notice after insert on public.props for each row execute function public.social_notice();
create trigger comments_notice after insert on public.comments for each row execute function public.social_notice();
create trigger follows_notice after insert on public.follows for each row execute function public.social_notice();

-- The 5-second schedule now also runs when social notices are waiting.
select cron.schedule(
  'push-rest-due',
  '5 seconds',
  $$ select public.push_dispatch('due') where exists (select 1 from public.scheduled_pushes where send_at <= now())
       or exists (select 1 from public.social_notices) $$
);
