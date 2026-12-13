import { useEffect, useState } from 'react'
import PageLink from '../components/PageLink'
import MailingListSignup from '../components/MailingListSignup'

import { supabase } from '../lib/supabase'
import { safeExternalUrl } from '../lib/externalUrls'
import './Applications.css'

function formatStatus(status) {
  if (status === 'coming-soon') {
    return 'Coming soon'
  }

  if (status === 'closed') {
    return 'Closed'
  }

  return 'Open'
}

function Applications() {
  const [opportunities, setOpportunities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadOpportunities() {
      try {
        const { data, error: loadError } =
          await supabase
            .from('involvement_opportunities')
            .select('*')
            .order('display_order', {
              ascending: true,
            })
            .order('id', {
              ascending: true,
            })

        if (loadError) {
          throw loadError
        }

        setOpportunities(data || [])
      } catch (loadError) {
        console.error(loadError)

        setError(
          'Could not load current opportunities.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadOpportunities()
  }, [])

  return (
    <main className="involvement-page">
      <section className="involvement-hero">
        <div className="involvement-hero-content">
          <h1>Get involved</h1>
          <p>
            Open applications and sign-ups, the SSAN
            mailing list, and other ways to take part in
            the Sikh community at Northeastern.
          </p>

          <div className="involvement-hero-buttons">
            <a
              href="#opportunities"
              className="involvement-gold-button"
            >
              See what is open
            </a>

            <PageLink
              page="schedule"
              to="/schedule"
              className="involvement-hero-outline"
            >
              Upcoming events
            </PageLink>
          </div>
        </div>
      </section>

      <section
        className="involvement-section"
        id="opportunities"
      >
        <div className="involvement-container">
          <div className="involvement-section-heading">
            <h2>Applications and sign-ups</h2>
            <p>
              Board positions, volunteer roles and event
              sign-ups are listed here while they are open.
            </p>
          </div>

          {loading && (
            <p className="involvement-state">
              Loading opportunities…
            </p>
          )}

          {!loading && error && (
            <p className="involvement-state involvement-error" role="alert">
              {error}
            </p>
          )}

          {!loading &&
            !error &&
            opportunities.length === 0 && (
              <div className="involvement-empty">
                <h3>
                  Nothing is open right now.
                </h3>
                <p>
                  New applications and sign-ups are
                  announced on Instagram and the mailing
                  list below.
                </p>
              </div>
            )}

          {!loading &&
            !error &&
            opportunities.length > 0 && (
              <ul className="involvement-list">
                {opportunities.map(
                  (opportunity) => {
                    const status =
                      opportunity.status || 'open'
                    const opportunityLink =
                      safeExternalUrl(opportunity.link)

                    return (
                      <li
                        className="involvement-item"
                        key={opportunity.id}
                      >
                        <div className="involvement-item-copy">
                          <p className="involvement-item-meta">
                            {opportunity.category && (
                              <span className="involvement-category">
                                {opportunity.category}
                              </span>
                            )}
                            <span
                              className={`involvement-status involvement-status-${status}`}
                            >
                              {formatStatus(status)}
                            </span>
                          </p>

                          <h3>{opportunity.title}</h3>

                          {opportunity.description && (
                            <p>{opportunity.description}</p>
                          )}
                        </div>

                        <div className="involvement-item-action">
                          {status === 'open' &&
                            opportunityLink && (
                              <a
                                href={opportunityLink}
                                target="_blank"
                                rel="noreferrer"
                                className="involvement-primary-button"
                              >
                                Apply / Sign up
                              </a>
                            )}

                          {status === 'open' &&
                            !opportunityLink && (
                              <span className="involvement-unavailable">
                                Details coming soon
                              </span>
                            )}

                          {status === 'coming-soon' && (
                            <span className="involvement-unavailable">
                              Link coming soon
                            </span>
                          )}

                          {status === 'closed' && (
                            <span className="involvement-unavailable">
                              This opportunity is closed
                            </span>
                          )}
                        </div>
                      </li>
                    )
                  }
                )}
              </ul>
            )}
        </div>
      </section>

      <section className="involvement-section involvement-more">
        <div className="involvement-container involvement-more-layout">
          <h2>
            You do not need a position to be part of
            the community.
          </h2>

          <ul className="involvement-paths">
            <li>
              <PageLink page="schedule" to="/schedule">
                <strong>Come to an event</strong>
                <span>
                  Gatherings, seva, discussions and
                  social events, open to everyone.
                </span>
              </PageLink>
            </li>

            <li>
              <a
                href="https://www.instagram.com/ssanboston/"
                target="_blank"
                rel="noreferrer"
              >
                <strong>Follow @SSANBoston</strong>
                <span>
                  Announcements, event photos and new
                  applications on Instagram.
                </span>
              </a>
            </li>

            <li>
              <PageLink page="eboard" to="/eboard">
                <strong>Meet the E-Board</strong>
                <span>
                  The students who run SSAN this year.
                </span>
              </PageLink>
            </li>
          </ul>
        </div>
      </section>

      <section className="involvement-section involvement-mailing">
        <div className="involvement-container">
          <MailingListSignup id="mailing-list" />
        </div>
      </section>
    </main>
  )
}

export default Applications
