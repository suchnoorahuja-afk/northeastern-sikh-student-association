#!/usr/bin/env node
/*
  Makes the website's events (Schedule page and homepage) mirror the SSAN
  Google Calendar.

  Each run reads the calendar from the start of the academic year (August 1)
  to six months ahead. Repeating events become one website event per date.
  Events marked Private, cancelled events, and Google's out-of-office /
  focus-time / working-location entries are skipped. Website events that are
  not on the calendar, including any from the old Excel upload, are deleted.
  The calendar itself is only read, never changed.

  In an event's description:
    Category: Seva     sets the category (the line itself is not shown)
    the first link     becomes the "Event details" link

  Runs from .github/workflows/sync-calendar-events.yml. Required environment:
    GOOGLE_SERVICE_ACCOUNT_JSON  same service account as the photo sync
    GOOGLE_CALENDAR_ID           the calendar's ID (Settings -> Integrate calendar)
    SUPABASE_URL                 project URL
    SUPABASE_SERVICE_ROLE_KEY    secret key (bypasses RLS; never in the site)
  Optional:
    SYNC_DRY_RUN=1               list what would change, change nothing

  An empty calendar clears the website's events (the Schedule page then says
  nothing is scheduled). An unshared or deleted calendar is different: Google
  answers "not found" and the run stops without changing anything.

  See docs/CALENDAR-SYNC.md.
*/

import {
  createAdminClient,
  getGoogleAccessToken,
  readServiceAccount,
  requireEnv,
  supabaseKeyError,
} from './lib/sync-common.mjs'

const TIME_ZONE = 'America/New_York'
const MONTHS_AHEAD = 6
const SKIPPED_EVENT_TYPES = new Set(['outOfOffice', 'focusTime', 'workingLocation'])
const FIELDS = [
  'event_date', 'title', 'time', 'location', 'category', 'description', 'link',
  // Exact times for calendar apps (docs/UPDATE-2026-12.sql).
  'starts_at', 'ends_at', 'end_date',
]
const TIMESTAMP_FIELDS = new Set(['starts_at', 'ends_at'])

const dryRun = process.env.SYNC_DRY_RUN === '1'
const calendarId = requireEnv('GOOGLE_CALENDAR_ID')
const serviceAccount = readServiceAccount()
const { supabase, supabaseUrl } = createAdminClient()

/* ---------- Dates and times in Boston time ---------- */

// Parts of an instant as seen in Boston: { year, month, day, hour, minute }.
function bostonParts(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: 'numeric',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value])
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  }
}

function clock({ hour, minute }, withPeriod = true) {
  const h = hour % 12 || 12
  const m = minute ? `:${String(minute).padStart(2, '0')}` : ''
  return withPeriod ? `${h}${m} ${hour < 12 ? 'AM' : 'PM'}` : `${h}${m}`
}

function shortDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function addDays(isoDate, days) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

// { event_date, time } for the website, e.g. "6:30 – 8 PM" or "All day",
// plus exact times: starts_at/ends_at for timed events, end_date (last day)
// for all-day ones.
function whenFor(event) {
  if (event.start?.date) {
    const lastDay = addDays(event.end?.date || event.start.date, -1)
    return {
      event_date: event.start.date,
      time: lastDay > event.start.date ? `All day, through ${shortDate(lastDay)}` : 'All day',
      starts_at: null,
      ends_at: null,
      end_date: lastDay > event.start.date ? lastDay : event.start.date,
    }
  }

  const exact = {
    starts_at: new Date(event.start.dateTime).toISOString(),
    ends_at: event.end?.dateTime ? new Date(event.end.dateTime).toISOString() : null,
    end_date: null,
  }
  const start = bostonParts(new Date(event.start.dateTime))
  if (!event.end?.dateTime) return { event_date: start.date, time: clock(start), ...exact }

  const end = bostonParts(new Date(event.end.dateTime))
  const samePeriod = (start.hour < 12) === (end.hour < 12)
  let time = `${clock(start, !samePeriod)} – ${clock(end)}`
  if (end.date !== start.date) time += ` (ends ${shortDate(end.date)})`
  return { event_date: start.date, time, ...exact }
}

/* ---------- Description: plain text, category and link ---------- */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }

