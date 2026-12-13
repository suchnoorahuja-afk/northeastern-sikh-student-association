import { useState } from 'react'

import {
  downloadEventFile,
  eventPath,
  googleCalendarUrl,
  SITE_ORIGIN,
} from '../lib/calendarFiles'

// "Add to calendar" and "Share" for one event.
function EventActions({ event }) {
  const [shareNote, setShareNote] = useState('')

  async function share() {
    const url = `${SITE_ORIGIN}${eventPath(event)}`

    if (navigator.share) {
      try {
        await navigator.share({ title: event.title, url })
      } catch {
        // Closing the share sheet is not an error.
      }
      return
    }

    try {
      await navigator.clipboard.writeText(url)
      setShareNote('Link copied')
    } catch {
      setShareNote(url)
    }
    setTimeout(() => setShareNote(''), 4000)
  }

  return (
    <div className="event-actions">
      <a href={googleCalendarUrl(event)} target="_blank" rel="noreferrer">
        Add to Google Calendar
      </a>
      <button type="button" onClick={() => downloadEventFile(event)}>
        Apple / Outlook
      </button>
      <button type="button" onClick={share}>
        Share
      </button>
      {shareNote && (
        <span className="event-actions-note" role="status">
          {shareNote}
        </span>
      )}
    </div>
  )
}

export default EventActions
