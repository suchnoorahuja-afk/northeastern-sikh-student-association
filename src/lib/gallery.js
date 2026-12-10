import { supabase } from './supabase'

// Grid tiles load the 800px copy the Drive sync stores beside each photo
// (scripts/sync-drive-photos.mjs, THUMB_DIR). If it is missing, for example
// before the sync has made one, the tile falls back to the full photo.
const DRIVE_PHOTO_PATH = /^drive\/([^/]+)\.jpg$/

export function thumbnailProps(photo) {
    const match = DRIVE_PHOTO_PATH.exec(photo.image_path || '')
    if (!match || !photo.image_url?.endsWith(`/${photo.image_path}`)) {
        return { src: photo.image_url }
    }

    return {
        src: photo.image_url.replace(/\/drive\/[^/]+\.jpg$/, `/drive/thumbs/${match[1]}.jpg`),
        onError: (event) => {
            if (event.currentTarget.src !== photo.image_url) {
                event.currentTarget.src = photo.image_url
            }
        },
    }
}

// Admin only: every row, published or not. Public pages filter on
// is_published (and database policies enforce it for visitors).
export async function getAllGalleryPhotos() {
    const { data, error } = await supabase
        .from('gallery_photos')
        .select('*')
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })

    if (error) {
        throw error
    }

    return data || []
}

export async function getGalleryPhotoPage(offset = 0, limit = 24) {
    const { data, error } = await supabase
        .from('gallery_photos')
        .select('*')
        .eq('is_published', true)
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + limit)

    if (error) {
        throw error
    }

    const rows = data || []

    return {
        photos: rows.slice(0, limit),
        hasMore: rows.length > limit,
    }
}
