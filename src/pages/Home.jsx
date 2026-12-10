import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  getEvents,
  formatEventDate,
  isCurrentOrUpcomingEvent,
} from '../lib/events'
import {
  getGazettes,
  formatGazetteDate,
} from '../lib/gazettes'
import { getGalleryPhotoPage } from '../lib/gallery'
import { safeExternalUrl } from '../lib/externalUrls'

const pillars = [
  {
    gurmukhi: 'ਸਿੱਖੀ',
    name: 'Sikhi',
    text: 'Learning Sikh history, philosophy, and tradition through discussion, reflection, kirtan, and visits to the Gurdwara.',
  },
  {
    gurmukhi: 'ਸੇਵਾ',
    name: 'Seva',
    text: 'Putting selfless service into practice through volunteering across Northeastern and the greater Boston community.',
  },
  {
    gurmukhi: 'ਸੰਗਤ',
    name: 'Sangat',
    text: 'A community where students form friendships, support one another, and celebrate together throughout their time at Northeastern.',
  },
]

function photoAlt(photo) {
  return photo.alt_text || photo.caption || 'SSAN community event'
}

function Home() {
  const [events, setEvents] = useState([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [latestGazette, setLatestGazette] = useState(null)
  const [loadingGazette, setLoadingGazette] = useState(true)
  const [photos, setPhotos] = useState([])
  const [loadingPhotos, setLoadingPhotos] = useState(true)

  useEffect(() => {
    getEvents()
      .then((data) =>
        setEvents(
          data
            .filter((event) => isCurrentOrUpcomingEvent(event.event_date))
            .slice(0, 4)
        )
      )
      .catch((error) => console.error('Could not load events:', error))
      .finally(() => setLoadingEvents(false))

    getGazettes()
      .then((data) => setLatestGazette(data[0] || null))
      .catch((error) => console.error('Could not load Gazette:', error))
      .finally(() => setLoadingGazette(false))

    getGalleryPhotoPage(0, 6)
      .then((page) => setPhotos(page.photos))
      .catch((error) => console.error('Could not load photos:', error))
      .finally(() => setLoadingPhotos(false))
  }, [])

  const leadPhoto = photos[0]
  const galleryPhotos = photos.slice(1, 6)
  const gazetteLink = safeExternalUrl(latestGazette?.link)

  return (
    <main className="home hp">
      {/* Introduction */}
      <section className="hp-intro" aria-labelledby="hp-title">
        <div className="hp-intro-text">
          <p className="ed-kicker">
            Northeastern University · Boston, Massachusetts
          </p>

          <h1 id="hp-title" className="hp-title">
            Sikh Student Association
            <span> at Northeastern</span>
          </h1>

          <p className="hp-motto" lang="pa">
            ਸਿੱਖੀ · ਸੇਵਾ · ਸੰਗਤ
          </p>

          <p className="hp-lede">
            A student community rooted in Sikhi, seva, and sangat. We
            gather for kirtan and Gurpurabs, visit local Gurdwaras, serve
            across Boston, and welcome anyone who wants to learn about
            Sikhi, whether or not they are Sikh.
          </p>

          <div className="hp-intro-links">
            <Link to="/schedule" className="ed-button">
              See the schedule
            </Link>
            <Link to="/about" className="ed-link">
              About SSAN
            </Link>
          </div>
        </div>

        <figure
          className={
            leadPhoto ? 'hp-intro-figure' : 'hp-intro-figure hp-intro-figure-empty'
          }
        >
          {leadPhoto ? (
            <>
              <img
                src={leadPhoto.image_url}
                alt={photoAlt(leadPhoto)}
                fetchPriority="high"
              />
              {leadPhoto.caption && (
                <figcaption>{leadPhoto.caption}</figcaption>
              )}
            </>
          ) : (
            !loadingPhotos && (
              <img src="/ssan-logo.png" alt="SSAN crest" />
            )
          )}
        </figure>
      </section>

      {/* Pillars */}
      <section className="hp-pillars" aria-labelledby="hp-pillars-title">
        <h2 id="hp-pillars-title" className="ed-section-label">
          What we are built on
        </h2>

        <ol className="hp-pillar-list">
          {pillars.map((pillar) => (
            <li key={pillar.name}>
              <p className="hp-pillar-gurmukhi" lang="pa" aria-hidden="true">
                {pillar.gurmukhi}
              </p>
              <h3>{pillar.name}</h3>
              <p>{pillar.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Upcoming events */}
      <section className="hp-events" aria-labelledby="hp-events-title">
        <header className="hp-section-head">
          <h2 id="hp-events-title">On the calendar</h2>
          <Link to="/schedule" className="ed-link">
            Full schedule
          </Link>
        </header>

        {loadingEvents && (
          <p className="ed-status" role="status">Loading upcoming events…</p>
        )}

        {!loadingEvents && events.length === 0 && (
          <p className="ed-status">
            The next events have not been posted yet. Follow{' '}
            <a href="https://www.instagram.com/nssaboston/" target="_blank" rel="noreferrer">
              @nssaboston
            </a>{' '}
            for announcements.
          </p>
        )}

        {!loadingEvents && events.length > 0 && (
          <ol className="hp-event-list">
            {events.map((event) => {
              const date = formatEventDate(event.event_date)

              return (
                <li key={event.id}>
                  <time className="hp-event-date" dateTime={event.event_date}>
                    <span>{date.month}</span>
                    <strong>{date.day}</strong>
                  </time>
                  <div>
                    {event.category && (
                      <p className="ed-category">{event.category}</p>
                    )}
                    <h3>{event.title}</h3>
                    <p className="hp-event-meta">
                      {[event.time || 'Time to be announced', event.location]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </section>

      {/* Photographs */}
      {galleryPhotos.length >= 3 && (
        <section className="hp-photos" aria-labelledby="hp-photos-title">
          <header className="hp-section-head">
            <h2 id="hp-photos-title">From our gatherings</h2>
            <Link to="/gallery" className="ed-link">
              Photo gallery
            </Link>
          </header>

          <div className={`hp-photo-grid hp-photo-grid-${galleryPhotos.length}`}>
            {galleryPhotos.map((photo) => (
              <figure key={photo.id}>
                <img src={photo.image_url} alt={photoAlt(photo)} loading="lazy" />
                {photo.caption && <figcaption>{photo.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Sikh Gazette */}
      <section className="hp-gazette" aria-labelledby="hp-gazette-title">
        <div className="hp-gazette-inner">
          <div className="hp-gazette-copy">
            <p className="ed-kicker">The student publication of SSAN</p>
            <h2 id="hp-gazette-title" className="gz-nameplate-small">
              The Sikh Gazette
            </h2>

            {loadingGazette && <p role="status">Loading the latest issue…</p>}

            {!loadingGazette && !latestGazette && (
              <p>
                Community stories, event recaps, and reflections from
                students. New issues will appear here when published.
              </p>
            )}

            {!loadingGazette && latestGazette && (
              <>
                <p className="hp-gazette-issue">
                  Latest issue · {formatGazetteDate(latestGazette.issue_date)}
                </p>
                <h3>{latestGazette.title}</h3>
                {latestGazette.description && (
                  <p>{latestGazette.description}</p>
                )}
              </>
            )}

            <div className="hp-intro-links">
              {gazetteLink && (
                <a href={gazetteLink} target="_blank" rel="noreferrer" className="ed-button ed-button-light">
                  Read this issue
                </a>
              )}
              <Link to="/gazette" className="ed-link">
                All issues
              </Link>
            </div>
          </div>

          {latestGazette?.cover_url && (
            <div className="hp-gazette-cover">
              <img
                src={latestGazette.cover_url}
                alt={`Cover of ${latestGazette.title}`}
                loading="lazy"
              />
            </div>
          )}
        </div>
      </section>

      {/* Invitation */}
      <section className="hp-join" aria-labelledby="hp-join-title">
        <h2 id="hp-join-title">Everyone is welcome in the sangat.</h2>
        <p>
          You do not need to be Sikh, or to know anything about Sikhi, to
          join us. Come to an event, sign up for the mailing list, or find
          a Gurdwara near campus.
        </p>
        <ul className="hp-join-links">
          <li><Link to="/applications">Join the mailing list and get involved</Link></li>
          <li><Link to="/gurdwaras">Gurdwaras in Greater Boston</Link></li>
          <li><Link to="/eboard">Meet the executive board</Link></li>
        </ul>
      </section>
    </main>
  )
}

export default Home
