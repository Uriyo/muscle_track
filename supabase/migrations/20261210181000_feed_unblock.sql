-- Blocking hid profiles both ways, so you couldn't open the profile of someone you blocked to unblock them.
-- Now a profile is hidden only from people its owner blocked; you still see who you blocked (not their posts).

create or replace function public.blocked_by(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.blocks b where b.blocker = other and b.blocked = (select auth.uid()))
$$;
revoke all on function public.blocked_by(uuid) from public, anon;
grant execute on function public.blocked_by(uuid) to authenticated;

drop policy "Signed-in people see profiles, except across a block" on public.profiles;
create policy "Signed-in people see profiles, except of people who blocked them" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()) or not public.blocked_by(user_id));
