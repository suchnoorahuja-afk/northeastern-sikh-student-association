import { useCallback, useEffect, useMemo, useState } from 'react'

import { supabase } from '../lib/supabase'
import { getHiddenPages, PageVisibilityContext } from '../lib/sitePages'

// Remembers the last list so hidden pages don't flash into the menu while
// the current one loads.
const CACHE_KEY = 'ssan-hidden-pages'

function cachedHidden() {
  try {
    return new Set(JSON.parse(localStorage.getItem(CACHE_KEY)) || [])
  } catch {
    return new Set()
  }
}

function logLoadError(error) {
  // Without the settings table every page stays visible.
  console.error('Could not load page visibility:', error)
}

function PageVisibilityProvider({ children }) {
  const [hidden, setHidden] = useState(cachedHidden)
  const [canPreview, setCanPreview] = useState(false)

  const applyHidden = useCallback((slugs) => {
    setHidden(new Set(slugs))
    localStorage.setItem(CACHE_KEY, JSON.stringify(slugs))
  }, [])

  const refresh = useCallback(
    () => getHiddenPages().then(applyHidden).catch(logLoadError),
    [applyHidden]
  )

  useEffect(() => {
    getHiddenPages().then(applyHidden).catch(logLoadError)

    // Signed-in board members can still open hidden pages to prepare them.
    supabase.auth.getSession().then(({ data }) => setCanPreview(Boolean(data.session)))
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => setCanPreview(Boolean(session))
    )
    return () => subscription.unsubscribe()
  }, [applyHidden])

  const value = useMemo(() => ({
    hidden,
    canPreview,
    isVisible: (slug) => !hidden.has(slug),
    refresh,
  }), [hidden, canPreview, refresh])

  return (
    <PageVisibilityContext.Provider value={value}>
      {children}
    </PageVisibilityContext.Provider>
  )
}

export default PageVisibilityProvider
