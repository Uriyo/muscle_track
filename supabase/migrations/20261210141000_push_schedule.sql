-- The schedule that sends push notifications.
--
-- Every 5 seconds: if a booked rest alert is due, call the `push` Edge Function to send it.
-- Every 5 minutes: call it to check reminders (training days, weekly goal, weigh-in, monthly Wrapped).
--
-- The function's address and a shared secret are read from Supabase Vault, so neither is in this file.
-- Set them once (SQL editor, as the postgres user):
--   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/push', 'push_function_url');
--   select vault.create_secret('<same value as the PUSH_CRON_SECRET function secret>', 'push_cron_secret');
-- Until both exist, the jobs do nothing.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function public.push_dispatch(job text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url    text;
  secret text;
begin
  select decrypted_secret into url from vault.decrypted_secrets where name = 'push_function_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_cron_secret';
  if url is null or secret is null then
    return;
  end if;
  perform net.http_post(
    url := url,
    body := jsonb_build_object('job', job),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
    timeout_milliseconds := 15000
  );
end;
$$;

revoke all on function public.push_dispatch(text) from public, anon, authenticated;

-- Rest alerts: only calls the function when something is actually due.
select cron.schedule(
  'push-rest-due',
  '5 seconds',
  $$ select public.push_dispatch('due') where exists (select 1 from public.scheduled_pushes where send_at <= now()) $$
);

-- Reminders.
select cron.schedule('push-reminders', '*/5 * * * *', $$ select public.push_dispatch('reminders') $$);
