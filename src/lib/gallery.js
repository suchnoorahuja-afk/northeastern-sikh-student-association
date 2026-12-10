import { supabase } from './supabase'

// Public pages show approved photos only. Database policies enforce this
// for visitors; the filter also keeps signed-in admins from seeing photos
// that are still waiting for approval on the public pages.

export async function getGalleryPhotos() {
    const { data, error } = await supabase
        .from('gallery_photos')
        .select('*')
        .eq('is_published', true)
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })

    if (error) {
        throw error
    }

    return data || []
}

// Admin only: approved photos plus those waiting for approval.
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
