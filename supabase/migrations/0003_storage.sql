-- 0003_storage.sql — Storage buckets + policies (BE-P0-06)
-- public_assets: portal covers, resource thumbnails, avatars, intentionally-public files.
-- private_files: submission files + private docs — no anonymous access; reads brokered
--                by server-minted short-lived signed URLs. Keys are server-generated
--                under {portal_id}/{user_id}/... (D8).

-- ---------------------------------------------------------------------------
-- Buckets
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('public_assets', 'public_assets', true, 5242880) -- 5 MB
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit)
values ('private_files', 'private_files', false, 26214400) -- 25 MB per object; finer limits enforced server-side
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- public_assets policies
--   read: anyone (bucket is public, but an explicit policy documents intent).
--   write: avatars/{user_id}/... by self; {portal_id}/... by active admins/owners.
-- ---------------------------------------------------------------------------
create policy public_assets_read
  on storage.objects for select
  using (bucket_id = 'public_assets');

create policy public_assets_write_avatar_self
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'public_assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy public_assets_write_portal_admin
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'public_assets'
    and (storage.foldername(name))[1] <> 'avatars'
    and is_active_admin(((storage.foldername(name))[1])::uuid)
  );

create policy public_assets_update_portal_admin
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'public_assets'
    and (
      ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text)
      or ((storage.foldername(name))[1] <> 'avatars' and is_active_admin(((storage.foldername(name))[1])::uuid))
    )
  );

create policy public_assets_delete_portal_admin
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'public_assets'
    and (
      ((storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text)
      or ((storage.foldername(name))[1] <> 'avatars' and is_active_admin(((storage.foldername(name))[1])::uuid))
    )
  );

-- ---------------------------------------------------------------------------
-- private_files policies
--   A member may write under their own {portal_id}/{user_id}/ prefix.
--   No client SELECT policy: private reads go through server signed URLs
--   (minted by the service-role client after authorization — SUB-08 / RES-07).
-- ---------------------------------------------------------------------------
create policy private_files_write_member_self
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'private_files'
    and (storage.foldername(name))[2] = auth.uid()::text
    and is_portal_member(((storage.foldername(name))[1])::uuid)
  );

create policy private_files_delete_own
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'private_files'
    and (storage.foldername(name))[2] = auth.uid()::text
  );
