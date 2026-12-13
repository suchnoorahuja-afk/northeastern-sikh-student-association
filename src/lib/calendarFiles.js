// Calendar files and links for website events. Used by the Schedule and event
// pages ("Add to calendar") and by the subscription feed (api/calendar.js),
// so it must not import anything browser-only.

export const SITE_ORIGIN = 'https://www.northeasternsikhs.org'
export const CALENDAR_FEED_PATH = '/calendar.ics'
export const CALENDAR_NAME = 'SSAN Events'

/* ---------- Event addresses ---------- */

function slugify(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')
}

// "/events/42-gurpurab-kirtan". Only the number matters when it is opened.
export function eventPath(event) {
  const slug = slugify(event.title)
  return `/events/${event.id}${slug ? `-${slug}` : ''}`
}

export function eventIdFromSlug(slug) {
  const match = /^(\d+)(?:-|$)/.exec(String(slug || ''))
  return match ? Number(match[1]) : null
}

/* ---------- Times ---------- */

function addDays(isoDate, days) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

// { allDay, start, end }: ISO instants for timed events; for all-day events
// dates, with `end` the day after the last day (how calendars expect it).
// Events without exact times (synced before they were recorded) count as
// all-day on their date.
export function eventTimes(event) {
  if (event.starts_at) {
    const start = new Date(event.starts_at)
    const end = event.ends_at
      ? new Date(event.ends_at)
      : new Date(start.getTime() + 60 * 60 * 1000)
    return { allDay: false, start: start.toISOString(), end: end.toISOString() }
  }

  const lastDay =
    event.end_date && event.end_date >= event.event_date
      ? event.end_date
      : event.event_date
  return { allDay: true, start: event.event_date, end: addDays(lastDay, 1) }
}

const compactDate = (isoDate) => isoDate.replaceAll('-', '')
const compactInstant = (iso) =>
  iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/* ---------- Google Calendar "add event" link ---------- */

export function googleCalendarUrl(event) {
  const times = eventTimes(event)
  const dates = times.allDay
    ? `${compactDate(times.start)}/${compactDate(times.end)}`
    : `${compactInstant(times.start)}/${compactInstant(times.end)}`

  const details = [event.description, `${SITE_ORIGIN}${eventPath(event)}`]
    .filter(Boolean)
    .join('\n\n')

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates,
    details,
    location: event.location || '',
    ctz: 'America/New_York',
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

// Subscribe in Google Calendar; other apps use the webcal:// address.
export function calendarSubscribeUrls() {
  const webcal = `webcal://${SITE_ORIGIN.replace(/^https?:\/\//, '')}${CALENDAR_FEED_PATH}`
  return {
    webcal,
    https: `${SITE_ORIGIN}${CALENDAR_FEED_PATH}`,
    google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
  }
}

/* ---------- iCalendar (.ics) ---------- */

function escapeText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

// Lines longer than 75 bytes continue on the next line after a space.
function fold(line) {
  const encoder = new TextEncoder()
  const parts = []
  let current = ''
  let bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > (parts.length ? 74 : 75)) {
      parts.push(current)
      current = ''
      bytes = 0
    }
    current += char
    bytes += size
  }
  parts.push(current)
  return parts.join('\r\n ')
}

function eventLines(event, stamp) {
  const times = eventTimes(event)
  const url = `${SITE_ORIGIN}${eventPath(event)}`
  const description = [event.description, event.link, url]
    .filter(Boolean)
    .join('\n\n')

  return [
    'BEGIN:VEVENT',
    `UID:ssan-${event.gcal_event_id || `event-${event.id}`}@northeasternsikhs.org`,
    `DTSTAMP:${stamp}`,
    times.allDay
      ? `DTSTART;VALUE=DATE:${compactDate(times.start)}`
      : `DTSTART:${compactInstant(times.start)}`,
    times.allDay
      ? `DTEND;VALUE=DATE:${compactDate(times.end)}`
      : `DTEND:${compactInstant(times.end)}`,
    `SUMMARY:${escapeText(event.title)}`,
    event.location && `LOCATION:${escapeText(event.location)}`,
    description && `DESCRIPTION:${escapeText(description)}`,
    event.category && `CATEGORIES:${escapeText(event.category)}`,
    `URL:${url}`,
    'END:VEVENT',
  ].filter(Boolean)
}

export function calendarFile(events, { name = CALENDAR_NAME, now = new Date() } = {}) {
  const stamp = compactInstant(now.toISOString())
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SSAN//northeasternsikhs.org//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(name)}`,
    'X-WR-TIMEZONE:America/New_York',
    'X-PUBLISHED-TTL:PT1H',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    ...events.flatMap((event) => eventLines(event, stamp)),
    'END:VCALENDAR',
  ]
  return `${lines.map(fold).join('\r\n')}\r\n`
}

// Browser only: download one event as a .ics file (Apple Calendar, Outlook).
export function downloadEventFile(event) {
  const blob = new Blob([calendarFile([event], { name: event.title })], {
    type: 'text/calendar;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${slugify(event.title) || 'ssan-event'}.ics`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
