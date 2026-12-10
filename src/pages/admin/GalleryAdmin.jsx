import { useEffect, useState } from 'react'

import { getAllGalleryPhotos, thumbnailProps } from '../../lib/gallery'
import './GalleryAdmin.css'

// The gallery mirrors a Google Drive folder (scripts/sync-drive-photos.mjs,
// run hourly by GitHub Actions). Anything changed here would be undone by
// the next sync, so this page only shows the current state.
const DRIVE_FOLDER_URL =
    'https://drive.google.com/drive/folders/1xhO_J_BjJDsDyFcEgSAf1oxaPHj3CR3R'
const SYNC_RUNS_URL =
    'https://github.com/suchnoorahuja-afk/northeastern-sikh-student-association/actions/workflows/sync-drive-photos.yml'

// The homepage cover rotates through the first photos (HERO_PHOTO_COUNT in Home.jsx).
const HOMEPAGE_PHOTO_COUNT = 6

function GalleryAdmin() {
    const [photos, setPhotos] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        getAllGalleryPhotos()
            .then(setPhotos)
            .catch((loadError) => {
                console.error(loadError)
                setError('Could not load gallery photos.')
            })
            .finally(() => setLoading(false))
    }, [])

    return (
        <section className="admin-section">
            <p className="gallery-admin-intro">
                Photos come from the{' '}
                <a href={DRIVE_FOLDER_URL} target="_blank" rel="noreferrer">
                    SSAN Website Photos folder
                </a>{' '}
                in Google Drive. Add or delete a photo there and the website
                follows within the hour, newest first. A file&rsquo;s Drive
                description becomes its caption.
            </p>

            <p className="gallery-admin-intro gallery-admin-small">
                Need it sooner? Open the{' '}
                <a href={SYNC_RUNS_URL} target="_blank" rel="noreferrer">
                    photo sync on GitHub
                </a>{' '}
                and choose Run workflow.
            </p>

            {error && <p className="admin-error-message">{error}</p>}

            <div className="admin-current-card">
                <h2>
                    On the website now
                    {photos.length > 0 && (
                        <span className="admin-count"> {photos.length}</span>
                    )}
                </h2>

                {loading && (
                    <p className="admin-card-description">Loading…</p>
                )}

                {!loading && !error && photos.length === 0 && (
                    <p className="admin-card-description">
                        No photos yet. Add some to the Drive folder.
                    </p>
                )}

                {!loading && photos.length > 0 && (
                    <ol className="gallery-admin-grid">
                        {photos.map((photo, index) => (
                            <li className="gallery-admin-item" key={photo.id}>
                                <img
                                    {...thumbnailProps(photo)}
                                    alt={
                                        photo.alt_text ||
                                        photo.caption ||
                                        'Gallery photo'
                                    }
                                    loading="lazy"
                                />

                                {(index < HOMEPAGE_PHOTO_COUNT || photo.caption) && (
                                    <p>
                                        {index < HOMEPAGE_PHOTO_COUNT && (
                                            <span className="gallery-admin-tag">
                                                Homepage
                                            </span>
                                        )}
                                        {photo.caption}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </section>
    )
}

export default GalleryAdmin
