import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { PostCard } from '../components/PostCard'
import { ProfileForm } from '../components/ProfileForm'
import { FlameIcon, StreakChip } from '../components/Streak'
import { useNow } from '../hooks/useData'
import { setMyProfile, useMyStreak } from '../hooks/useFeed'
import { useToast } from '../hooks/useToast'
import {
  addComment,
  block,
  deleteComment,
  feedMessage,
  follow,
  getPost,
  leaveFeed,
  listBlocked,
  listComments,
  listProps,
  profileCard,
  report,
  searchPeople,
  unblock,
  unfollow,
  type Author,
  type FeedComment,
  type FeedPost,
  type PersonRow,
  type Profile,
  type ProfileCard,
} from '../lib/feed'
import { formatCount, timeAgo } from '../lib/postStats'
import { clearFeedCache } from '../lib/feedCache'
import { liveStreak, streakLabel } from '../lib/streak'
import { setShowStreak } from '../lib/streakShare'
import { FeedGate, PostList } from './Feed'

function Back() {
  const navigate = useNavigate()
  return (
    <button type="button" className="back-link" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/feed'))}>
      Back
    </button>
  )
}

/** "Props from Ben, Chaitra and 3 others". */
function propsLine(people: Author[], total: number): string {
  const names = people.slice(0, 2).map((p) => p.display_name.split(' ')[0])
  const others = total - names.length
  if (others <= 0) return `Props from ${names.join(' and ')}`
  return `Props from ${names.join(', ')} and ${others} ${others === 1 ? 'other' : 'others'}`
}

// ---------- One post, with its props and comments ----------

export function FeedPostScreen() {
  const { id = '' } = useParams()
  return (
    <div className="screen-pad feed">
      <Back />
      {/* Keyed, so moving to another post never shows the last one while it loads. */}
      <FeedGate>{({ userId }) => <PostPage key={id} userId={userId} />}</FeedGate>
    </div>
  )
}

