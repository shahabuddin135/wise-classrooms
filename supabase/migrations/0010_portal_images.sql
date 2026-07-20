-- 0010_portal_images.sql — Class picture (logo image) column for portals.
-- profiles.avatar_url and portals.cover_path already exist (0001). Storage buckets
-- + policies for public_assets already exist (0003): avatars/{user_id}/... is
-- writable by self, {portal_id}/... by active admins.

alter table portals add column if not exists icon_path text;
