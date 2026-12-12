import { createContext, useContext } from 'react'

import { supabase } from './supabase'

// Pages an admin can hide from the public (Admin -> Pages). Home and Admin
// are always available. Order matches the site menu.
export const SITE_PAGES = [
  { slug: 'schedule', path: '/schedule', label: 'Schedule' },
  { slug: 'eboard', path: '/eboard', label: 'E-Board' },
  { slug: 'gazette', path: '/gazette', label: 'Sikh Gazette' },
  { slug: 'gallery', path: '/gallery', label: 'Photo Gallery' },
  { slug: 'gurdwaras', path: '/gurdwaras', label: 'Gurdwaras' },
  { slug: 'archive', path: '/archive', label: 'Member Archive' },
  { slug: 'applications', path: '/applications', label: 'Get Involved' },
  { slug: 'about', path: '/about', label: 'About' },
]

export async function getHiddenPages() {
  const { data, error } = await supabase
    .from('site_pages')
    .select('slug')
    .eq('hidden', true)

  if (error) throw error
  return data.map((row) => row.slug)
}

export async function setPageHidden(slug, hidden) {
  const { data, error } = await supabase
    .from('site_pages')
    .update({ hidden, updated_at: new Date().toISOString() })
    .eq('slug', slug)
    .select('slug, hidden')

  if (error) throw error
  if (!data?.length) {
    throw new Error(
      'The change was not saved. Check that docs/PAGE-VISIBILITY.sql has been run and that your account is in admin_users.'
    )
  }
  return data[0].hidden
}

// Filled by PageVisibilityProvider (src/components/PageVisibilityProvider.jsx).
export const PageVisibilityContext = createContext({
  hidden: new Set(),
  canPreview: false,
  isVisible: () => true,
  refresh: async () => {},
})

export function usePageVisibility() {
  return useContext(PageVisibilityContext)
}

export function usePageVisible(slug) {
  return useContext(PageVisibilityContext).isVisible(slug)
}
