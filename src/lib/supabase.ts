import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** Null when the app is built without Supabase settings: it then works on this device only. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          // PKCE returns ?code= in the query string, which the hash router leaves alone.
          flowType: 'pkce',
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null

/** The project's ID, e.g. "abcd1234" from https://abcd1234.supabase.co. Shown in setup errors. */
export const projectRef = url ? new URL(url).hostname.split('.')[0] : undefined

/** Whether Google sign-in is switched on for this Supabase project; null when the check itself failed. */
export async function googleSignInEnabled(): Promise<boolean | null> {
  if (!url || !key) return false
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    if (!res.ok) return null
    const settings = (await res.json()) as { external?: Record<string, boolean> }
    return !!settings.external?.google
  } catch {
    return null
  }
}
