import { Link } from 'react-router'
import { useAuth } from '../hooks/useAuth'

/** Avatar in the top bar: your Google photo or initial, or a sign-in prompt. */
export function AccountButton() {
  const { session, cloud, sync } = useAuth()
  if (!cloud) return null
  const meta = session?.user.user_metadata as { avatar_url?: string; full_name?: string; name?: string } | undefined
  const name = meta?.full_name ?? meta?.name ?? session?.user.email ?? ''
  return (
    <Link to="/account" className={`avatar-btn sync-${sync.status}`} aria-label={session ? `Account: ${name}` : 'Sign in'}>
      {session && meta?.avatar_url ? (
        <img src={meta.avatar_url} alt="" referrerPolicy="no-referrer" />
      ) : session ? (
        <span className="avatar-initial">{name.slice(0, 1).toUpperCase()}</span>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </svg>
      )}
    </Link>
  )
}
