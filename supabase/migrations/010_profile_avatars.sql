insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', false, 1048576, array['image/jpeg']);

create policy "Users can upload their profile avatar"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'profile-avatars'
  and storage.foldername(name) = array[(select auth.uid())::text]
);

create policy "Users can read their profile avatar"
on storage.objects for select to authenticated
using (
  bucket_id = 'profile-avatars'
  and storage.foldername(name) = array[(select auth.uid())::text]
);

create policy "Users can remove their profile avatar"
on storage.objects for delete to authenticated
using (
  bucket_id = 'profile-avatars'
  and storage.foldername(name) = array[(select auth.uid())::text]
);
