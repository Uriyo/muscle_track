-- Your own split: days you can name, reorder, add and delete.
--
-- Until you change your plan nothing is stored and the app uses its starter plan. Your first change stores every
-- day with its name and position, and from then on the stored days are your plan (deleting a day soft-deletes its
-- row). Rows without a name are from the first version, which stored only the edited exercises of a starter day.
alter table public.routines
  add column name text check (name is null or char_length(name) between 1 and 30),
  add column position smallint check (position is null or position between 0 and 99);

-- A workout keeps the name its day had when you trained it, so history reads right after a rename or delete.
alter table public.workouts
  add column routine_name text check (routine_name is null or char_length(routine_name) between 1 and 30);
