import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { GoogleButton } from '../components/GoogleButton'
import { NewPhotoPost } from '../components/NewPhotoPost'
import { PostCard } from '../components/PostCard'
import { ProfileForm } from '../components/ProfileForm'
import { FlameIcon } from '../components/Streak'
import { useNow } from '../hooks/useData'
import { setMyProfile, useMyProfile, useMyStreak } from '../hooks/useFeed'
import { useToast } from '../hooks/useToast'
import { feedMessage, loadFeed, PAGE, type FeedPost, type Profile } from '../lib/feed'
import { clearFeedCache, feedCache } from '../lib/feedCache'
import { streakLabel } from '../lib/streak'
import { setShowStreak } from '../lib/streakShare'
import { FactWhileWaitingWithYours } from '../components/Facts'

type Scope = 'following' | 'everyone'

/**
 * Shows the feed's own screens only once you're signed in with a feed profile; otherwise explains what the
 * feed is and gets you there (sign in, then pick a name and handle).
 */
export function FeedGate({ children }: { children: (me: { userId: string; profile: Profile }) => ReactNode }) {
  const me = useMyProfile()
  if (me.status === 'no-cloud') return <p className="empty">The feed needs the online version of the app, with an account.</p>
  if (me.status === 'loading') return <FactWhileWaitingWithYours label="Loading…" labelClassName="feed-loading" />
  if (me.status === 'error')
    return (
      <div className="feed-empty">
        <p>{me.error}</p>
        <button type="button" className="secondary-btn" onClick={me.retry}>
          Try again
        </button>
      </div>
    )
  if (me.status === 'signed-out')
    return (
      <section className="feed-join panel">
        <h2>Share your training</h2>
        <p>
          Post your workouts, give props and comment on other people’s sessions. Anyone signed in can find you and see what you share, and
          only that: your log, weight and food stay private.
        </p>
        <GoogleButton />
      </section>
    )
  if (!me.profile)
    return (
      <section className="feed-join panel">
        <h2>Join the feed</h2>
        <p>
          Pick the name and handle people will see. Anyone signed in can find you by them and see the workouts you share. Nothing is shared
          unless you choose to share it.
        </p>
        <ProfileForm initial={null} submitLabel="Join the feed" onSaved={() => {}} />
      </section>
    )
  return <>{children({ userId: me.userId, profile: me.profile })}</>
}

const cache = feedCache

type ListProps = { userId: string; scope: Scope; author?: string; empty: ReactNode }

/** A list of posts that loads more as you ask, from the feed or one person's posts. */
export function PostList(props: ListProps) {
  const key = `${props.userId}:${props.scope}:${props.author ?? ''}`
  return <Posts key={key} cacheKey={key} {...props} />
}

