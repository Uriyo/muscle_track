import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { setMyProfile } from '../hooks/useFeed'
import { feedMessage, handleTaken, saveProfile, type Profile } from '../lib/feed'
import { HANDLE_RE, suggestHandle } from '../lib/postStats'
import { Avatar } from './Avatar'

/** Your feed profile: name, handle, a short bio, and whether to show your Google photo. */
export function ProfileForm({ initial, submitLabel, onSaved }: { initial: Profile | null; submitLabel: string; onSaved: (p: Profile) => void }) {
  const { session } = useAuth()
  const meta = (session?.user.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string; picture?: string }
  const googlePhoto = [meta.avatar_url, meta.picture].find((u) => typeof u === 'string' && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(u))
  const userId = session?.user.id ?? ''
  const startName = initial?.display_name ?? (meta.full_name || meta.name || '').slice(0, 40)

  const [name, setName] = useState(startName)
  const [handle, setHandle] = useState(initial?.handle ?? (startName ? suggestHandle(startName) : ''))
  const [bio, setBio] = useState(initial?.bio ?? '')
  const [photo, setPhoto] = useState(!!initial?.avatar_url)
  const [taken, setTaken] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const validHandle = HANDLE_RE.test(handle)
  useEffect(() => {
    if (!validHandle || handle === initial?.handle) return
    let live = true
    const t = window.setTimeout(() => {
      handleTaken(handle)
        .then((x) => live && setTaken(x))
        .catch(() => live && setTaken(null))
    }, 400)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [handle, validHandle, initial?.handle])

  const ok = name.trim().length > 0 && validHandle && taken !== true && !busy
  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      const p = await saveProfile({ handle, display_name: name, bio, avatar_url: photo && googlePhoto ? googlePhoto : null })
      setMyProfile(userId, p)
      onSaved(p)
    } catch (e) {
      setError(feedMessage(e))
      setBusy(false)
    }
  }

  return (
    <form
      className="profile-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) void submit()
      }}
    >
      <div className="profile-form-preview">
        <Avatar person={{ user_id: userId, display_name: name || '?', avatar_url: photo && googlePhoto ? googlePhoto : null }} size={56} />
        <span>
          <span className="post-name">{name.trim() || 'Your name'}</span>
          <span className="post-time">@{handle || 'handle'}</span>
        </span>
      </div>
      <label className="sheet-field">
        <span>Name</span>
        <input className="text-input" value={name} maxLength={40} autoComplete="name" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="sheet-field">
        <span>Handle</span>
        <span className="handle-input">
          <span aria-hidden="true">@</span>
          <input
            className="text-input"
            value={handle}
            maxLength={20}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby="handle-help"
            onChange={(e) => {
              setTaken(null)
              setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
            }}
          />
        </span>
        <span id="handle-help" className={`field-help${(handle && !validHandle) || taken ? ' bad' : ''}`}>
          {handle && !validHandle
            ? '3 to 20 letters, numbers or underscores.'
            : taken
              ? 'That handle is taken. Try another.'
              : 'People can find you by this.'}
        </span>
      </label>
      <label className="sheet-field">
        <span>Bio (optional)</span>
        <textarea className="text-input textarea" value={bio} maxLength={160} rows={2} placeholder="e.g. Training for my first 100 kg bench" onChange={(e) => setBio(e.target.value)} />
      </label>
      {googlePhoto && (
        <label className="check-row">
          <input type="checkbox" checked={photo} onChange={(e) => setPhoto(e.target.checked)} />
          Show my Google profile photo
        </label>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="primary-btn block" disabled={!ok}>
        {busy ? 'Saving…' : submitLabel}
      </button>
    </form>
  )
}
