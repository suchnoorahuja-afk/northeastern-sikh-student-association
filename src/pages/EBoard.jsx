import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePageVisibility } from '../lib/sitePages'
import { getEBoardMembers } from '../lib/eboard'

function academicYear(today = new Date()) {
  const year = today.getFullYear()
  const start = today.getMonth() >= 6 ? year : year - 1
  return `${start}–${String(start + 1).slice(-2)}`
}

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function MemberPortrait({ member }) {
  const [failed, setFailed] = useState(false)

  if (!member.photo_url || failed) {
    return (
      <div className="dir-portrait dir-portrait-empty" aria-hidden="true">
        <span>{initials(member.name)}</span>
      </div>
    )
  }

  return (
    <div className="dir-portrait">
      <img
        src={member.photo_url}
        alt={`Portrait of ${member.name}`}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </div>
  )
}

function EBoard() {
  const [members, setMembers] = useState([])
  const { isVisible } = usePageVisibility()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getEBoardMembers()
      .then(setMembers)
      .catch((loadError) => {
        console.error(loadError)
        setError('Unable to load the executive board right now.')
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <main className="inner-page dir">
      <header className="ed-page-head">
        <p className="ed-kicker">Leadership · {academicYear()}</p>
        <h1>Executive Board</h1>
        <p>
          The officers and advisor who lead SSAN&rsquo;s programming,
          seva, and sangat at Northeastern on behalf of its members.
        </p>
      </header>

      <section className="dir-section" aria-label="Executive board members">
        {loading && <p className="ed-status" role="status">Loading the executive board…</p>}

        {error && <p className="ed-status ed-status-error" role="alert">{error}</p>}

        {!loading && !error && members.length === 0 && (
          <p className="ed-status">The current executive board will be listed here soon.</p>
        )}

        {!loading && !error && members.length > 0 && (
          <ul className="dir-grid">
            {members.map((member) => (
              <li className="dir-member" key={member.id}>
                <MemberPortrait member={member} />
                <p className="dir-role">{member.role}</p>
                <h2 className="dir-name">{member.name}</h2>
              </li>
            ))}
          </ul>
        )}

        {(isVisible('archive') || isVisible('applications')) && (
        <aside className="dir-notes">
          {isVisible('archive') && (
          <div>
            <h2>Former leadership</h2>
            <p>
              Officers and members from past years are recorded in the{' '}
              <Link to="/archive">member archive</Link>.
            </p>
          </div>
          )}
          {isVisible('applications') && (
          <div>
            <h2>Serving on the board</h2>
            <p>
              Board positions open through{' '}
              <Link to="/applications">applications and sign-ups</Link>{' '}
              when announced.
            </p>
          </div>
          )}
        </aside>
        )}
      </section>
    </main>
  )
}

export default EBoard
