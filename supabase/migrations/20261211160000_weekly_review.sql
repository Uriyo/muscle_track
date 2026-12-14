-- Monday's "your week in review" notification (Account → Notifications → Weekly review). On by default, like the
-- monthly Wrapped one.
alter table public.reminder_settings add column weekly_on boolean not null default true;
