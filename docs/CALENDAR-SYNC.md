# Google Calendar event sync

The website's events (the Schedule page and the homepage "upcoming events") **mirror** the SSAN Events Google Calendar. Once an hour, a sync:

- **publishes** every calendar event that isn't on the website yet;
- **updates** website events whose title, date, time, place or description changed on the calendar;
- **removes** website events that are no longer on the calendar, including any from the old Excel upload.

It covers events from August 1 of the current academic year to six months ahead.

## For e-board members

| To… | Do this |
|---|---|
| Add an event | Create it on the **SSAN Events** calendar. It's on the website within about an hour. |
| Change an event | Edit it on the calendar. The website updates at the next sync. |
| Cancel an event | Delete it from the calendar. It comes off the website at the next sync. |
| Set its category | Add a line to the description, for example `Category: Seva`. That line isn't shown on the website. |
| Add an RSVP or info link | Put the link in the description. The first link becomes the event's **Event details** button. |
| Keep an event off the website | Set its visibility to **Private** in Google Calendar. |
| Publish right away | On GitHub: **Actions → Sync Google Calendar to schedule → Run workflow**. |

Things to know:

- Repeating events (for example weekly Simran) appear once for each date.
- Every event has its own page to share, for example `northeasternsikhs.org/events/42-gurpurab-kirtan`. The title on the Schedule links to it. Shared in Instagram, iMessage or WhatsApp it shows the event's title, date and place.
- Visitors can subscribe to all events from the Schedule page (Google Calendar, Apple or Outlook), or add one event with **Add to Google Calendar** / **Apple / Outlook**. The subscription feed is `northeasternsikhs.org/calendar.ics`. It lists what's on the website, so Private events never appear. Apple and Outlook check it every hour or so; Google Calendar can take up to a day.
- Times are shown in Boston time, for example `6:30 – 8 PM`. All-day events show `All day`; events spanning several days show the last day.
- The category filter buttons on the Schedule page are built from whatever categories the events use. Keep spellings consistent (`Seva`, not `seva` and `Service`).
- **Admin → Schedule** shows what's live, but events can't be changed there. Anything changed there would be undone by the next sync.
- The calendar itself is only read, never changed.

## How it works

- `.github/workflows/sync-calendar-events.yml` runs `scripts/sync-calendar-events.mjs` every hour on GitHub Actions. You can also run it by hand: **Actions → Sync Google Calendar to schedule → Run workflow**.
  - **Only list what would change**: a dry run that changes nothing.
- The script signs in to Google as the same service account as the photo sync, `ssan-photo-sync@ssan-website.iam.gserviceaccount.com`, with read-only calendar access. The calendar is shared with it as **See all event details**.
- Each website event in the `events` table records the calendar event it came from in `gcal_event_id`. Database setup: `docs/CALENDAR-SYNC.sql`.
- Besides the readable `time`, the sync stores exact times for calendar apps: `starts_at`/`ends_at` for timed events, `end_date` (last day) for all-day ones. Column setup: `docs/UPDATE-2026-12.sql`. Events without them count as all-day.
- The feed (`api/calendar.js`) and event preview cards (`api/event-page.js`) are Vercel functions; `vercel.json` maps `/calendar.ics` and `/events/…` to them. They read the database with the website's public key. If the Schedule page is hidden (Admin → Pages), the feed is empty and previews are plain.
- Skipped: events marked Private, cancelled events, events without a title, and Google's out-of-office, focus-time and working-location entries.

**Empty calendar:** if the calendar has no events in range, the website shows none either, and the Schedule page says nothing is scheduled. If the calendar is unshared or deleted, Google reports it as not found and the sync stops without changing anything.

## Secrets (GitHub → Settings → Secrets and variables → Actions)

| Secret | Value |
|---|---|
| `GOOGLE_CALENDAR_ID` | The calendar's ID: Google Calendar → the calendar's **Settings and sharing** → **Integrate calendar** → **Calendar ID** |
| `GOOGLE_SERVICE_ACCOUNT_JSON`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Shared with the photo sync. See [GALLERY-DRIVE-SYNC.md](GALLERY-DRIVE-SYNC.md). |

To switch to a different calendar, share it with the service account (**See all event details**), then update `GOOGLE_CALENDAR_ID`. The first sync replaces the website's events with the new calendar's.

## Troubleshooting

Open the latest run under GitHub **Actions** and read the **Sync events** step. Each run prints how many events are on the calendar and on the website, and what it added, updated and removed.

| Message | Fix |
|---|---|
| `Missing required environment variable GOOGLE_CALENDAR_ID` | Add the secret in GitHub. |
| `Calendar not found` | Check `GOOGLE_CALENDAR_ID`, and that the calendar is shared with the service account. |
| `The Google Calendar API is not turned on` | Google Cloud → project `ssan-website` → APIs & Services → Library → **Google Calendar API** → Enable. |
| `missing the sync column` | Run `docs/CALENDAR-SYNC.sql` in Supabase. |
| `Supabase rejected SUPABASE_SERVICE_ROLE_KEY` | Re-paste the Supabase secret key into the GitHub secret. |
