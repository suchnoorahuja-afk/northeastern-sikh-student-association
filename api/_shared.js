// Helpers for the Vercel functions in this folder (files starting with "_"
// are not functions themselves). They read public data with the same
// publishable key the website uses, so database policies still apply.

const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''

export function hasSupabase() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY)
}

export async function selectRows(table, query) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  })
  if (!response.ok) {
    throw new Error(`${table}: ${response.status} ${await response.text()}`)
  }
  return response.json()
}

// True when an admin has hidden the page (Admin -> Pages). A missing table
// or a failed request counts as visible, like on the website.
export async function isPageHidden(slug) {
  try {
    const rows = await selectRows('site_pages', `select=hidden&slug=eq.${encodeURIComponent(slug)}`)
    return rows[0]?.hidden === true
  } catch {
    return false
  }
}
