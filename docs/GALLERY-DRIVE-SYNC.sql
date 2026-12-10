-- Google Drive photo sync: approval flag, import log, and read policies.
-- Run once in Supabase -> SQL Editor. Safe to re-run.
-- See docs/GALLERY-DRIVE-SYNC.md for how the sync works.

begin;

-- 1. Approval flag. Existing photos stay published; synced photos arrive
--    with is_published = false and wait for an admin.
alter table public.gallery_photos
  add column if not exists is_published boolean not null default true;

-- 2. Which Drive file a gallery photo came from (null for manual uploads).
alter table public.gallery_photos
  add column if not exists drive_file_id text;

create index if not exists gallery_photos_published_order_idx
  on public.gallery_photos (is_published, display_order, id);

-- 3. Every Drive file the sync has ever imported. The sync checks this list,
--    so a photo an admin rejects or deletes is never imported again.
--    Only the sync job (service role) uses it: RLS on with no policies
--    means the public and admin website keys cannot read or change it.
create table if not exists public.gallery_drive_imports (
  drive_file_id text primary key,
  file_name text,
  imported_at timestamptz not null default now()
);

alter table public.gallery_drive_imports enable row level security;

-- 4. Public visitors see approved photos only.
drop policy if exists "Public can read gallery photos" on public.gallery_photos;
drop policy if exists "Public can read published gallery photos" on public.gallery_photos;

create policy "Public can read published gallery photos"
  on public.gallery_photos
  for select
  to anon, authenticated
  using (is_published = true);

-- 5. Admins also see photos waiting for approval. Uses the same admin check
--    as the existing insert/update/delete policies.
drop policy if exists "Admins can read all gallery photos" on public.gallery_photos;

create policy "Admins can read all gallery photos"
  on public.gallery_photos
  for select
  to authenticated
  using (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
    )
  );

commit;

-- Check: should list the four admin/public policies, with the public one
-- now reading "(is_published = true)".
select policyname, roles, cmd, qual
from pg_policies
where schemaname = 'public' and tablename = 'gallery_photos'
order by policyname;
