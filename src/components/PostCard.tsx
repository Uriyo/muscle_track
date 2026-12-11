import { useState } from 'react'
import { Link } from 'react-router'
import { useToast } from '../hooks/useToast'
import { block, deletePost, editPost, feedMessage, report, REPORT_REASONS, setProps, type FeedPost, type ReportReason } from '../lib/feed'
import { bodyHeat } from '../lib/heat'
import { formatCount, formatMinutes, timeAgo } from '../lib/postStats'
import { emptyMuscleTotals } from '../lib/volume'
import { Avatar } from './Avatar'
import { StreakChip } from './Streak'
import { BodyFigures } from './BodyMap'
import { PhotoViewer } from './PhotoViewer'
import { Sheet } from './Sheet'

export function PropsIcon({ on = false }: { on?: boolean }) {
  // A raised fist: knuckles on top, thumb across.
  return (
    <svg viewBox="0 0 24 24" className={`props-icon${on ? ' on' : ''}`} aria-hidden="true">
      <path d="M6.5 11.5V8.6a1.6 1.6 0 0 1 3.2 0v2.2M9.7 10.6V7.4a1.6 1.6 0 0 1 3.2 0v3.2M12.9 10.4V7.9a1.6 1.6 0 0 1 3.2 0v2.8M16.1 10.6V9.4a1.6 1.6 0 0 1 3.2 0v4.4a7.2 7.2 0 0 1-7.2 7.2h-.6A5.9 5.9 0 0 1 5.6 15v-2.2a1.7 1.7 0 0 1 1.7-1.7h3.9a1.6 1.6 0 0 1 0 3.2H9" />
    </svg>
  )
}

export function CommentIcon() {
  return (
    <svg viewBox="0 0 24 24" className="comment-icon" aria-hidden="true">
      <path d="M4.5 5.5h15v10.5h-9l-4.5 3.5v-3.5h-1.5z" />
    </svg>
  )
}

function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" className="dots-icon">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  )
}

/**
 * One post. `full` shows every exercise (the post's own page); `preview` is the share sheet's look at what
 * others will see, without buttons. `mine`: your own post (edit and delete instead of props, report and block).
 */
