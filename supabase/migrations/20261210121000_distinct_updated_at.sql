-- Rows written in one request used to share now() (the transaction start time), so a
-- device pulling in pages could skip rows that tied on the page boundary.
-- clock_timestamp() gives every row its own time.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
