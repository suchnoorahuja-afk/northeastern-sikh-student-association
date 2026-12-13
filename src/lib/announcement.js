import { supabase } from './supabase'

// The site-wide banner (Admin -> Announcement). One row, id = 1, created by
// docs/UPDATE-2026-12.sql.
export const ANNOUNCEMENT_MAX_LENGTH = 240
export const ANNOUNCEMENT_CHANGED = 'ssan-announcement-changed'

export async function getAnnouncement() {
  const { data, error } = await supabase
    .from('site_announcement')
    .select('message, link, is_active, updated_at')
    .eq('id', 1)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function saveAnnouncement({ message, link, isActive }) {
  const { data, error } = await supabase
    .from('site_announcement')
    .update({
      message,
      link: link || null,
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)
    .select('message, link, is_active, updated_at')

  if (error) throw error
  if (!data?.length) {
    throw new Error(
      'The change was not saved. Check that docs/UPDATE-2026-12.sql has been run and that your account is in admin_users.'
    )
  }

  // Tell the banner on this page to update straight away.
  window.dispatchEvent(new CustomEvent(ANNOUNCEMENT_CHANGED, { detail: data[0] }))
  return data[0]
}
