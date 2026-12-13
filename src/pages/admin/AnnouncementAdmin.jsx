import { useEffect, useState } from 'react'

import {
    ANNOUNCEMENT_MAX_LENGTH,
    getAnnouncement,
    saveAnnouncement,
} from '../../lib/announcement'
import { normalizeExternalUrl } from '../../lib/externalUrls'

// The thin banner across the top of every page.
function AnnouncementAdmin({ onContentChange }) {
    const [message, setMessage] = useState('')
    const [link, setLink] = useState('')
    const [isActive, setIsActive] = useState(false)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [status, setStatus] = useState('')
    const [error, setError] = useState('')

    useEffect(() => {
        getAnnouncement()
            .then((data) => {
                if (!data) {
                    setError('The announcement table is missing. Run docs/UPDATE-2026-12.sql in Supabase.')
                    return
                }
                setMessage(data.message || '')
                setLink(data.link || '')
                setIsActive(data.is_active)
            })
            .catch((loadError) => {
                console.error(loadError)
                setError('Could not load the announcement. Has docs/UPDATE-2026-12.sql been run in Supabase?')
            })
            .finally(() => setLoading(false))
    }, [])

    async function save(nextActive) {
        setStatus('')
        setError('')

        const text = message.trim()
        if (nextActive && !text) {
            setError('Write a message before turning the banner on.')
            return
        }

        let cleanLink
        try {
            cleanLink = link.trim() ? normalizeExternalUrl(link) : ''
        } catch (linkError) {
            setError(linkError.message)
            return
        }
        if (cleanLink && !cleanLink.startsWith('https://')) {
            setError('Links must start with https://')
            return
        }

        setSaving(true)
        try {
            const saved = await saveAnnouncement({
                message: text,
                link: cleanLink,
                isActive: nextActive,
            })
            setMessage(saved.message)
            setLink(saved.link || '')
            setIsActive(saved.is_active)
            setStatus(saved.is_active ? 'Saved. The banner is showing on the website.' : 'Saved. The banner is off.')
            onContentChange?.()
        } catch (saveError) {
            console.error(saveError)
            setError(saveError.message || 'Could not save the announcement.')
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <section className="admin-section">
                <p>Loading…</p>
            </section>
        )
    }

    return (
        <section className="admin-section">
            <p className="admin-intro">
                A short message in a strip across the top of every page, for
                news that should not be missed: a room change, a Gurpurab
                program this week, applications closing. Visitors can close it;
                a new message shows again.
            </p>

            <p className="admin-intro admin-intro-small">
                Currently: <strong>{isActive ? 'showing' : 'off'}</strong>.
            </p>

            <form
                className="admin-form admin-announcement-form"
                onSubmit={(event) => {
                    event.preventDefault()
                    save(isActive)
                }}
            >
                <label>
                    Message
                    <textarea
                        value={message}
                        maxLength={ANNOUNCEMENT_MAX_LENGTH}
                        rows={3}
                        onChange={(event) => setMessage(event.target.value)}
                        placeholder="Gurpurab kirtan this Friday, 7 PM, Curry Student Center Ballroom. Langar after."
                    />
                    <span className="admin-field-hint">
                        {message.length} / {ANNOUNCEMENT_MAX_LENGTH} characters
                    </span>
                </label>

                <label>
                    Link (optional)
                    <input
                        type="url"
                        value={link}
                        onChange={(event) => setLink(event.target.value)}
                        placeholder="https://"
                    />
                    <span className="admin-field-hint">
                        Shown as &ldquo;Details&rdquo; after the message.
                    </span>
                </label>

                {message.trim() && (
                    <div className="admin-announcement-preview">
                        <p className="admin-field-hint">Preview</p>
                        <div className="announcement-bar" aria-hidden="true">
                            <p>
                                {message.trim()}
                                {link.trim() && <> <span className="announcement-bar-link">Details</span></>}
                            </p>
                        </div>
                    </div>
                )}

                {error && <p className="admin-error-message" role="alert">{error}</p>}
                {status && <p className="admin-message" role="status">{status}</p>}

                <div className="admin-announcement-buttons">
                    {isActive ? (
                        <>
                            <button type="submit" className="button button-blue" disabled={saving}>
                                Save changes
                            </button>
                            <button type="button" className="admin-secondary-button" disabled={saving} onClick={() => save(false)}>
                                Turn banner off
                            </button>
                        </>
                    ) : (
                        <>
                            <button type="button" className="button button-blue" disabled={saving} onClick={() => save(true)}>
                                Show on website
                            </button>
                            <button type="submit" className="admin-secondary-button" disabled={saving}>
                                Save without showing
                            </button>
                        </>
                    )}
                </div>
            </form>
        </section>
    )
}

export default AnnouncementAdmin
