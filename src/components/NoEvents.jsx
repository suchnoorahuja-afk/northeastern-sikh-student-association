import { Link } from 'react-router-dom'

import { usePageVisibility } from '../lib/sitePages'

const INSTAGRAM_URL = 'https://www.instagram.com/ssanboston/'

// Shown on the Schedule page and homepage when no upcoming events are
// posted. With a category filter on, it offers to clear the filter.
function NoEvents({ category, onShowAll, headingLevel = 'h2' }) {
    const Heading = headingLevel
    const filtered = Boolean(category)
    const { isVisible } = usePageVisibility()

    return (
        <div className="ed-empty" role="status">
            <Heading className="ed-empty-title">
                {filtered
                    ? `No upcoming ${category.toLowerCase()} events`
                    : 'Nothing on the calendar right now'}
            </Heading>

            <p>
                {filtered
                    ? 'Other kinds of events may still be coming up.'
                    : 'New events appear here as soon as the board posts them. Until then, there are still ways to join the sangat.'}
            </p>

            <ul className="ed-empty-links">
                {filtered && onShowAll && (
                    <li>
                        <button type="button" className="ed-link" onClick={onShowAll}>
                            Show all events
                        </button>
                    </li>
                )}
                <li>
                    <a className="ed-link" href={INSTAGRAM_URL} target="_blank" rel="noreferrer">
                        Follow @SSANBoston for announcements
                    </a>
                </li>
                {!filtered && (
                    <>
                        {isVisible('gurdwaras') && (
                        <li>
                            <Link className="ed-link" to="/gurdwaras">
                                Visit a Gurdwara in Greater Boston
                            </Link>
                        </li>
                        )}
                        {isVisible('applications') && (
                        <li>
                            <Link className="ed-link" to="/applications">
                                Get involved with SSAN
                            </Link>
                        </li>
                        )}
                    </>
                )}
            </ul>
        </div>
    )
}

export default NoEvents