export function PostCard({
  post,
  now,
  mine,
  full = false,
  preview = false,
  onChange,
  onRemoved,
}: {
  post: FeedPost
  now: number
  mine: boolean
  full?: boolean
  preview?: boolean
  onChange?: (p: FeedPost) => void
  onRemoved?: () => void
}) {
  const toast = useToast()
  const [menu, setMenu] = useState(false)
  const s = post.stats
  const heat = bodyHeat(s.regions, { ...emptyMuscleTotals(), ...s.muscles })
  const shown = full ? s.exercises : s.exercises.slice(0, 4)
  const more = s.exercises.length - shown.length
  const postUrl = `/feed/post/${post.id}`
  const isPhoto = post.kind === 'photo'
  const [viewing, setViewing] = useState(false)

  const toggleProps = async () => {
    const next = { ...post, propped: !post.propped, props: post.props + (post.propped ? -1 : 1) }
    onChange?.(next)
    try {
      await setProps(post.id, next.propped)
    } catch (e) {
      onChange?.(post)
      toast({ text: feedMessage(e) })
    }
  }

  const title = post.title ? <h2 className="post-title">{post.title}</h2> : null
  return (
    <article className={`post-card${preview ? ' preview' : ''}${isPhoto ? ' photo-post' : ''}`} aria-label={`${post.display_name}: ${post.title || 'photo'}`}>
      <header className="post-head">
        {preview ? (
          <span className="post-author">
            <Avatar person={post} />
            <span className="post-author-text">
              <span className="post-name">{post.display_name}</span>
              <span className="post-time">Just now</span>
            </span>
          </span>
        ) : (
          <Link to={`/feed/u/${post.handle}`} className="post-author">
            <Avatar person={post} />
            <span className="post-author-text">
              <span className="name-row">
                <span className="post-name">{post.display_name}</span>
                <StreakChip person={post} now={now} />
              </span>
              <span className="post-time">{timeAgo(post.createdAt, now)}</span>
            </span>
          </Link>
        )}
        {!preview && (
          <button type="button" className="icon-btn small post-menu-btn" aria-label="More options" onClick={() => setMenu(true)}>
            <DotsIcon />
          </button>
        )}
      </header>

      {title && (preview || full ? title : <Link to={postUrl}>{title}</Link>)}

      {!isPhoto && (
        <>
        <dl className="post-stats">
          <div>
            <dt>Time</dt>
            <dd className="num">{formatMinutes(s.minutes)}</dd>
          </div>
          <div>
            <dt>Sets</dt>
            <dd className="num">{s.sets}</dd>
          </div>
          {s.volumeKg !== undefined && (
            <div>
              <dt>Volume</dt>
              <dd className="num">{formatCount(s.volumeKg)} kg</dd>
            </div>
          )}
        </dl>

        {s.bests.length > 0 && (
          <ul className="post-bests">
            {s.bests.map((b) => (
              <li key={b.name}>
                <svg viewBox="0 0 24 24" aria-hidden="true" className="post-best-icon">
                  <path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" />
                </svg>
                <span>
                  New best: {b.name}
                  {b.set && <span className="num"> {b.set}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}

        {(s.exercises.length > 0 || Object.keys(s.regions).length > 0) && (
          <div className="post-body">
            <div className="post-map" aria-hidden="true">
              <BodyFigures heat={heat} period="in this workout" />
            </div>
            <ul className="post-exercises">
              {shown.map((e) => (
                <li key={e.name}>
                  <span className="post-ex-name">{e.name}</span>
                  <span className="post-ex-meta num">
                    {e.sets} {e.sets === 1 ? 'set' : 'sets'}
                    {e.best ? `, best ${e.best}` : ''}
                  </span>
                </li>
              ))}
              {more > 0 && (
                <li className="post-more">
                  {preview ? `+${more} more` : <Link to={postUrl}>+{more} more</Link>}
                </li>
              )}
            </ul>
          </div>
        )}

        {s.cardio.length > 0 && (
          <p className="post-cardio">
            {s.cardio.map((c) => `${c.name} ${formatMinutes(c.minutes)}${c.km ? `, ${c.km} km` : ''}`).join('; ')}
          </p>
        )}
        </>
      )}

      {post.photoUrl &&
        (preview ? (
          <img className="post-photo" src={post.photoUrl} alt="Your photo" />
        ) : (
          <button type="button" className="post-photo-btn" aria-label="Open the photo" onClick={() => setViewing(true)}>
            <img className="post-photo" src={post.photoUrl} alt={isPhoto ? `Photo posted by ${post.display_name}` : `Photo from ${post.display_name}’s workout`} loading="lazy" />
          </button>
        ))}
      {viewing && post.photoUrl && <PhotoViewer src={post.photoUrl} alt={`Photo posted by ${post.display_name}`} onClose={() => setViewing(false)} />}
      {post.caption && <p className="post-caption">{post.caption}</p>}

      {!preview && (
        <footer className="post-actions">
          {mine ? (
            <span className="post-action static">
              <PropsIcon on={post.props > 0} />
              <span className="num">{post.props}</span>
              <span className="sr-only">{post.props === 1 ? 'prop' : 'props'}</span>
            </span>
          ) : (
            <button type="button" className={`post-action${post.propped ? ' on' : ''}`} aria-pressed={post.propped} onClick={() => void toggleProps()}>
              <PropsIcon on={post.propped} />
              <span className="num">{post.props}</span>
              <span className="sr-only">{post.propped ? 'Props given' : 'Give props'}</span>
            </button>
          )}
          {full ? (
            <span className="post-action static">
              <CommentIcon />
              <span className="num">{post.comments}</span>
              <span className="sr-only">comments</span>
            </span>
          ) : (
            <Link to={postUrl} className="post-action">
              <CommentIcon />
              <span className="num">{post.comments}</span>
              <span className="sr-only">{post.comments === 1 ? 'comment' : 'comments'}</span>
            </Link>
          )}
        </footer>
      )}

      {menu && <PostMenu post={post} mine={mine} onClose={() => setMenu(false)} onChange={onChange} onRemoved={onRemoved} />}
    </article>
  )
}

/** Your post: edit or delete it. Someone else's: report the post, or block them. */
function PostMenu({
  post,
  mine,
  onClose,
  onChange,
  onRemoved,
}: {
  post: FeedPost
  mine: boolean
  onClose: () => void
  onChange?: (p: FeedPost) => void
  onRemoved?: () => void
}) {
  const toast = useToast()
  const [view, setView] = useState<'menu' | 'edit' | 'report'>('menu')
  const [title, setTitle] = useState(post.title)
  const [caption, setCaption] = useState(post.caption)
  const [busy, setBusy] = useState(false)

  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true)
    try {
      await work()
      toast({ text: done })
      onClose()
    } catch (e) {
      toast({ text: feedMessage(e) })
      setBusy(false)
    }
  }

  return (
    <Sheet label="Post options" onClose={onClose} className="form-sheet post-menu">
      {view === 'menu' && (
        <div className="menu-list">
          {mine ? (
            <>
              <button type="button" className="menu-item" onClick={() => setView('edit')}>
                {post.kind === 'photo' ? 'Edit caption' : 'Edit title and caption'}
              </button>
              <button
                type="button"
                className="menu-item danger"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`Delete this post? Its props and comments go too.${post.kind === 'workout' ? ' Your workout stays in your log.' : ''}`)) return
                  void run(async () => {
                    await deletePost(post)
                    onRemoved?.()
                  }, 'Post deleted')
                }}
              >
                Delete post
              </button>
            </>
          ) : (
            <>
              <button type="button" className="menu-item" onClick={() => setView('report')}>
                Report post
              </button>
              <button
                type="button"
                className="menu-item danger"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`Block ${post.display_name}? You won’t see each other’s posts, props or comments, and follows between you end.`)) return
                  void run(async () => {
                    await block(post.user_id)
                    onRemoved?.()
                  }, `Blocked ${post.display_name}`)
                }}
              >
                Block @{post.handle}
              </button>
            </>
          )}
          <button type="button" className="menu-item muted" onClick={onClose}>
            Cancel
          </button>
        </div>
      )}

      {view === 'edit' && (
        <form
          className="post-edit"
          onSubmit={(e) => {
            e.preventDefault()
            if (post.kind === 'workout' && !title.trim()) return
            void run(async () => {
              await editPost(post.id, { title, caption })
              onChange?.({ ...post, title: title.trim(), caption: caption.trim() })
            }, 'Post updated')
          }}
        >
          <h2 className="sheet-title">Edit post</h2>
          {post.kind === 'workout' && (
            <label className="sheet-field">
              <span>Title</span>
              <input className="text-input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
            </label>
          )}
          <label className="sheet-field">
            <span>Caption</span>
            <textarea className="text-input textarea" value={caption} maxLength={500} rows={3} onChange={(e) => setCaption(e.target.value)} />
          </label>
          <button type="submit" className="primary-btn block" disabled={busy || (post.kind === 'workout' && !title.trim())}>
            Save
          </button>
        </form>
      )}

      {view === 'report' && (
        <div className="menu-list">
          <h2 className="sheet-title">Why are you reporting this?</h2>
          <p className="sheet-note">It’s hidden for you straight away. Posts that several people report are hidden for everyone.</p>
          {REPORT_REASONS.map((r) => (
            <button
              key={r.id}
              type="button"
              className="menu-item"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await report({ postId: post.id }, r.id as ReportReason)
                  onRemoved?.()
                }, 'Thanks. You won’t see this post again.')
              }
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  )
}
