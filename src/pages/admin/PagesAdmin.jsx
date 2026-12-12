import { useState } from 'react'

import {
    SITE_PAGES,
    setPageHidden,
    usePageVisibility,
} from '../../lib/sitePages'

// Turns public pages on and off. A hidden page leaves the menu, the footer
// and the links on other pages; visitors who open its address get a short
// "not available" notice. Signed-in board members can still open it.
function PagesAdmin() {
    const { isVisible, refresh } = usePageVisibility()
    const [saving, setSaving] = useState('')
    const [error, setError] = useState('')

    async function toggle(page) {
        const hide = isVisible(page.slug)

        setSaving(page.slug)
        setError('')

        try {
            await setPageHidden(page.slug, hide)
            await refresh()
        } catch (saveError) {
            console.error(saveError)
            setError(saveError.message || 'Could not save the change.')
        } finally {
            setSaving('')
        }
    }

    return (
        <section className="admin-section">
            <p className="admin-intro">
                Turn a page off to hide it from the public. It disappears from
                the menu, the footer and links on other pages, and its address
                shows a short &ldquo;not available&rdquo; notice. Nothing on the
                page is deleted, so turning it back on restores it as it was.
            </p>

            <p className="admin-intro admin-intro-small">
                While you are signed in you can still open a hidden page to
                check it, with a banner at the top. Home and this admin page
                are always on.
            </p>

            {error && (
                <p className="admin-error-message" role="alert">
                    {error}
                </p>
            )}

            <ul className="admin-pages-list">
                {SITE_PAGES.map((page) => {
                    const visible = isVisible(page.slug)
                    const labelId = `page-toggle-${page.slug}`

                    return (
                        <li key={page.slug}>
                            <div className="admin-pages-name">
                                <span id={labelId}>{page.label}</span>
                                <a
                                    href={page.path}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    {page.path}
                                </a>
                            </div>

                            <span
                                className={
                                    visible
                                        ? 'admin-pages-state'
                                        : 'admin-pages-state is-hidden'
                                }
                            >
                                {visible ? 'Public' : 'Hidden'}
                            </span>

                            <button
                                type="button"
                                role="switch"
                                aria-checked={visible}
                                aria-labelledby={labelId}
                                className="admin-switch"
                                disabled={saving === page.slug}
                                onClick={() => toggle(page)}
                            >
                                <span aria-hidden="true" />
                            </button>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}

export default PagesAdmin
