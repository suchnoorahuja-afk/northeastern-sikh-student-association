import { useEffect, useState } from 'react'

import {
  formatGazetteDate,
  getGazettes,
} from '../lib/gazettes'
import { safeExternalUrl } from '../lib/externalUrls'

function issueYear(dateString) {
  return String(dateString || '').slice(0, 4) || 'Undated'
}

function groupByYear(issues) {
  const groups = []
  for (const issue of issues) {
    const year = issueYear(issue.issue_date)
    const last = groups[groups.length - 1]
    if (last && last.year === year) last.issues.push(issue)
    else groups.push({ year, issues: [issue] })
  }
  return groups
}

function Cover({ issue, eager = false }) {
  if (!issue.cover_url) {
    return (
      <div className="gz-cover gz-cover-empty" aria-hidden="true">
        <span>The Sikh Gazette</span>
        <small>{formatGazetteDate(issue.issue_date)}</small>
      </div>
    )
  }

  return (
    <div className="gz-cover">
      <img
        src={issue.cover_url}
        alt={`Cover of ${issue.title}`}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
      />
    </div>
  )
}

function MaybeLink({ href, children, className, label }) {
  if (!href) return <div className={className}>{children}</div>
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  )
}

function Gazette() {
  const [gazettes, setGazettes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getGazettes()
      .then(setGazettes)
      .catch((loadError) => {
        console.error(loadError)
        setError('Could not load Sikh Gazette issues.')
      })
      .finally(() => setLoading(false))
  }, [])

  const latest = gazettes[0]
  const latestLink = safeExternalUrl(latest?.link)
  const archive = groupByYear(gazettes.slice(1))

  return (
    <main className="gz">
      <header className="gz-masthead">
        <p className="gz-masthead-meta">
          <span>Sikh Student Association at Northeastern</span>
          <span>Boston, Massachusetts</span>
        </p>
        <h1 className="gz-nameplate">The Sikh Gazette</h1>
        <p className="gz-masthead-meta gz-masthead-meta-lower">
          <span>Community stories · Event recaps · Student reflections</span>
          {gazettes.length > 0 && (
            <span>
              {gazettes.length} {gazettes.length === 1 ? 'issue' : 'issues'} published
            </span>
          )}
        </p>
      </header>

      <div className="gz-body">
        {loading && <p className="ed-status" role="status">Loading issues…</p>}

        {!loading && error && <p className="ed-status ed-status-error" role="alert">{error}</p>}

        {!loading && !error && gazettes.length === 0 && (
          <p className="ed-status">No issues of the Sikh Gazette have been published yet.</p>
        )}

        {!loading && !error && latest && (
          <article className="gz-lead" aria-labelledby="gz-lead-title">
            <MaybeLink
              href={latestLink}
              className="gz-lead-cover"
              label={`Read ${latest.title}`}
            >
              <Cover issue={latest} eager />
            </MaybeLink>

            <div className="gz-lead-copy">
              <p className="ed-kicker">Current issue</p>
              <h2 id="gz-lead-title">{latest.title}</h2>
              <p className="gz-dateline">
                <time dateTime={latest.issue_date}>
                  {formatGazetteDate(latest.issue_date)}
                </time>
              </p>
              {latest.description && <p className="gz-dek">{latest.description}</p>}

              {latestLink ? (
                <a href={latestLink} target="_blank" rel="noreferrer" className="ed-button">
                  Read the issue
                </a>
              ) : (
                <p className="gz-unavailable">This issue is not available online.</p>
              )}
            </div>
          </article>
        )}

        {archive.length > 0 && (
          <section className="gz-archive" aria-labelledby="gz-archive-title">
            <h2 id="gz-archive-title" className="ed-section-label">
              Back issues
            </h2>

            {archive.map((group) => (
              <div className="gz-year" key={group.year}>
                <h3 className="gz-year-title">{group.year}</h3>
                <ul className="gz-issue-grid">
                  {group.issues.map((issue) => {
                    const link = safeExternalUrl(issue.link)
                    const date = formatGazetteDate(issue.issue_date)
                    const titleIsDate =
                      issue.title?.trim().toLowerCase() === date.toLowerCase()

                    return (
                      <li key={issue.id}>
                        <MaybeLink href={link} className="gz-issue">
                          <Cover issue={issue} />
                          {!titleIsDate && (
                            <p className="gz-issue-date">
                              <time dateTime={issue.issue_date}>{date}</time>
                            </p>
                          )}
                          <h4>{issue.title}</h4>
                          {issue.description && <p className="gz-issue-dek">{issue.description}</p>}
                          {!link && <p className="gz-unavailable">Not available online</p>}
                        </MaybeLink>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </section>
        )}

        <aside className="gz-colophon">
          <p>
            The Sikh Gazette is the newsletter of the Sikh Student
            Association at Northeastern. Issues open in a new tab.
          </p>
        </aside>
      </div>
    </main>
  )
}

export default Gazette