function plainText(html = '') {
  return html
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gis, (_, href, label) =>
      label.replace(/<[^>]+>/g, '').trim() === href ? href : `${label} (${href})`
    )
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|[a-z]+);/gi, (match, name) => {
      if (ENTITIES[name.toLowerCase()]) return ENTITIES[name.toLowerCase()]
      if (name.startsWith('#')) return String.fromCodePoint(Number(name.slice(1)))
      return match
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const URL_PATTERN = /https?:\/\/[^\s<>"')]+/i

function detailsFrom(rawDescription) {
  let text = plainText(rawDescription)

  let category = ''
  text = text.replace(/^[ \t]*category[ \t]*:[ \t]*(.+)$/im, (_, value) => {
    category = value.trim()
    return ''
  })

  const link = text.match(URL_PATTERN)?.[0] || ''
  if (link) {
    // A line that is only the link (or "RSVP: <link>") is shown as the button instead.
    text = text
      .split('\n')
      .filter((line) => !new RegExp(`^\\s*([\\w ]{0,20}:\\s*)?\\(?${link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)?\\s*$`).test(line))
      .join('\n')
  }

  return {
    category: category.slice(0, 60),
    link,
    description: text.replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000),
  }
}

/* ---------- Google Calendar ---------- */

function academicYearStart(now = new Date()) {
  const { date } = bostonParts(now)
  const [year, month] = date.split('-').map(Number)
  return `${month >= 8 ? year : year - 1}-08-01T00:00:00-04:00`
}

async function listCalendarEvents(token) {
  const timeMax = new Date()
  timeMax.setMonth(timeMax.getMonth() + MONTHS_AHEAD)

  const events = []
  let pageToken = ''
  do {
    const params = new URLSearchParams({
      singleEvents: 'true',
      orderBy: 'startTime',
      timeMin: academicYearStart(),
      timeMax: timeMax.toISOString(),
      maxResults: '2500',
      timeZone: TIME_ZONE,
    })
    if (pageToken) params.set('pageToken', pageToken)

    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
    if (!response.ok) {
      const body = await response.text()
      if (response.status === 404) {
        throw new Error(
          'Calendar not found. Check GOOGLE_CALENDAR_ID, and that the calendar is shared ' +
          `with ${serviceAccount.client_email} ("See all event details").`
        )
      }
      if (response.status === 403 && /has not been used|disabled/i.test(body)) {
        throw new Error('The Google Calendar API is not turned on in the Google Cloud project.')
      }
      throw new Error(`Calendar request failed (${response.status}): ${body}`)
    }

    const data = await response.json()
    events.push(...(data.items || []))
    pageToken = data.nextPageToken || ''
  } while (pageToken)

  return events
}

function websiteEventFrom(event) {
  return {
    ...whenFor(event),
    title: (event.summary || '').trim().slice(0, 200),
    location: (event.location || '').trim().slice(0, 300),
    ...detailsFrom(event.description),
  }
}

/* ---------- Supabase ---------- */

function supabaseError(error) {
  const keyError = supabaseKeyError(error)
  if (keyError) return keyError
  if (/starts_at|ends_at|end_date/.test(error.message)) {
    return new Error(
      'The events table is missing the exact-time columns. Run docs/UPDATE-2026-12.sql in Supabase first.'
    )
  }
  if (/gcal_event_id/.test(error.message)) {
    return new Error(
      'The events table is missing the sync column. Run docs/CALENDAR-SYNC.sql in Supabase first.'
    )
  }
  return new Error(`Supabase error: ${error.message}`)
}

async function getWebsiteEvents() {
  const { data, error } = await supabase
    .from('events')
    .select(`id, gcal_event_id, ${FIELDS.join(', ')}`)
  if (error) throw supabaseError(error)
  return data
}

// Supabase returns timestamps as "…+00:00", so compare those as instants.
function sameValue(field, a, b) {
  if (TIMESTAMP_FIELDS.has(field) && a && b) return Date.parse(a) === Date.parse(b)
  return (a ?? '') === (b ?? '')
}

function changedFields(row, wanted) {
  const changes = {}
  for (const field of FIELDS) {
    if (!sameValue(field, row[field], wanted[field])) changes[field] = wanted[field]
  }
  return changes
}

/* ---------- Main: make the website events mirror the calendar ---------- */

async function main() {
  console.log(`Supabase project: ${new URL(supabaseUrl).hostname}`)
  console.log(`Google account: ${serviceAccount.client_email}`)

  const token = await getGoogleAccessToken(
    serviceAccount,
    'https://www.googleapis.com/auth/calendar.readonly'
  )
  const [calendarEvents, rows] = await Promise.all([
    listCalendarEvents(token),
    getWebsiteEvents(),
  ])

  const skipped = { private: 0, untitled: 0, other: 0 }
  const wanted = new Map()
  for (const event of calendarEvents) {
    if (event.status === 'cancelled') continue
    if (SKIPPED_EVENT_TYPES.has(event.eventType)) skipped.other += 1
    else if (event.visibility === 'private' || event.visibility === 'confidential') skipped.private += 1
    else if (!event.summary?.trim()) skipped.untitled += 1
    else wanted.set(event.id, websiteEventFrom(event))
  }

  const rowByCalendarId = new Map()
  const toRemove = []
  for (const row of rows) {
    if (!row.gcal_event_id || !wanted.has(row.gcal_event_id) || rowByCalendarId.has(row.gcal_event_id)) {
      toRemove.push(row) // not from the calendar, no longer on it, or a duplicate
    } else {
      rowByCalendarId.set(row.gcal_event_id, row)
    }
  }

  const toAdd = [...wanted].filter(([id]) => !rowByCalendarId.has(id))
  const toUpdate = [...rowByCalendarId]
    .map(([id, row]) => [row, changedFields(row, wanted.get(id))])
    .filter(([, changes]) => Object.keys(changes).length > 0)

  console.log(
    `Calendar: ${wanted.size} event(s) from ${academicYearStart().slice(0, 10)} to ${MONTHS_AHEAD} months ahead. ` +
    `Website: ${rows.length}. To add: ${toAdd.length}. To update: ${toUpdate.length}. To remove: ${toRemove.length}.`
  )
  const notes = []
  if (skipped.private) notes.push(`${skipped.private} private event(s)`)
  if (skipped.untitled) notes.push(`${skipped.untitled} untitled event(s)`)
  if (skipped.other) notes.push(`${skipped.other} out-of-office/focus/working-location entr(ies)`)
  if (notes.length) console.log(`Skipped: ${notes.join(', ')}.`)

  if (dryRun) {
    toAdd.forEach(([, event]) => console.log(`  would add: ${event.event_date} ${event.title}`))
    toUpdate.forEach(([row, changes]) =>
      console.log(`  would update: ${row.event_date} ${row.title} (${Object.keys(changes).join(', ')})`)
    )
    toRemove.forEach((row) => console.log(`  would remove: ${row.event_date} ${row.title}`))
    return
  }

  // 1. Add first, so the schedule is never briefly empty.
  if (toAdd.length > 0) {
    const { error } = await supabase
      .from('events')
      .insert(toAdd.map(([id, event]) => ({ ...event, gcal_event_id: id })))
    if (error) throw supabaseError(error)
    toAdd.forEach(([, event]) => console.log(`  added: ${event.event_date} ${event.title}`))
  }

  // 2. Update what changed on the calendar.
  let failed = 0
  for (const [row, changes] of toUpdate) {
    const { error } = await supabase.from('events').update(changes).eq('id', row.id)
    if (error) {
      failed += 1
      console.error(`  FAILED to update ${row.title}: ${error.message}`)
    } else {
      console.log(`  updated: ${changes.event_date || row.event_date} ${changes.title || row.title} (${Object.keys(changes).join(', ')})`)
    }
  }

  // 3. Remove what is no longer on the calendar.
  if (toRemove.length > 0) {
    const { error } = await supabase.from('events').delete().in('id', toRemove.map((row) => row.id))
    if (error) throw supabaseError(error)
    toRemove.forEach((row) => console.log(`  removed: ${row.event_date} ${row.title}`))
  }

  console.log(
    `Done: ${toAdd.length} added, ${toUpdate.length - failed} updated, ${toRemove.length} removed` +
    (failed ? `, ${failed} failed (retried next run).` : '.')
  )
  if (failed > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