function PostPage({ userId }: { userId: string }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const now = useNow(60_000)
  const [post, setPost] = useState<FeedPost | null | undefined>()
  const [comments, setComments] = useState<FeedComment[]>([])
  const [propsFrom, setPropsFrom] = useState<Author[]>([])
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)

  const load = useCallback(async () => {
    try {
      const [p, c, pr] = await Promise.all([getPost(id), listComments(id), listProps(id)])
      setPost(p)
      setComments(c)
      setPropsFrom(pr)
      setError(null)
    } catch (e) {
      setError(feedMessage(e))
    }
  }, [id])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  if (post === undefined)
    return error ? (
      <div className="feed-empty">
        <p>{error}</p>
        <button type="button" className="secondary-btn" onClick={() => void load()}>
          Try again
        </button>
      </div>
    ) : (
      <p className="feed-loading">Loading…</p>
    )
  if (post === null)
    return (
      <div className="feed-empty">
        <p>This post isn’t available. It may have been deleted.</p>
        <Link to="/feed" className="secondary-btn">
          Back to the feed
        </Link>
      </div>
    )

  const mine = post.user_id === userId
  const send = async () => {
    if (!draft.trim()) return
    setSending(true)
    try {
      await addComment(post.id, draft)
      setDraft('')
      clearFeedCache()
      await load()
    } catch (e) {
      toast({ text: feedMessage(e) })
    } finally {
      setSending(false)
    }
  }
  const removeComment = async (c: FeedComment) => {
    if (!window.confirm('Delete this comment?')) return
    try {
      await deleteComment(c.id)
      clearFeedCache()
      await load()
    } catch (e) {
      toast({ text: feedMessage(e) })
    }
  }
  const reportComment = async (c: FeedComment) => {
    if (!window.confirm(`Report this comment from ${c.author.display_name}? It’s hidden once several people report it.`)) return
    try {
      await report({ commentId: c.id }, 'abuse')
      toast({ text: 'Thanks for reporting it.' })
    } catch (e) {
      toast({ text: feedMessage(e) })
    }
  }

  return (
    <>
      <PostCard
        post={post}
        now={now}
        mine={mine}
        full
        onChange={(p) => {
          setPost(p)
          clearFeedCache()
          void listProps(p.id).then(setPropsFrom, () => {})
        }}
        onRemoved={() => {
          clearFeedCache()
          navigate('/feed', { replace: true })
        }}
      />
      {post.props > 0 && propsFrom.length > 0 && (
        <div className="props-from">
          <span className="props-faces" aria-hidden="true">
            {propsFrom.slice(0, 5).map((p) => (
              <Avatar key={p.user_id} person={p} size={26} />
            ))}
          </span>
          <span>{propsLine(propsFrom, post.props)}</span>
        </div>
      )}

      <section className="comments" aria-label="Comments">
        <h2 className="comments-title">{comments.length ? `Comments (${comments.length})` : 'Comments'}</h2>
        {comments.length === 0 && <p className="empty">No comments yet. Say something encouraging.</p>}
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <Link to={`/feed/u/${c.author.handle}`} aria-label={c.author.display_name}>
                <Avatar person={c.author} size={34} />
              </Link>
              <div className="comment-main">
                <p className="comment-head">
                  <Link to={`/feed/u/${c.author.handle}`} className="post-name">
                    {c.author.display_name}
                  </Link>
                  <span className="post-time">{timeAgo(c.createdAt, now)}</span>
                </p>
                <p className="comment-body">{c.body}</p>
                <div className="comment-actions">
                  {c.author.user_id === userId || mine ? (
                    <button type="button" className="text-btn small danger" onClick={() => void removeComment(c)}>
                      Delete
                    </button>
                  ) : (
                    <button type="button" className="text-btn small" onClick={() => void reportComment(c)}>
                      Report
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <form
          className="comment-form"
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <label className="sr-only" htmlFor="comment-input">
            Add a comment
          </label>
          <textarea
            id="comment-input"
            className="text-input textarea"
            rows={2}
            maxLength={500}
            placeholder="Add a comment"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="primary-btn small" disabled={sending || !draft.trim()}>
            {sending ? 'Posting…' : 'Post'}
          </button>
        </form>
      </section>
    </>
  )
}

// ---------- A person ----------

export function FeedProfileScreen() {
  const { handle = '' } = useParams()
  return (
    <div className="screen-pad feed">
      <Back />
      <FeedGate>{({ userId }) => <ProfilePage key={handle} userId={userId} />}</FeedGate>
    </div>
  )
}

function ProfilePage({ userId }: { userId: string }) {
  const { handle = '' } = useParams()
  const toast = useToast()
  const [card, setCard] = useState<ProfileCard | null | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const now = useNow(60_000)

  const load = useCallback(async () => {
    try {
      setCard(await profileCard(handle))
      setError(null)
    } catch (e) {
      setError(feedMessage(e))
    }
  }, [handle])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  if (card === undefined) return error ? <p className="feed-empty">{error}</p> : <p className="feed-loading">Loading…</p>
  if (card === null)
    return (
      <div className="feed-empty">
        <p>No one here goes by @{handle}.</p>
        <Link to="/feed/people" className="secondary-btn">
          Find people
        </Link>
      </div>
    )

  const me = card.user_id === userId
  const streak = liveStreak(card, now)
  const act = async (work: () => Promise<void>, done?: string) => {
    setBusy(true)
    try {
      await work()
      clearFeedCache()
      await load()
      if (done) toast({ text: done })
    } catch (e) {
      toast({ text: feedMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="person-head">
        <Avatar person={card} size={76} />
        <div className="person-text">
          <h1 className="person-name">{card.display_name}</h1>
          <p className="post-time">@{card.handle}</p>
          {card.bio && <p className="person-bio">{card.bio}</p>}
        </div>
      </header>
      <dl className="person-counts">
        <div>
          <dd className="num">{formatCount(card.posts)}</dd>
          <dt>{card.posts === 1 ? 'Post' : 'Posts'}</dt>
        </div>
        <div>
          <dd className="num">{formatCount(card.followers)}</dd>
          <dt>{card.followers === 1 ? 'Follower' : 'Followers'}</dt>
        </div>
        <div>
          <dd className="num">{formatCount(card.following)}</dd>
          <dt>Following</dt>
        </div>
        {streak > 0 && (
          <div className="count-streak" title={`${streakLabel(streak)}: 3+ workouts a week, ${streak} ${streak === 1 ? 'week' : 'weeks'} running`}>
            <dd className="num">
              <FlameIcon />
              {streak}
            </dd>
            <dt>Week streak</dt>
          </div>
        )}
      </dl>
      <div className="person-actions">
        {me ? (
          <Link to="/feed/me/edit" className="secondary-btn">
            Edit profile
          </Link>
        ) : card.i_blocked ? (
          <button type="button" className="secondary-btn" disabled={busy} onClick={() => void act(() => unblock(card.user_id), `Unblocked ${card.display_name}`)}>
            Unblock
          </button>
        ) : (
          <>
            <button
              type="button"
              className={card.i_follow ? 'secondary-btn' : 'primary-btn'}
              disabled={busy}
              aria-pressed={card.i_follow}
              onClick={() => void act(() => (card.i_follow ? unfollow(card.user_id) : follow(card.user_id)))}
            >
              {card.i_follow ? 'Following' : card.follows_me ? 'Follow back' : 'Follow'}
            </button>
            <button
              type="button"
              className="text-btn danger"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(`Block ${card.display_name}? You won’t see each other’s posts, props or comments, and follows between you end.`)) return
                void act(() => block(card.user_id), `Blocked ${card.display_name}`)
              }}
            >
              Block
            </button>
          </>
        )}
      </div>
      {card.follows_me && !me && <p className="person-note">Follows you</p>}
      {card.i_blocked ? (
        <p className="empty">You’ve blocked @{card.handle}. Unblock them to see their posts again.</p>
      ) : (
        <PostList
          userId={userId}
          scope="everyone"
          author={card.user_id}
          empty={<p className="empty">{me ? 'Your posts show up here. Post a photo with + on the Feed, or share a finished workout.' : 'No posts yet.'}</p>}
        />
      )}
    </>
  )
}

// ---------- Finding people ----------

export function FeedPeople() {
  return (
    <div className="screen-pad feed">
      <Back />
      <h1 className="screen-title">Find people</h1>
      <FeedGate>{() => <People />}</FeedGate>
    </div>
  )
}

function People() {
  const toast = useToast()
  const now = useNow(60_000)
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<PersonRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    const t = window.setTimeout(
      () => {
        searchPeople(q)
          .then((r) => {
            if (!live) return
            setRows(r)
            setError(null)
          })
          .catch((e) => live && setError(feedMessage(e)))
      },
      q ? 300 : 0,
    )
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [q])

  const toggle = async (p: PersonRow) => {
    setRows((rs) => rs?.map((r) => (r.user_id === p.user_id ? { ...r, i_follow: !p.i_follow } : r)) ?? null)
    try {
      await (p.i_follow ? unfollow(p.user_id) : follow(p.user_id))
      clearFeedCache()
    } catch (e) {
      setRows((rs) => rs?.map((r) => (r.user_id === p.user_id ? p : r)) ?? null)
      toast({ text: feedMessage(e) })
    }
  }

  return (
    <>
      <label className="sr-only" htmlFor="people-search">
        Search by name or handle
      </label>
      <input
        id="people-search"
        className="text-input search"
        type="search"
        placeholder="Search by name or @handle"
        value={q}
        maxLength={40}
        autoCapitalize="none"
        onChange={(e) => setQ(e.target.value)}
      />
      {error && <p className="form-error">{error}</p>}
      {!q && rows && rows.length > 0 && <p className="lib-note">People who posted lately</p>}
      {rows && rows.length === 0 && <p className="empty">{q ? `No one matches “${q}”.` : 'No one has posted yet.'}</p>}
      <ul className="people-list">
        {rows?.map((p) => (
          <li key={p.user_id} className="person-row">
            <Link to={`/feed/u/${p.handle}`} className="person-link">
              <Avatar person={p} size={44} />
              <span className="post-author-text">
                <span className="name-row">
                  <span className="post-name">{p.display_name}</span>
                  <StreakChip person={p} now={now} />
                </span>
                <span className="post-time">@{p.handle}</span>
              </span>
            </Link>
            <button type="button" className={`${p.i_follow ? 'secondary-btn' : 'primary-btn'} small`} aria-pressed={p.i_follow} onClick={() => void toggle(p)}>
              {p.i_follow ? 'Following' : 'Follow'}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

// ---------- Your profile ----------

/** People you've blocked, each with Unblock. */
function BlockedList() {
  const toast = useToast()
  const [rows, setRows] = useState<Author[] | null>(null)
  const load = useCallback(() => listBlocked().then(setRows, () => setRows([])), [])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  if (!rows || rows.length === 0) return null
  return (
    <section className="blocked-list">
      <h2>Blocked people</h2>
      <p className="lib-note">They can’t see your profile or posts, and you don’t see theirs.</p>
      <ul className="people-list">
        {rows.map((p) => (
          <li key={p.user_id} className="person-row">
            <span className="person-link">
              <Avatar person={p} size={40} />
              <span className="post-author-text">
                <span className="post-name">{p.display_name}</span>
                <span className="post-time">@{p.handle}</span>
              </span>
            </span>
            <button
              type="button"
              className="secondary-btn small"
              onClick={() =>
                void unblock(p.user_id).then(
                  () => {
                    clearFeedCache()
                    toast({ text: `Unblocked ${p.display_name}` })
                    void load()
                  },
                  (e) => toast({ text: feedMessage(e) }),
                )
              }
            >
              Unblock
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Edit profile → whether your streak shows next to your name. */
function StreakSetting({ userId, profile }: { userId: string; profile: Profile }) {
  const toast = useToast()
  const now = useNow(60_000)
  const mine = useMyStreak(now)
  const [busy, setBusy] = useState(false)
  const weeks = mine?.streak_weeks ?? 0
  const change = async (on: boolean) => {
    setBusy(true)
    try {
      const row = await setShowStreak(userId, on)
      setMyProfile(userId, { ...profile, ...row })
      clearFeedCache()
      toast({ text: on ? 'Your streak now shows on the Feed' : 'Your streak is hidden' })
    } catch (e) {
      toast({ text: feedMessage(e) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="streak-setting" aria-label="Streak">
      <label className="toggle-row">
        <span className="toggle-text">
          <span className="toggle-label">Show my streak</span>
          <span className="toggle-hint">
            A flame and your week count next to your name on your posts and profile. Only the number of weeks is shared, never your workouts.{' '}
            {weeks > 0 ? `You’re on a ${streakLabel(weeks)}.` : 'Train 3 times this week to start a streak.'}
          </span>
        </span>
        <input type="checkbox" role="switch" className="switch" checked={!!profile.show_streak} disabled={busy} onChange={(e) => void change(e.target.checked)} />
      </label>
    </section>
  )
}

export function FeedEditProfile() {
  const navigate = useNavigate()
  const toast = useToast()
  return (
    <div className="screen-pad feed">
      <Back />
      <h1 className="screen-title">Edit profile</h1>
      <FeedGate>
        {({ userId, profile }) => (
          <>
            <ProfileForm
              initial={profile}
              submitLabel="Save"
              onSaved={(p) => {
                clearFeedCache()
                toast({ text: 'Profile saved' })
                navigate(`/feed/u/${p.handle}`, { replace: true })
              }}
            />
            <StreakSetting userId={userId} profile={profile} />
            <BlockedList />
            <section className="leave-feed">
              <h2>Leave the feed</h2>
              <p>Deletes your profile, posts, photos, props and comments. Your workouts, weight and food on this phone aren’t touched.</p>
              <button
                type="button"
                className="text-btn danger"
                onClick={() => {
                  if (!window.confirm('Leave the feed? Your profile, posts, photos, props and comments are deleted for good.')) return
                  leaveFeed()
                    .then(() => {
                      clearFeedCache()
                      setMyProfile(userId, null)
                      toast({ text: 'You’ve left the feed' })
                      navigate('/feed', { replace: true })
                    })
                    .catch((e) => toast({ text: feedMessage(e) }))
                }}
              >
                Leave the feed
              </button>
            </section>
          </>
        )}
      </FeedGate>
    </div>
  )
}
