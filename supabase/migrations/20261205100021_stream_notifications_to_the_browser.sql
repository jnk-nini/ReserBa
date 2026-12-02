-- Lets the browser hear about a new notification the moment it is saved, so
-- the pop-up and the chime appear without a page reload. Realtime applies the
-- same Row Level Security as a normal read: a person only hears their own.
-- Skipped on a plain PostgreSQL (the local tests), which has no such publication.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
