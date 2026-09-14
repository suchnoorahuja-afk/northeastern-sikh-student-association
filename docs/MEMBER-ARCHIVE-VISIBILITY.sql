-- One-time setup in the Supabase SQL editor, before deploying the UI.
-- Replace the UUID below with an authorized officer's ID from Authentication > Users.
-- Add additional authorized officer UUIDs to the IN list as needed.
-- This only creates new settings; existing archive data/policies are unchanged.
begin;

create table public.member_archive_settings (
    id integer primary key check (id = 1),
    coming_soon boolean not null default false
);

insert into public.member_archive_settings (id, coming_soon) values (1, false);
alter table public.member_archive_settings enable row level security;
revoke all on public.member_archive_settings from anon, authenticated;
grant select on public.member_archive_settings to anon, authenticated;
grant update (coming_soon) on public.member_archive_settings to authenticated;

create policy "Anyone can read archive visibility"
    on public.member_archive_settings for select
    to anon, authenticated using (true);

create policy "Selected officers can update archive visibility"
    on public.member_archive_settings for update
    to authenticated
    using (auth.uid() in ('REPLACE_WITH_ADMIN_USER_UUID'::uuid))
    with check (id = 1);

commit;
