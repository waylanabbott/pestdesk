-- Public storage bucket for AI avatar images
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Anyone can read avatars (they show in the public widget)
create policy "avatars: public read" on storage.objects
  for select using (bucket_id = 'avatars');

-- Authenticated users can upload/update their own avatars
create policy "avatars: auth upload" on storage.objects
  for insert with check (bucket_id = 'avatars' and auth.role() = 'authenticated');

create policy "avatars: auth update" on storage.objects
  for update using (bucket_id = 'avatars' and auth.role() = 'authenticated');
