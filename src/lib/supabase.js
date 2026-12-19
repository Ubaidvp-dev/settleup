import { createClient } from '@supabase/supabase-js'

let client = null
try {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (url && key) {
    client = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  }
} catch {
  // A missing or invalid configuration leaves the local-only app available.
}

export const supabase = client

export function readCachedAuthProfile() {
  try {
    const profile = JSON.parse(localStorage.getItem('settleup-profile-v1'))
    return profile && typeof profile.id === 'string' ? profile : null
  } catch {
    return null
  }
}

export function cacheAuthProfile(user) {
  if (!user || typeof user.id !== 'string') return null
  const profile = { id: user.id, email: typeof user.email === 'string' ? user.email : '' }
  try { localStorage.setItem('settleup-profile-v1', JSON.stringify(profile)) } catch {}
  return profile
}

export function clearCachedAuthProfile() {
  try { localStorage.removeItem('settleup-profile-v1') } catch {}
}
