-- Photo posts: a picture and a caption, posted straight from the Feed, without a workout.
-- They follow the same rules as workout posts (visibility, blocks, reports, rate limits, photos in your own folder).

alter table public.posts drop constraint posts_kind_check;
alter table public.posts add constraint posts_kind_check check (kind in ('workout', 'photo'));

-- A workout post needs a title; a photo post can do without one.
alter table public.posts drop constraint posts_title_check;
alter table public.posts add constraint posts_title_check
  check (char_length(title) <= 80 and (kind = 'photo' or char_length(btrim(title)) >= 1));

-- A photo post has a photo.
alter table public.posts add constraint posts_photo_has_photo check (kind <> 'photo' or photo_path is not null);

-- Notifications name the post by its title, or "your photo" when it has none.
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

  select p.user_id, coalesce(nullif(btrim(p.title), ''), 'your photo') into owner, ptitle from public.posts p where p.id = new.post_id;
  if owner is null or owner = new.user_id then
    return new;
  end if;
  select display_name into who from public.profiles where user_id = new.user_id;
  if tg_table_name = 'props' then
    select count(*) into n from public.props where post_id = new.post_id;
    insert into public.social_notices (user_id, payload) values (owner, jsonb_build_object(
      'title', who || ' gave you props',
      'body', upper(left(ptitle, 1)) || substr(ptitle, 2) || ': ' || n || case when n = 1 then ' prop' else ' props' end,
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