function Posts({ cacheKey: key, userId, scope, author, empty }: ListProps & { cacheKey: string }) {
  const now = useNow(60_000)
  const [list, setList] = useState(() => cache.get(key))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (before?: number) => {
      setLoading(true)
      setError(null)
      try {
        const page = await loadFeed({ scope, author, before })
        const prev = before ? (cache.get(key)?.posts ?? []) : []
        const next = { posts: [...prev, ...page.filter((p) => !prev.some((q) => q.id === p.id))], more: page.length === PAGE, at: Date.now() }
        cache.set(key, next)
        setList(next)
      } catch (e) {
        setError(feedMessage(e))
      } finally {
        setLoading(false)
      }
    },
    [key, scope, author],
  )

  // Shows what's cached straight away, and fetches fresh posts when it's more than a few seconds old.
  useEffect(() => {
    const cached = cache.get(key)
    if (!cached || Date.now() - cached.at > 20_000) void Promise.resolve().then(() => load())
  }, [key, load])

  const update = (p: FeedPost) => {
    const next = { ...(cache.get(key) ?? { more: false, at: Date.now() }), posts: (cache.get(key)?.posts ?? []).map((q) => (q.id === p.id ? p : q)) }
    cache.set(key, next)
    setList(next)
  }
  const remove = (id: string) => {
    for (const [k, v] of cache) cache.set(k, { ...v, posts: v.posts.filter((q) => q.id !== id) })
    setList(cache.get(key))
  }

  if (!list) {
    if (error)
      return (
        <div className="feed-empty">
          <p>{error}</p>
          <button type="button" className="secondary-btn" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )
    return <FactWhileWaitingWithYours label="Loading…" labelClassName="feed-loading" />
  }
  if (list.posts.length === 0) return <>{empty}</>
  return (
    <>
      <ul className="post-list">
        {list.posts.map((p) => (
          <li key={p.id}>
            <PostCard post={p} now={now} mine={p.user_id === userId} onChange={update} onRemoved={() => remove(p.id)} />
          </li>
        ))}
      </ul>
      {error && <p className="form-error">{error}</p>}
      {list.more && (
        <button type="button" className="secondary-btn block load-more" disabled={loading} onClick={() => void load(list.posts.at(-1)!.createdAt)}>
          {loading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </>
  )
}

/**
 * Asks once, when you have a streak and haven't been asked yet, whether to show it on the Feed. Either answer is
 * kept on your profile, so you're not asked again on another phone; Edit profile changes it later.
 */
function StreakAsk({ userId, profile, onAnswered }: { userId: string; profile: Profile; onAnswered: () => void }) {
  const toast = useToast()
  const now = useNow(60_000)
  const mine = useMyStreak(now)
  const [busy, setBusy] = useState(false)
  const weeks = mine?.streak_weeks ?? 0
  if (profile.show_streak !== null || weeks < 1) return null
  const answer = async (on: boolean) => {
    setBusy(true)
    try {
      const row = await setShowStreak(userId, on)
      setMyProfile(userId, { ...profile, ...row })
      clearFeedCache()
      toast({ text: on ? 'Your streak now shows on the Feed' : 'Okay. You can turn it on in Edit profile.' })
      onAnswered()
    } catch (e) {
      toast({ text: feedMessage(e) })
      setBusy(false)
    }
  }
  return (
    <section className="streak-ask" aria-labelledby="streak-ask-title">
      <div className="streak-ask-badge" aria-hidden="true">
        <FlameIcon />
        <span className="num">{weeks}</span>
      </div>
      <div className="streak-ask-text">
        <h2 id="streak-ask-title">You’re on a {streakLabel(weeks)}</h2>
        <p>Show it next to your name on your posts and profile? Only the number of weeks is shared, never your workouts.</p>
        <div className="streak-ask-actions">
          <button type="button" className="primary-btn small" disabled={busy} onClick={() => void answer(true)}>
            Show my streak
          </button>
          <button type="button" className="text-btn" disabled={busy} onClick={() => void answer(false)}>
            No thanks
          </button>
        </div>
      </div>
    </section>
  )
}

/** The Feed tab: posts from people you follow, or from everyone (Discover). */
export function Feed() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab')
  const scope: Scope = asked === 'following' ? 'following' : asked === 'discover' ? 'everyone' : localStorage.getItem('feed-tab') === 'following' ? 'following' : 'everyone'
  // Bumped after you post, so the list reloads with your post on top.
  const [version, setVersion] = useState(0)
  const pick = (s: Scope) => {
    localStorage.setItem('feed-tab', s)
    setParams({ tab: s === 'following' ? 'following' : 'discover' }, { replace: true })
  }
  return (
    <div className="screen-pad feed">
      <div className="screen-glow" style={{ ['--glow' as string]: '#5a2a6b' }} />
      <FeedGate>
        {({ userId, profile }) => (
          <>
            <header className="feed-head">
              <h1>Feed</h1>
              <div className="head-actions">
                <NewPhotoPost onPosted={() => setVersion((v) => v + 1)} />
                <Link to="/feed/people" className="feed-icon" aria-label="Find people">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="10.5" cy="10.5" r="6" />
                    <path d="M15 15l5 5" />
                  </svg>
                </Link>
                <Link to={`/feed/u/${profile.handle}`} className="feed-me" aria-label="Your profile">
                  <Avatar person={{ ...profile }} size={40} />
                </Link>
              </div>
            </header>
            <div className="pills" role="group" aria-label="Show posts from">
              <button type="button" className="pill" aria-pressed={scope === 'following'} onClick={() => pick('following')}>
                Following
              </button>
              <button type="button" className="pill" aria-pressed={scope === 'everyone'} onClick={() => pick('everyone')}>
                Discover
              </button>
            </div>
            <StreakAsk userId={userId} profile={profile} onAnswered={() => setVersion((v) => v + 1)} />
            <PostList
              key={version}
              userId={userId}
              scope={scope}
              empty={
                scope === 'following' ? (
                  <div className="feed-empty">
                    <p>Follow people to see their workouts here. Your own posts show up here too.</p>
                    <div className="feed-empty-actions">
                      <Link to="/feed/people" className="secondary-btn">
                        Find people
                      </Link>
                      <button type="button" className="secondary-btn" onClick={() => pick('everyone')}>
                        See Discover
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="feed-empty">
                    <p>No posts yet. Tap + to post a photo, or finish a workout and tap Share to feed.</p>
                  </div>
                )
              }
            />
          </>
        )}
      </FeedGate>
    </div>
  )
}
