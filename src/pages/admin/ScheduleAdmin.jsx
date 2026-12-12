import { useEffect, useState } from 'react'

import { getEvents, isCurrentOrUpcomingEvent } from '../../lib/events'

// Events mirror the SSAN Google Calendar (scripts/sync-calendar-events.mjs,
// run hourly by GitHub Actions). Anything changed here would be undone by
// the next sync, so this page only shows the current state.
const CALENDAR_URL = 'https://calendar.google.com/'
const SYNC_RUNS_URL =
    'https://github.com/suchnoorahuja-afk/northeastern-sikh-student-association/actions/workflows/sync-calendar-events.yml'

function EventsTable({ events }) {
    return (
        <div className="admin-table-wrapper">
            <table className="admin-schedule-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Event</th>
                        <th>Time</th>
                        <th>Location</th>
                        <th>Category</th>
                    </tr>
                </thead>

                <tbody>
                    {events.map((event) => (
                        <tr key={event.id}>
                            <td>{event.event_date}</td>
                            <td>{event.title}</td>
                            <td>{event.time || '—'}</td>
                            <td>{event.location || '—'}</td>
                            <td>{event.category || '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

function ScheduleAdmin() {
    const [events, setEvents] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        getEvents()
            .then(setEvents)
            .catch((loadError) => {
                console.error(loadError)
                setError('Could not load events.')
            })
            .finally(() => setLoading(false))
    }, [])

    const upcoming = events.filter((event) =>
        isCurrentOrUpcomingEvent(event.event_date)
    )
    const past = events.filter(
        (event) => !isCurrentOrUpcomingEvent(event.event_date)
    )

    return (
        <section className="admin-section">
            <p className="admin-intro">
                Events come from the SSAN Events calendar in{' '}
                <a href={CALENDAR_URL} target="_blank" rel="noreferrer">
                    Google Calendar
                </a>
                . Add, edit or delete an event there and the website follows
                within the hour. Events marked Private stay off the website.
            </p>

            <p className="admin-intro admin-intro-small">
                In an event&rsquo;s description, a line such as{' '}
                <code>Category: Seva</code> sets its category, and the first
                link becomes its &ldquo;Event details&rdquo; button. Need it
                sooner? Open the{' '}
                <a href={SYNC_RUNS_URL} target="_blank" rel="noreferrer">
                    calendar sync on GitHub
                </a>{' '}
                and choose Run workflow.
            </p>

            {error && <p className="admin-error-message">{error}</p>}

            <div className="admin-current-card">
                <h2>
                    Upcoming
                    {upcoming.length > 0 && (
                        <span className="admin-count"> {upcoming.length}</span>
                    )}
                </h2>

                {loading && (
                    <p className="admin-card-description">Loading…</p>
                )}

                {!loading && !error && upcoming.length === 0 && (
                    <p className="admin-card-description">
                        No upcoming events. Add one to the calendar.
                    </p>
                )}

                {upcoming.length > 0 && <EventsTable events={upcoming} />}
            </div>

            {past.length > 0 && (
                <div className="admin-current-card">
                    <h2>
                        Earlier this year
                        <span className="admin-count"> {past.length}</span>
                    </h2>

                    <EventsTable events={[...past].reverse()} />
                </div>
            )}
        </section>
    )
}

export default ScheduleAdmin
