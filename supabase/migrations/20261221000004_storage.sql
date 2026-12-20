-- =====================================================================
-- Storage: public bucket for thumbnails and videos (admins write)
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'prompt-media',
  'prompt-media',
  true,
  31457280, -- 30 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "prompt-media: admins insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'prompt-media' and (select public.is_admin()));

create policy "prompt-media: admins update" on storage.objects
  for update to authenticated
  using (bucket_id = 'prompt-media' and (select public.is_admin()))
  with check (bucket_id = 'prompt-media' and (select public.is_admin()));

create policy "prompt-media: admins delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'prompt-media' and (select public.is_admin()));
