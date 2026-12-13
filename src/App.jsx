import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  useNavigationType,
} from 'react-router-dom'

import './App.css'
import './editorial.css'

import Home from './pages/Home'
import { Analytics } from '@vercel/analytics/react'

import RouteMetadata from './components/RouteMetadata'
import AnnouncementBar from './components/AnnouncementBar'
import PageGate from './components/PageGate'
import PageLink from './components/PageLink'
import PageVisibilityProvider from './components/PageVisibilityProvider'
import { SITE_PAGES, usePageVisibility } from './lib/sitePages'

const Schedule = lazy(() => import('./pages/Schedule'))
const EventPage = lazy(() => import('./pages/EventPage'))
const Gurdwaras = lazy(() => import('./pages/Gurdwaras'))
const EBoard = lazy(() => import('./pages/EBoard'))
const Gazette = lazy(() => import('./pages/Gazette'))
const MemberArchive = lazy(() => import('./pages/MemberArchive'))
const Gallery = lazy(() => import('./pages/Gallery'))
const Applications = lazy(() => import('./pages/Applications'))
const About = lazy(() => import('./pages/About'))
const Admin = lazy(() => import('./pages/Admin'))
const NotFound = lazy(() => import('./pages/NotFound'))

// Opening a page by a link starts at its top; Back and Forward keep the
// browser's own position, and #section links scroll to their section.
function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType !== 'POP' && !hash) window.scrollTo(0, 0)
  }, [pathname, hash, navigationType])

  return null
}

function SiteLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { isVisible } = usePageVisibility()
  const menuPages = SITE_PAGES.filter((page) => isVisible(page.slug))
  const menuButtonRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [menuOpen])

  function navLinkClass({ isActive }) {
    return isActive ? 'nav-link active' : 'nav-link'
  }

  return (
    <>
      <RouteMetadata />
      <ScrollToTop />

      <AnnouncementBar />

      <header className="site-header">
        <nav className="navbar">
          <Link
            to="/"
            className="nav-logo"
            aria-label="SSAN Home"
            onClick={() => setMenuOpen(false)}
          >
            <img
              src="/ssan-logo-192.png"
              alt="Sikh Student Association at Northeastern"
            />
            <span className="nav-wordmark" aria-hidden="true">
              <strong>Sikh Student Association</strong>
              <small>at Northeastern</small>
            </span>
          </Link>

          <button
            type="button"
            ref={menuButtonRef}
            className="nav-menu-button"
            aria-label={
              menuOpen
                ? 'Close navigation menu'
                : 'Open navigation menu'
            }
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() =>
              setMenuOpen((current) => !current)
            }
          >
            <span></span>
            <span></span>
            <span></span>
          </button>

          <div
            id="primary-navigation"
            className={
              menuOpen
                ? 'nav-links nav-links-open'
                : 'nav-links'
            }
          >
            <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>Home</NavLink>
            {menuPages.map((page) => (
              <NavLink key={page.slug} to={page.path} className={navLinkClass} onClick={() => setMenuOpen(false)}>
                {page.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <Suspense
        fallback={(
          <main className="route-loading" role="status">
            <span className="route-loading-mark" />
            <p>Loading...</p>
          </main>
        )}
      >
        <Routes>
        <Route path="/" element={<Home />} />

        <Route
          path="/schedule"
          element={<PageGate page="schedule"><Schedule /></PageGate>}
        />

        <Route
          path="/events/:slug"
          element={<PageGate page="schedule"><EventPage /></PageGate>}
        />

        <Route path="/gurdwaras" element={<PageGate page="gurdwaras"><Gurdwaras /></PageGate>} />

        <Route
          path="/eboard"
          element={<PageGate page="eboard"><EBoard /></PageGate>}
        />

        <Route
          path="/gazette"
          element={<PageGate page="gazette"><Gazette /></PageGate>}
        />

        <Route
          path="/archive"
          element={<PageGate page="archive"><MemberArchive /></PageGate>}
        />

        <Route
          path="/gallery"
          element={<PageGate page="gallery"><Gallery /></PageGate>}
        />

        <Route
          path="/applications"
          element={<PageGate page="applications"><Applications /></PageGate>}
        />

        <Route
          path="/about"
          element={<PageGate page="about"><About /></PageGate>}
        />

        <Route
          path="/admin"
          element={<Admin />}
        />

        <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <img
              src="/ssan-logo-192.png"
              alt="SSAN crest"
            />

            <div>
              <h2>
                Sikh Student Association at Northeastern
              </h2>

              <p className="footer-motto" lang="pa">ਸਿੱਖੀ · ਸੇਵਾ · ਸੰਗਤ</p>
              <p>Sikhi · Seva · Sangat</p>
            </div>
          </div>

          <div className="footer-column">
            <h3>Explore</h3>

            {menuPages
              .filter((page) => page.slug !== 'applications')
              .map((page) => (
                <Link key={page.slug} to={page.path}>
                  {page.label}
                </Link>
              ))}
          </div>

          <div className="footer-column">
            <h3>Get Involved</h3>

            <PageLink page="applications" to="/applications">
              Applications & Sign-Ups
            </PageLink>

            <a
              href="https://www.instagram.com/ssanboston/"
              target="_blank"
              rel="noreferrer"
            >
              Instagram
            </a>

            <Link
              to="/admin"
              className="footer-admin-link"
            >
              Admin Access
            </Link>
          </div>
        </div>

        <div className="footer-bottom">
          <p>
            Sikh Student Association at Northeastern ·
            Boston, Massachusetts
          </p>

          <p>
            This student organization website is not an
            official Northeastern University website.
          </p>
        </div>
      </footer>
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <PageVisibilityProvider>
        <SiteLayout />
      </PageVisibilityProvider>
      {/* Visitor counts: Vercel dashboard -> Analytics. No cookies. */}
      <Analytics />
    </BrowserRouter>
  )
}

export default App
