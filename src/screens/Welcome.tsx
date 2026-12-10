import { GoogleButton } from '../components/GoogleButton'
import { useAuth } from '../hooks/useAuth'

/** First launch: sign in to back up and sync, or keep everything on this phone. */
export function Welcome({ onSkip }: { onSkip: () => void }) {
  const { error, clearError } = useAuth()
  return (
    <div className="welcome">
      <div className="welcome-art" aria-hidden="true">
        <svg viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="92" />
          <circle cx="100" cy="100" r="62" />
          <circle cx="100" cy="100" r="16" />
        </svg>
      </div>
      <h1 className="welcome-title">Gym Log</h1>
      <p className="welcome-sub">Log a set in one tap. See which muscles you’re missing. Hear what to do next week.</p>
      {error && (
        <p className="form-error" role="alert">
          {error}{' '}
          <button type="button" className="text-btn" onClick={clearError}>
            Dismiss
          </button>
        </p>
      )}
      <div className="welcome-actions">
        <GoogleButton />
        <button type="button" className="text-btn" onClick={onSkip}>
          Use without an account
        </button>
      </div>
      <p className="welcome-note">Without an account, everything stays on this phone. You can sign in later from Account.</p>
    </div>
  )
}
