-- Google Calendar event sync: links each website event to its calendar event.
-- Run once in Supabase -> SQL Editor. Safe to re-run.
-- See docs/CALENDAR-SYNC.md for how the sync works.

begin;

-- Which Google Calendar event a website event came from. Empty for events
-- from the old Excel upload; the first sync replaces those.
alter table public.events
  add column if not exists gcal_event_id text;

-- One website event per calendar event (repeating events have a separate
-- ID for each date). Empty values are allowed more than once.
create unique index if not exists events_gcal_event_id_key
  on public.events (gcal_event_id);

commit;

-- Check: should list gcal_event_id.
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'events'
order by ordinal_position;
