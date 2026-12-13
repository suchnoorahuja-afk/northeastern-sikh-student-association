-- December 2026 website update. Run once in Supabase: SQL Editor -> New query.
-- Safe to run again. Adds:
--   1. exact start/end times on events (calendar subscription, "Add to calendar")
--   2. a version column on gallery photos (re-import replaced Drive photos)
--   3. the site-wide announcement banner (Admin -> Announcement)
-- Run it BEFORE the matching code goes live: the syncs read these columns.

begin;

-- 1. Events: filled by the calendar sync (scripts/sync-calendar-events.mjs).
--    starts_at/ends_at for timed events; end_date is the last day of an
--    all-day event. Empty until the next sync run.
alter table public.events add column if not exists starts_at timestamptz;
alter table public.events add column if not exists ends_at timestamptz;
alter table public.events add column if not exists end_date date;

-- 2. Gallery: which version of the Drive file the website copy came from.
alter table public.gallery_photos add column if not exists drive_version text;

-- 3. Announcement banner: a single row (id = 1).
create table if not exists public.site_announcement (
  id smallint primary key default 1 check (id = 1),
  message text not null default '' check (char_length(message) <= 240),
  link text check (link is null or link ~ '^https://'),
  is_active boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.site_announcement (id) values (1)
on conflict (id) do nothing;

alter table public.site_announcement enable row level security;

revoke all on public.site_announcement from anon, authenticated;
grant select on public.site_announcement to anon, authenticated;
grant update (message, link, is_active, updated_at)
  on public.site_announcement to authenticated;

drop policy if exists "Anyone can read the announcement" on public.site_announcement;
create policy "Anyone can read the announcement"
  on public.site_announcement for select
  using (true);

drop policy if exists "Admins can change the announcement" on public.site_announcement;
create policy "Admins can change the announcement"
  on public.site_announcement for update
  to authenticated
  using (exists (select 1 from public.admin_users where admin_users.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where admin_users.user_id = auth.uid()));

commit;

-- Check: should show 5 rows (starts_at, ends_at, end_date, drive_version, site_announcement).
select table_name, column_name
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'events' and column_name in ('starts_at', 'ends_at', 'end_date'))
    or (table_name = 'gallery_photos' and column_name = 'drive_version')
    or (table_name = 'site_announcement' and column_name = 'message')
  )
order by table_name, column_name;
