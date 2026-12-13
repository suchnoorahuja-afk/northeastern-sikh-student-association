// /events/<id>-<title> (vercel.json rewrites it here). Returns the normal
// website page with the event's title, description and preview card filled
// in, so links shared in Instagram, iMessage or WhatsApp show the event, and
// Google can list it. The website itself then shows the event as usual.

import { eventIdFromSlug, eventPath, eventTimes, SITE_ORIGIN } from '../src/lib/calendarFiles.js'
import { hasSupabase, isPageHidden, selectRows } from './_shared.js'

const FIELDS = 'id,event_date,title,time,location,category,description,link,starts_at,ends_at,end_date'

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char])

function longDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

export function eventSummary(event) {
  const when = [longDate(event.event_date), event.time].filter(Boolean).join(', ')
  const where = event.location ? ` at ${event.location}` : ''
  const about = event.description ? ` ${event.description.replace(/\s+/g, ' ').slice(0, 200)}` : ''
  return `${when}${where}.${about}`.trim()
}

function structuredData(event, url) {
  const times = eventTimes(event)
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    startDate: times.start,
    endDate: times.allDay ? undefined : times.end,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    description: event.description || undefined,
    url,
    image: [`${SITE_ORIGIN}/ssan-social-share.png`],
    location: event.location
      ? { '@type': 'Place', name: event.location, address: event.location }
      : undefined,
    organizer: {
      '@type': 'Organization',
      name: 'Sikh Student Association at Northeastern',
      url: `${SITE_ORIGIN}/`,
    },
    isAccessibleForFree: true,
  }
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

function setTag(html, pattern, replacement) {
  return pattern.test(html) ? html.replace(pattern, replacement) : html
}

export function pageWithEvent(html, event) {
  const url = `${SITE_ORIGIN}${eventPath(event)}`
  const title = escapeHtml(`${event.title} | SSAN Events`)
  const description = escapeHtml(eventSummary(event))

  let page = html
  page = setTag(page, /<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
  page = setTag(page, /<meta name="description"[\s\S]*?\/>/, `<meta name="description" content="${description}" />`)
  page = setTag(page, /<link rel="canonical"[\s\S]*?\/>/, `<link rel="canonical" href="${url}" />`)
  page = setTag(page, /<meta property="og:type"[\s\S]*?\/>/, '<meta property="og:type" content="article" />')
  page = setTag(page, /<meta property="og:title"[\s\S]*?\/>/, `<meta property="og:title" content="${title}" />`)
  page = setTag(page, /<meta property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${description}" />`)
  page = setTag(page, /<meta property="og:url"[\s\S]*?\/>/, `<meta property="og:url" content="${url}" />`)
  page = setTag(page, /<meta name="twitter:title"[\s\S]*?\/>/, `<meta name="twitter:title" content="${title}" />`)
  page = setTag(page, /<meta name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${description}" />`)
  return page.replace(
    '</head>',
    `  <script type="application/ld+json">${structuredData(event, url)}</script>\n</head>`
  )
}

export async function GET(request) {
  const requestUrl = new URL(request.url)
  const shell = await fetch(new URL('/', requestUrl))
  if (!shell.ok) {
    return new Response(null, { status: 302, headers: { Location: '/schedule' } })
  }
  let html = await shell.text()

  try {
    const id = eventIdFromSlug(requestUrl.searchParams.get('slug'))
    if (id && hasSupabase() && !(await isPageHidden('schedule'))) {
      const [event] = await selectRows('events', `select=${FIELDS}&id=eq.${id}`)
      if (event) html = pageWithEvent(html, event)
    }
  } catch (error) {
    // The plain page still works; only the preview card is missing.
    console.error('Event page:', error)
  }

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600',
    },
  })
}
