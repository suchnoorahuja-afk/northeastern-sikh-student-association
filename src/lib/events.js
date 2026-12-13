import { supabase } from './supabase'

// upcomingOnly: events from today on (local date); limit: at most this many.
export async function getEvents({ upcomingOnly = false, limit } = {}) {
  let query = supabase
    .from('events')
    .select('*')
    .order('event_date', { ascending: true })

  if (upcomingOnly) {
    const today = new Date()
    const month = String(today.getMonth() + 1).padStart(2, '0')
    const day = String(today.getDate()).padStart(2, '0')
    query = query.gte('event_date', `${today.getFullYear()}-${month}-${day}`)
  }

  if (limit) {
    query = query.limit(limit)
  }

  const { data, error } = await query

  if (error) {
    throw error
  }

  return data || []
}

export function formatEventDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`)

  return {
    month: date
      .toLocaleString('en-US', { month: 'short' })
      .toUpperCase(),

    day: String(date.getDate()).padStart(2, '0'),
  }
}

export function isCurrentOrUpcomingEvent(dateString) {
  if (!dateString) return false

  const [year, month, day] = dateString
    .split('-')
    .map(Number)

  if (!year || !month || !day) return false

  const eventDate = new Date(year, month - 1, day)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return eventDate >= today
}

export async function getEvent(id) {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    throw error
  }

  return data
}
