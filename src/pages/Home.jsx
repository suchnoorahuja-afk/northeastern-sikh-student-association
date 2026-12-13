import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  getEvents,
  formatEventDate,
} from '../lib/events'
import {
  getGazettes,
  formatGazetteDate,
} from '../lib/gazettes'
import { getGalleryPhotoPage, thumbnailProps } from '../lib/gallery'
import { eventPath } from '../lib/calendarFiles'
import { safeExternalUrl } from '../lib/externalUrls'
import NoEvents from '../components/NoEvents'
import MailingListSignup from '../components/MailingListSignup'
import PageLink from '../components/PageLink'
import { usePageVisibility } from '../lib/sitePages'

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

const joinLinks = [
  { page: 'applications', path: '/applications', text: 'Get involved with SSAN' },
  { page: 'gurdwaras', path: '/gurdwaras', text: 'Gurdwaras in Greater Boston' },
  { page: 'eboard', path: '/eboard', text: 'Meet the executive board' },
]

function photoAlt(photo) {
  return photo.alt_text || photo.caption || 'SSAN community event'
}

// The cover cycles through the newest gallery photos.
const HERO_PHOTO_COUNT = 6
const HERO_SLIDE_MS = 6000

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

function HeroSlideshow({ photos }) {
  // The previous photo stays fully visible underneath while the next one
  // fades in on top, so the cover is never blank mid-transition.
  const [slide, setSlide] = useState({ index: 0, previous: null })
  const { index, previous } = slide
  // Visitors who ask for reduced motion start paused; anyone can pause.
  const [paused, setPaused] = useState(prefersReducedMotion)
  const [held, setHeld] = useState(false) // hover or keyboard focus
  // Which photos have finished downloading. The others start loading only
  // after the first has appeared, and the slideshow never switches to a
  // photo that is not ready, so the cover is never blank.
  const [loaded, setLoaded] = useState(() => new Set())

  const count = photos.length
  const playing = count > 1 && loaded.size > 1 && !paused && !held

  useEffect(() => {
    if (!playing) return undefined

    const timer = window.setInterval(() => {
      if (document.hidden) return
      setSlide((current) => {
        const next = (current.index + 1) % count
        return loaded.has(next)
          ? { index: next, previous: current.index }
          : current
      })
    }, HERO_SLIDE_MS)

    return () => window.clearInterval(timer)
  }, [playing, count, loaded])

  const current = photos[index]

  return (
    <figure
      className="hp-intro-figure"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false)
      }}
    >
      <div className="hp-slides">
        {photos.map((photo, i) => {
          const active = i === index
          const shouldLoad = i === 0 || loaded.has(0)

          return (
            <img
              key={photo.id}
              src={shouldLoad ? photo.image_url : undefined}
              alt={active ? photoAlt(photo) : ''}
              aria-hidden={active ? undefined : true}
              className={
                active ? 'is-active' : i === previous ? 'is-previous' : undefined
              }
              fetchPriority={i === 0 ? 'high' : 'low'}
              decoding="async"
              onLoad={() =>
                setLoaded((current) =>
                  current.has(i) ? current : new Set(current).add(i)
                )
              }
            />
          )
        })}
      </div>

      {(current.caption || count > 1) && (
        <figcaption className="hp-slide-bar">
          <span className="hp-slide-caption">{current.caption}</span>

          {count > 1 && (
            <span className="hp-slide-controls">
              <span className="hp-slide-count" aria-hidden="true">
                {index + 1} / {count}
              </span>
              <button
                type="button"
                className="hp-slide-toggle"
                onClick={() => setPaused((value) => !value)}
                aria-label={paused ? 'Play photo slideshow' : 'Pause photo slideshow'}
              >
                <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span>
              </button>
            </span>
          )}
        </figcaption>
      )}
    </figure>
  )
}

function Home() {
  const [events, setEvents] = useState([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [latestGazette, setLatestGazette] = useState(null)
  const [loadingGazette, setLoadingGazette] = useState(true)
  const [photos, setPhotos] = useState([])
  const [loadingPhotos, setLoadingPhotos] = useState(true)

  useEffect(() => {
    getEvents({ upcomingOnly: true, limit: 4 })
      .then(setEvents)
      .catch((error) => console.error('Could not load events:', error))
      .finally(() => setLoadingEvents(false))

    getGazettes({ limit: 1 })
      .then((data) => setLatestGazette(data[0] || null))
      .catch((error) => console.error('Could not load Gazette:', error))
      .finally(() => setLoadingGazette(false))

    getGalleryPhotoPage(0, HERO_PHOTO_COUNT + 5)
      .then((page) => setPhotos(page.photos))
      .catch((error) => console.error('Could not load photos:', error))
      .finally(() => setLoadingPhotos(false))
  }, [])

  // The cover cycles through the newest photos; the strip further down
  // shows the next few, so no photo appears twice on the page.
  const heroPhotos = photos.slice(0, HERO_PHOTO_COUNT)
  const galleryPhotos = photos.slice(HERO_PHOTO_COUNT, HERO_PHOTO_COUNT + 5)
  const gazetteLink = safeExternalUrl(latestGazette?.link)

  // Sections for pages an admin has hidden are left out entirely.
  const { isVisible } = usePageVisibility()
  const visibleJoinLinks = joinLinks.filter((link) => isVisible(link.page))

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
            <PageLink page="schedule" to="/schedule" className="ed-button">
              See the schedule
            </PageLink>
            <PageLink page="about" to="/about" className="ed-link">
              About SSAN
            </PageLink>
          </div>
        </div>

        {heroPhotos.length > 0 ? (
          <HeroSlideshow photos={heroPhotos} />
        ) : (
          <figure className="hp-intro-figure hp-intro-figure-empty">
            {!loadingPhotos && (
              <img src="/ssan-logo.png" alt="SSAN crest" />
            )}
          </figure>
        )}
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
      {isVisible('schedule') && (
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

        {!loadingEvents && events.length === 0 && <NoEvents headingLevel="h3" />}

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
                    <h3>
                      <Link to={eventPath(event)} className="cal-title-link">{event.title}</Link>
                    </h3>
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
      )}

      {/* Photographs */}
      {isVisible('gallery') && galleryPhotos.length >= 3 && (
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
                <img {...thumbnailProps(photo)} alt={photoAlt(photo)} loading="lazy" decoding="async" />
                {photo.caption && <figcaption>{photo.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Sikh Gazette */}
      {isVisible('gazette') && (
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
      )}

      {/* Invitation */}
      <section className="hp-join" aria-labelledby="hp-join-title">
        <h2 id="hp-join-title">Everyone is welcome in the sangat.</h2>
        <p>
          You do not need to be Sikh, or to know anything about Sikhi, to
          join us. Come to an event, sign up for the mailing list, or find
          a Gurdwara near campus.
        </p>
        <MailingListSignup id="mailing-list" headingLevel="h3" compact />
        {visibleJoinLinks.length > 0 && (
          <ul className="hp-join-links">
            {visibleJoinLinks.map((link) => (
              <li key={link.page}><Link to={link.path}>{link.text}</Link></li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

export default Home
