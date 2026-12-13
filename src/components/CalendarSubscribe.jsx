import { useState } from 'react'

import { calendarSubscribeUrls } from '../lib/calendarFiles'

// Subscribe once and every SSAN event appears in your own calendar.
function CalendarSubscribe() {
  const urls = calendarSubscribeUrls()
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(urls.https)
      setCopied(true)
      setTimeout(() => setCopied(false), 4000)
    } catch {
      window.prompt('Copy this calendar address:', urls.https)
    }
  }

  return (
    <aside className="cal-subscribe" aria-labelledby="cal-subscribe-title">
      <div>
        <h2 id="cal-subscribe-title">Get every event in your calendar</h2>
        <p>
          Subscribe once and new SSAN events appear in your own calendar
          automatically, with changes kept up to date.
        </p>
      </div>

      <div className="cal-subscribe-buttons">
        <a className="ed-button" href={urls.google} target="_blank" rel="noreferrer">
          Google Calendar
        </a>
        <a className="ed-button ed-button-quiet" href={urls.webcal}>
          Apple / Outlook
        </a>
        <button type="button" className="ed-button ed-button-quiet" onClick={copy}>
          {copied ? 'Address copied' : 'Copy address'}
        </button>
      </div>
    </aside>
  )
}

export default CalendarSubscribe
