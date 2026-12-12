-- Page visibility (Admin -> Pages). Run once in Supabase: SQL Editor -> New query.
-- Safe to run again. Until it runs, every page stays public.

create table if not exists public.site_pages (
  slug text primary key,
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.site_pages (slug) values
  ('schedule'), ('eboard'), ('gazette'), ('gallery'),
  ('gurdwaras'), ('archive'), ('applications'), ('about')
on conflict (slug) do nothing;

alter table public.site_pages enable row level security;

-- Everyone may read which pages are hidden; only board admins may change it.
revoke all on public.site_pages from anon, authenticated;
grant select on public.site_pages to anon, authenticated;
grant update (hidden, updated_at) on public.site_pages to authenticated;

drop policy if exists "Anyone can read page visibility" on public.site_pages;
create policy "Anyone can read page visibility"
  on public.site_pages for select
  using (true);

drop policy if exists "Admins can change page visibility" on public.site_pages;
create policy "Admins can change page visibility"
  on public.site_pages for update
  to authenticated
  using (exists (select 1 from public.admin_users where admin_users.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where admin_users.user_id = auth.uid()));

-- Check: should list the 8 pages, all with hidden = false.
select slug, hidden from public.site_pages order by slug;
