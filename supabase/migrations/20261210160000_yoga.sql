-- Yoga & mobility sessions in the activity log (stored with cardio and sport).

alter table public.cardio_sessions drop constraint if exists cardio_sessions_type_check;
alter table public.cardio_sessions add constraint cardio_sessions_type_check check (type in (
  'walk', 'run', 'cycle', 'row', 'elliptical', 'stairs', 'swim', 'hike', 'skipping', 'hiit',
  'badminton', 'cricket', 'football', 'tennis', 'table-tennis', 'basketball', 'volleyball', 'dance', 'other',
  'yoga', 'hatha', 'vinyasa', 'power-yoga', 'yin', 'ashtanga', 'hot-yoga', 'stretching', 'mobility', 'pilates', 'breathwork'));
