import { useEffect, useMemo, useState } from 'react'
import {
  getEvents,
  formatEventDate,
  isCurrentOrUpcomingEvent,
} from '../lib/events'
import { safeExternalUrl } from '../lib/externalUrls'

const ALL = 'All events'

function parseLocalDate(dateString) {
  const [year, month, day] = String(dateString || '').split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

function monthKey(dateString) {
  const date = parseLocalDate(dateString)
  if (!date) return 'Date to be announced'
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

function weekday(dateString) {
  const date = parseLocalDate(dateString)
  return date ? date.toLocaleDateString('en-US', { weekday: 'long' }) : ''
}

function groupByMonth(events) {
  const groups = []
  for (const event of events) {
    const key = monthKey(event.event_date)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.events.push(event)
    else groups.push({ key, events: [event] })
  }
  return groups
}

function EventRow({ event, past = false }) {
  const date = formatEventDate(event.event_date)
  const eventLink = safeExternalUrl(event.link)

  return (
    <li className={past ? 'cal-event cal-event-past' : 'cal-event'}>
      <time className="cal-date" dateTime={event.event_date}>
        <span className="cal-date-month">{date.month}</span>
        <strong>{date.day}</strong>
        <span className="cal-date-weekday">{weekday(event.event_date)}</span>
      </time>

      <div className="cal-body">
        {event.category && <p className="ed-category">{event.category}</p>}
        <h3>{event.title}</h3>
        {event.description && <p className="cal-description">{event.description}</p>}
        {eventLink && (
          <a href={eventLink} target="_blank" rel="noreferrer" className="ed-link">
            Event details
          </a>
        )}
      </div>

      <dl className="cal-facts">
        <div>
          <dt>Time</dt>
          <dd>{event.time || 'To be announced'}</dd>
        </div>
        <div>
          <dt>Place</dt>
          <dd>{event.location || 'To be announced'}</dd>
        </div>
      </dl>
    </li>
  )
}

function Schedule() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [category, setCategory] = useState(ALL)
  const [showPastChoice, setShowPast] = useState(null)

  useEffect(() => {
    getEvents()
      .then(setEvents)
      .catch((loadError) => {
        console.error(loadError)
        setError('Unable to load the schedule right now.')
      })
      .finally(() => setLoading(false))
  }, [])

  const categories = useMemo(() => {
    const names = new Set(
      events.map((event) => event.category?.trim()).filter(Boolean)
    )
    return [ALL, ...[...names].sort((a, b) => a.localeCompare(b))]
  }, [events])

  const filtered = events.filter(
    (event) => category === ALL || event.category?.trim() === category
  )
  const upcoming = filtered.filter((event) => isCurrentOrUpcomingEvent(event.event_date))
  const past = filtered
    .filter((event) => !isCurrentOrUpcomingEvent(event.event_date))
    .reverse()

  // With nothing upcoming, open the past events unless the reader closed them.
  const showPast = showPastChoice ?? upcoming.length === 0
  const nextEvent = upcoming[0]
  const laterGroups = groupByMonth(upcoming.slice(1))

  return (
    <main className="inner-page cal">
      <header className="ed-page-head">
        <p className="ed-kicker">Events &amp; programming</p>
        <h1>Schedule</h1>
        <p>
          Kirtan, Gurpurab celebrations, seva, Gurdwara visits,
          interfaith dialogue, and gatherings of the sangat. Events are
          open to everyone.
        </p>
      </header>

      <section className="cal-section" aria-label="Events">
        {loading && <p className="ed-status" role="status">Loading the schedule…</p>}

        {error && <p className="ed-status ed-status-error" role="alert">{error}</p>}

        {!loading && !error && events.length === 0 && (
          <p className="ed-status">No events have been posted yet.</p>
        )}

        {!loading && !error && events.length > 0 && (
          <>
            {categories.length > 2 && (
              <div className="cal-filter" role="group" aria-label="Filter by event type">
                {categories.map((name) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={category === name}
                    onClick={() => setCategory(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}

            {nextEvent ? (
              <div className="cal-next">
                <h2 className="ed-section-label">Next event</h2>
                <ol className="cal-list">
                  <EventRow event={nextEvent} />
                </ol>
              </div>
            ) : (
              <p className="ed-status">
                No upcoming {category === ALL ? '' : `${category.toLowerCase()} `}
                events are scheduled. Follow{' '}
                <a href="https://www.instagram.com/nssaboston/" target="_blank" rel="noreferrer">
                  @nssaboston
                </a>{' '}
                for announcements.
              </p>
            )}

            {laterGroups.map((group) => (
              <section className="cal-month" key={group.key} aria-label={group.key}>
                <h2 className="cal-month-title">{group.key}</h2>
                <ol className="cal-list">
                  {group.events.map((event) => (
                    <EventRow event={event} key={event.id} />
                  ))}
                </ol>
              </section>
            ))}

            {past.length > 0 && (
              <section className="cal-past">
                <button
                  type="button"
                  className="cal-past-toggle"
                  aria-expanded={showPast}
                  aria-controls="cal-past-list"
                  onClick={() => setShowPast(!showPast)}
                >
                  {showPast ? 'Hide' : 'Show'} past events ({past.length})
                </button>

                {showPast && (
                  <ol className="cal-list" id="cal-past-list">
                    {past.map((event) => (
                      <EventRow event={event} key={event.id} past />
                    ))}
                  </ol>
                )}
              </section>
            )}
          </>
        )}
      </section>
    </main>
  )
}

export default Schedule
