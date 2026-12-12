import { Link } from 'react-router-dom'

import { usePageVisibility } from '../lib/sitePages'

// Wraps a hideable page's route. Visitors see a short notice while the page
// is hidden; signed-in board members see the page with a banner.
function PageGate({ page, children }) {
  const { isVisible, canPreview } = usePageVisibility()

  if (isVisible(page)) return children

  if (canPreview) {
    return (
      <>
        <p className="page-hidden-banner" role="status">
          This page is hidden from the public. Only signed-in board members
          can see it. Turn it back on in Admin → Pages.
        </p>
        {children}
      </>
    )
  }

  return (
    <main className="not-found-page">
      <section className="not-found-content">
        <h1>This page isn’t available right now.</h1>
        <p>Check back soon, or return home to continue exploring SSAN.</p>
        <Link to="/" className="button button-gold">
          Back to Home
        </Link>
      </section>
    </main>
  )
}

export default PageGate
