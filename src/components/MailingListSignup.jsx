import { useId, useState } from 'react'

import {
  isValidEmail,
  joinMailingList,
  MAILING_LIST_FORM_URL,
} from '../lib/mailingList'

// The mailing list sign-up (Get Involved page and homepage). Answers go to
// the SSAN Mailing List Google Form (src/lib/mailingList.js).
function MailingListSignup({ id, headingLevel = 'h2', compact = false }) {
  const Heading = headingLevel
  const fieldId = useId()
  const [fields, setFields] = useState({ firstName: '', lastName: '', email: '', website: '' })
  const [status, setStatus] = useState('idle') // idle | sending | done | error
  const [problem, setProblem] = useState('')
  const [signedUpAs, setSignedUpAs] = useState('')

  function update(event) {
    setFields((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setProblem('')

    if (!fields.firstName.trim() || !fields.lastName.trim()) {
      setProblem('Please enter your first and last name.')
      return
    }
    if (!isValidEmail(fields.email)) {
      setProblem('Please enter a valid email address.')
      return
    }

    setStatus('sending')
    try {
      // "website" is a hidden field people never see; bots fill it in.
      if (!fields.website) await joinMailingList(fields)
      setSignedUpAs(fields.firstName.trim())
      setStatus('done')
    } catch (error) {
      console.error('Mailing list sign-up failed:', error)
      setStatus('error')
    }
  }

  const headingId = `${fieldId}-heading`

  return (
    <section
      id={id}
      className={compact ? 'ml-signup ml-signup-compact' : 'ml-signup'}
      aria-labelledby={headingId}
    >
      <div className="ml-signup-copy">
        <Heading id={headingId}>Join the mailing list</Heading>
        <p>
          SSAN announcements, upcoming events and opportunities, sent to
          your inbox. No spam.
        </p>
      </div>

      {status === 'done' ? (
        <div className="ml-signup-done" role="status">
          <p className="ml-signup-done-title">
            You&rsquo;re on the list{signedUpAs ? `, ${signedUpAs}` : ''}!
          </p>
          <p>Look out for emails from the Sikh Student Association.</p>
        </div>
      ) : (
        <form className="ml-signup-form" onSubmit={submit} noValidate>
          <div className="ml-signup-fields">
            <label>
              <span>First name</span>
              <input
                name="firstName"
                autoComplete="given-name"
                value={fields.firstName}
                onChange={update}
                required
              />
            </label>
            <label>
              <span>Last name</span>
              <input
                name="lastName"
                autoComplete="family-name"
                value={fields.lastName}
                onChange={update}
                required
              />
            </label>
            <label className="ml-signup-email">
              <span>Email</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                value={fields.email}
                onChange={update}
                required
              />
            </label>
            <label className="ml-signup-trap" aria-hidden="true">
              Website
              <input
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={fields.website}
                onChange={update}
              />
            </label>
          </div>

          <button type="submit" className="ed-button" disabled={status === 'sending'}>
            {status === 'sending' ? 'Signing up…' : 'Sign up'}
          </button>

          {problem && <p className="ml-signup-problem" role="alert">{problem}</p>}

          {status === 'error' && (
            <p className="ml-signup-problem" role="alert">
              That didn&rsquo;t go through. Check your connection and try
              again, or{' '}
              <a href={MAILING_LIST_FORM_URL} target="_blank" rel="noreferrer">
                sign up on the Google Form
              </a>
              .
            </p>
          )}

          <p className="ml-signup-note">
            Your details are only used for SSAN emails. To stop receiving
            them, reply &ldquo;unsubscribe&rdquo; to any email.
          </p>
        </form>
      )}
    </section>
  )
}

export default MailingListSignup
