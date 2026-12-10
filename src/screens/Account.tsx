import { useState } from 'react'
import { GoogleButton } from '../components/GoogleButton'
import { useAuth } from '../hooks/useAuth'
import { useNow } from '../hooks/useData'
import { syncNow } from '../lib/sync'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import { PushSettings } from '../components/PushSettings'

function ago(ms: number): string {
  const s = Math.round(ms / 1000)
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  return `${Math.round(m / 60)} h ago`
}

export function Account() {
  const { cloud, session, sync, error, signOut, clearError } = useAuth()
  const now = useNow(15_000)
  const [theme, setThemeState] = useState<Theme>(getTheme)
  const meta = session?.user.user_metadata as { avatar_url?: string; full_name?: string; name?: string } | undefined

  const syncText = {
    local: 'This build has no cloud settings, so everything stays on this phone.',
    'signed-out': 'Signed out. Workouts are saved on this phone only.',
    syncing: 'Syncing…',
    synced: sync.lastSynced ? `Backed up ${ago(now - sync.lastSynced)}.` : 'Backed up.',
    offline: 'Offline. Changes will upload when you’re back online.',
    error: `Sync problem: ${sync.error ?? 'unknown error'}. It will retry.`,
  }[sync.status]

  return (
    <div className="screen-pad account">
      <div className="screen-glow" style={{ ['--glow' as string]: '#2a4a6a' }} />
      <h1 className="screen-title">Account</h1>

      {session ? (
        <section className="profile">
          {meta?.avatar_url ? (
            <img className="profile-photo" src={meta.avatar_url} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="profile-photo initial">{(meta?.full_name ?? session.user.email ?? '?').slice(0, 1).toUpperCase()}</span>
          )}
          <div>
            <p className="profile-name">{meta?.full_name ?? meta?.name ?? 'Signed in'}</p>
            <p className="profile-email">{session.user.email}</p>
          </div>
        </section>
      ) : (
        cloud && (
          <section className="panel signin-panel">
            <h2>Back up and sync</h2>
            <p>
              Sign in to keep your workouts, weigh-ins and exercises safe in your account, use them on another phone, and get
              weekly coach reviews.
            </p>
            <GoogleButton />
          </section>
        )
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}{' '}
          <button type="button" className="text-btn" onClick={clearError}>
            Dismiss
          </button>
        </p>
      )}

      <section className="panel list-panel">
        <div className="row">
          <span className={`sync-dot ${sync.status}`} aria-hidden="true" />
          <p className="row-text">{syncText}</p>
          {session && (
            <button type="button" className="text-btn" onClick={() => void syncNow()} disabled={sync.status === 'syncing'}>
              Sync now
            </button>
          )}
        </div>
        <div className="row">
          <p className="row-text">Theme</p>
          <div className="pills" role="group" aria-label="Theme">
            {(['dark', 'light'] as Theme[]).map((t) => (
              <button
                key={t}
                type="button"
                className="pill"
                aria-pressed={theme === t}
                onClick={() => {
                  setTheme(t)
                  setThemeState(t)
                }}
              >
                {t === 'dark' ? 'Dark' : 'Light'}
              </button>
            ))}
          </div>
        </div>
      </section>

      <PushSettings />

      {session && (
        <button type="button" className="secondary-btn block" onClick={() => void signOut()}>
          Sign out
        </button>
      )}
      <p className="footnote">
        Logging always works offline: the phone keeps its own copy and syncs in the background. Voice input uses your
        browser’s speech recognition; phrases it can’t read are sent to the AI coach when you’re signed in.
      </p>
    </div>
  )
}
