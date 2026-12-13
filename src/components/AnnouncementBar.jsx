import { useEffect, useState } from 'react'

import { ANNOUNCEMENT_CHANGED, getAnnouncement } from '../lib/announcement'
import { safeExternalUrl } from '../lib/externalUrls'

// The last banner shown, so it does not pop in after every page load, and
// which one a visitor closed (a new announcement shows again).
const CACHE_KEY = 'ssan-announcement'
const DISMISSED_KEY = 'ssan-announcement-dismissed'

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY))
  } catch {
    return null
  }
}

function AnnouncementBar() {
  const [announcement, setAnnouncement] = useState(readCache)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED_KEY))

  useEffect(() => {
    function show(data) {
      setAnnouncement(data)
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(data))
      } catch {
        // Private browsing can refuse storage; the banner still shows.
      }
    }

    getAnnouncement()
      .then(show)
      .catch((error) => console.error('Could not load the announcement:', error))

    const onChange = (event) => show(event.detail)
    window.addEventListener(ANNOUNCEMENT_CHANGED, onChange)
    return () => window.removeEventListener(ANNOUNCEMENT_CHANGED, onChange)
  }, [])

  const message = announcement?.message?.trim()
  if (!announcement?.is_active || !message) return null

  const version = announcement.updated_at || message
  if (dismissed === version) return null

  const link = safeExternalUrl(announcement.link)

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, version)
    setDismissed(version)
  }

  return (
    <div className="announcement-bar" role="region" aria-label="Announcement">
      <p>
        {message}
        {link && (
          <>
            {' '}
            <a href={link} target="_blank" rel="noreferrer">
              Details
            </a>
          </>
        )}
      </p>
      <button type="button" onClick={dismiss} aria-label="Close announcement">
        <span aria-hidden="true">×</span>
      </button>
    </div>
  )
}

export default AnnouncementBar
