import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { googleSignInEnabled, projectRef, supabase } from '../lib/supabase'
import { subscribeSync, syncNow, type SyncState } from '../lib/sync'

interface AuthApi {
  /** Whether this build has Supabase settings at all. */
  cloud: boolean
  /** undefined while the saved session loads. */
  session: Session | null | undefined
  sync: SyncState
  /** A sign-in problem to show the user (for example Google not switched on). */
  error: string | null
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  clearError: () => void
}

const Ctx = createContext<AuthApi | null>(null)

/** Error Supabase put in the URL when an OAuth sign-in fails, read once on startup. */
function errorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search)
  const message = params.get('error_description') ?? params.get('error')
  if (message) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.hash)
  return message
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [sync, setSync] = useState<SyncState>({ status: 'local' })
  const [error, setError] = useState<string | null>(errorFromUrl)

  useEffect(() => subscribeSync(setSync), [])

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      // Supabase asks that the callback not call back into the client synchronously.
      if (s && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) setTimeout(() => void syncNow(), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return
    setError(null)
    // Only stop when Supabase says Google is off. If the check couldn't run, try anyway: Supabase reports real problems.
    if ((await googleSignInEnabled()) === false) {
      setError(
        `Google sign-in isn’t switched on yet in the Supabase project ${projectRef}. Turn on the Google provider there (Authentication → Sign In / Providers).`,
      )
      return
    }
    const { error: e } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${window.location.pathname}` },
    })
    if (e) setError(e.message)
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await syncNow().catch(() => {}) // upload anything pending first
    await supabase.auth.signOut()
  }, [])

  const api = useMemo(
    () => ({
      cloud: !!supabase,
      session,
      sync,
      error,
      signInWithGoogle,
      signOut,
      clearError: () => setError(null),
    }),
    [session, sync, error, signInWithGoogle, signOut],
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth(): AuthApi {
  const api = useContext(Ctx)
  if (!api) throw new Error('useAuth must be used inside AuthProvider')
  return api
}
