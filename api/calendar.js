// The subscription feed: https://www.northeasternsikhs.org/calendar.ics
// (vercel.json rewrites it here). Lists the events on the website, so
// private calendar events never appear. Calendar apps re-check it
// periodically; Google Calendar can take up to a day.

import { calendarFile } from '../src/lib/calendarFiles.js'
import { hasSupabase, isPageHidden, selectRows } from './_shared.js'

const FIELDS = 'id,gcal_event_id,event_date,title,location,category,description,link,starts_at,ends_at,end_date'

export async function GET() {
  let events = []
  try {
    if (hasSupabase() && !(await isPageHidden('schedule'))) {
      events = await selectRows('events', `select=${FIELDS}&order=event_date.asc`)
    }
  } catch (error) {
    console.error('Calendar feed:', error)
    return new Response('The SSAN calendar is unavailable right now.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '600' },
    })
  }

  return new Response(calendarFile(events), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="ssan-events.ics"',
      'Cache-Control': 'public, max-age=0, s-maxage=900, stale-while-revalidate=3600',
    },
  })
}
