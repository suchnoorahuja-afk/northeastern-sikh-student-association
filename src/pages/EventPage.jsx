import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { getEvent, formatEventDate, isCurrentOrUpcomingEvent } from '../lib/events'
import { eventIdFromSlug, eventPath, SITE_ORIGIN } from '../lib/calendarFiles'
import { safeExternalUrl } from '../lib/externalUrls'
import EventActions from '../components/EventActions'
import CalendarSubscribe from '../components/CalendarSubscribe'

function longDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function setMeta(selector, content) {
  document.querySelector(selector)?.setAttribute('content', content)
}

// One event, at /events/<id>-<title>: the address people share. The server
// fills in the preview card (api/event-page.js); this sets the same title
// while browsing the site.
function EventPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const id = eventIdFromSlug(slug)
  const [state, setState] = useState({ loading: true, event: null, error: '' })

  useEffect(() => {
    if (!id) return
    let active = true

    getEvent(id)
      .then((event) => active && setState({ loading: false, event, error: '' }))
      .catch((error) => {
        console.error(error)
        if (active) setState({ loading: false, event: null, error: 'Unable to load this event right now.' })
      })

    return () => {
      active = false
    }
  }, [id])

  const { loading, event, error } = id
    ? state
    : { loading: false, event: null, error: '' }

  useEffect(() => {
    if (!event) return

    const path = eventPath(event)
    if (slug !== path.split('/').pop()) {
      navigate(path, { replace: true }) // tidy an old or shortened address
    }

    const title = `${event.title} | SSAN Events`
    document.title = title
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${SITE_ORIGIN}${path}`)
    setMeta('meta[property="og:title"]', title)
    setMeta('meta[name="twitter:title"]', title)
    setMeta('meta[property="og:url"]', `${SITE_ORIGIN}${path}`)
    setMeta('meta[name="robots"]', 'index, follow')
  }, [event, slug, navigate])

  if (loading) {
    return (
      <main className="inner-page cal event-page">
        <p className="ed-status" role="status">Loading the event…</p>
      </main>
    )
  }

  if (!event) {
    return (
      <main className="inner-page cal event-page">
        <header className="ed-page-head">
          <p className="ed-kicker">SSAN events</p>
          <h1>{error ? 'Something went wrong' : 'Event not found'}</h1>
          <p>
            {error ||
              'This event may have been moved or removed from the calendar.'}
          </p>
        </header>
        <div className="event-page-back">
          <Link className="ed-link" to="/schedule">See all events</Link>
        </div>
      </main>
    )
  }

  const date = formatEventDate(event.event_date)
  const eventLink = safeExternalUrl(event.link)
  const upcoming = isCurrentOrUpcomingEvent(event.event_date)

  return (
    <main className="inner-page cal event-page">
      <header className="ed-page-head event-page-head">
        <p className="ed-kicker">
          <Link to="/schedule">Schedule</Link>
          {event.category && <> · {event.category}</>}
        </p>
        <h1>{event.title}</h1>
        {!upcoming && <p className="event-page-past">This event has already taken place.</p>}
      </header>

      <section className="event-page-body" aria-label="Event details">
        <time className="cal-date" dateTime={event.event_date}>
          <span className="cal-date-month">{date.month}</span>
          <strong>{date.day}</strong>
        </time>

        <div className="cal-body">
          <dl className="event-page-facts">
            <div>
              <dt>Date</dt>
              <dd>{longDate(event.event_date)}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{event.time || 'To be announced'}</dd>
            </div>
            <div>
              <dt>Place</dt>
              <dd>{event.location || 'To be announced'}</dd>
            </div>
          </dl>

          {event.description && <p className="cal-description">{event.description}</p>}

          {eventLink && (
            <p>
              <a href={eventLink} target="_blank" rel="noreferrer" className="ed-link">
                Event details
              </a>
            </p>
          )}

          {upcoming && <EventActions event={event} />}

          <p className="event-page-back">
            <Link className="ed-link" to="/schedule">All events</Link>
          </p>
        </div>
      </section>

      <div className="cal-section">
        <CalendarSubscribe />
      </div>
    </main>
  )
}

export default EventPage
