-- Each authenticated account can manage only its own profile photo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eduqr-teacher-avatars', 'eduqr-teacher-avatars', false, 65536, array['image/jpeg']);

create policy "EduQR teacher manages own avatar"
on storage.objects
for all
to authenticated
using (
  bucket_id = 'eduqr-teacher-avatars'
  and name = (select auth.uid())::text || '/avatar.jpg'
)
with check (
  bucket_id = 'eduqr-teacher-avatars'
  and name = (select auth.uid())::text || '/avatar.jpg'
);
