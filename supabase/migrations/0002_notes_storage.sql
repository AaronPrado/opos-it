-- Study notes (PDF) in a private storage bucket. Only allowed users can read them; files are
-- uploaded from the Supabase dashboard, which bypasses these policies.
insert into storage.buckets (id, name, public)
values ('apuntes', 'apuntes', false)
on conflict (id) do update set public = false;

drop policy if exists "Allowed users read notes" on storage.objects;
create policy "Allowed users read notes"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'apuntes' and public.is_allowed());
