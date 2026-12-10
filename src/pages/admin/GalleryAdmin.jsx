import { useEffect, useState } from 'react'

import { getAllGalleryPhotos } from '../../lib/gallery'
import './GalleryAdmin.css'

// The gallery mirrors a Google Drive folder (scripts/sync-drive-photos.mjs,
// run hourly by GitHub Actions). Anything changed here would be undone by
// the next sync, so this page only shows the current state.
const DRIVE_FOLDER_URL =
    'https://drive.google.com/drive/folders/1xhO_J_BjJDsDyFcEgSAf1oxaPHj3CR3R'
const SYNC_RUNS_URL =
    'https://github.com/suchnoorahuja-afk/northeastern-sikh-student-association/actions/workflows/sync-drive-photos.yml'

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
            <div className="admin-section-heading">
                <div>
                    <p className="section-eyebrow">
                        PHOTO GALLERY
                    </p>

                    <h2>Gallery</h2>

                    <p className="admin-card-description">
                        The gallery is managed from Google Drive. It
                        mirrors the <strong>SSAN Website Photos</strong>{' '}
                        folder once an hour, newest photos first.
                    </p>
                </div>
            </div>

            <div className="admin-current-card gallery-drive-notice">
                <h3>How to update the gallery</h3>

                <ul>
                    <li>
                        <strong>Add a photo:</strong> upload it to the
                        Drive folder. It appears on the website within
                        about an hour, at the start of the gallery. The
                        newest photo is also the homepage cover.
                    </li>
                    <li>
                        <strong>Remove a photo:</strong> delete it from
                        the Drive folder. It comes off the website at the
                        next sync.
                    </li>
                    <li>
                        <strong>Caption:</strong> add a description to
                        the file in Drive (right-click → File information
                        → Details).
                    </li>
                    <li>
                        <strong>Publish right away:</strong> open the sync
                        on GitHub and click <em>Run workflow</em>.
                    </li>
                </ul>

                <div className="gallery-admin-actions">
                    <a
                        href={DRIVE_FOLDER_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="button button-blue"
                    >
                        Open the Drive folder
                    </a>

                    <a
                        href={SYNC_RUNS_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="button button-outline"
                    >
                        Sync history on GitHub
                    </a>
                </div>
            </div>

            {error && (
                <p className="admin-error">{error}</p>
            )}

            <div className="admin-current-card">
                <p className="section-eyebrow">
                    CURRENTLY LIVE
                </p>

                <h2>
                    Gallery Photos{photos.length > 0 && ` (${photos.length})`}
                </h2>

                {loading && (
                    <p className="admin-card-description">
                        Loading gallery...
                    </p>
                )}

                {!loading && !error && photos.length === 0 && (
                    <p className="admin-card-description">
                        No photos yet. Add some to the Drive folder.
                    </p>
                )}

                {!loading && photos.length > 0 && (
                    <div className="gallery-admin-grid">
                        {photos.map((photo, index) => (
                            <article
                                className="gallery-admin-item"
                                key={photo.id}
                            >
                                <img
                                    src={photo.image_url}
                                    alt={
                                        photo.alt_text ||
                                        photo.caption ||
                                        'Gallery photo'
                                    }
                                    loading="lazy"
                                />

                                <div className="gallery-admin-item-content">
                                    <p>
                                        {index === 0 && (
                                            <strong>Homepage cover · </strong>
                                        )}
                                        {photo.caption || `Photo ${index + 1}`}
                                    </p>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </section>
    )
}

export default GalleryAdmin
