import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { workoutTitle } from '../data/routines'
import { db, newUid, type Workout } from '../db'
import { useExerciseMap, useNow } from '../hooks/useData'
import { useMyProfile } from '../hooks/useFeed'
import { useToast } from '../hooks/useToast'
import { feedMessage, myPostFor, preparePhoto, sharePost, type FeedPost } from '../lib/feed'
import { autoTitle, buildWorkoutStats } from '../lib/postStats'
import { clearFeedCache } from '../lib/feedCache'
import { GoogleButton } from './GoogleButton'
import { PostCard } from './PostCard'
import { ProfileForm } from './ProfileForm'
import { Sheet } from './Sheet'

/** "Share to feed" on a finished workout, or "View your post" once it's shared. */
export function ShareToFeed({ workout }: { workout: Workout }) {
  const me = useMyProfile()
  const [open, setOpen] = useState(false)
  const [postId, setPostId] = useState<string | null | undefined>()
  const ready = me.status === 'ready' && !!me.profile

  useEffect(() => {
    if (!ready) return
    let live = true
    myPostFor(workout.uid).then(
      (id) => live && setPostId(id),
      () => live && setPostId(null),
    )
    return () => {
      live = false
    }
  }, [ready, workout.uid])

  if (me.status === 'no-cloud') return null
  // Still checking whether you've shared it: show nothing rather than the wrong button.
  if (ready && postId === undefined) return <span className="share-btn-space" aria-hidden="true" />
  if (postId)
    return (
      <Link to={`/feed/post/${postId}`} className="secondary-btn block share-btn">
        View your post in the feed
      </Link>
    )
  return (
    <>
      <button type="button" className="secondary-btn block share-btn" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="share-icon">
          <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 13v6h14v-6" />
        </svg>
        Share to feed
      </button>
      {open && <ShareSheet workout={workout} onClose={() => setOpen(false)} />}
    </>
  )
}

function ShareSheet({ workout, onClose }: { workout: Workout; onClose: () => void }) {
  const me = useMyProfile()
  const navigate = useNavigate()
  const toast = useToast()
  const exercises = useExerciseMap()
  const now = useNow(60_000)
  const data = useLiveQuery(async () => {
    const [sets, allSets, cardio] = await Promise.all([
      db.sets.where({ workoutId: workout.id }).sortBy('at'),
      db.sets.toArray(),
      db.cardio.where('workoutUid').equals(workout.uid).toArray(),
    ])
    return { sets, allSets, cardio }
  }, [workout.id, workout.uid])
  const [title, setTitle] = useState(() => autoTitle(workout.startedAt, workout.routineId ? workoutTitle(workout) : undefined))
  const [caption, setCaption] = useState('')
  const [showWeights, setShowWeights] = useState(true)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const id = useMemo(() => newUid(), [])

  useEffect(() => () => (photo ? URL.revokeObjectURL(photo.url) : undefined), [photo])

  const stats = useMemo(
    () => (data ? buildWorkoutStats({ workout, sets: data.sets, allSets: data.allSets, cardio: data.cardio, exercises, showWeights }) : null),
    [data, workout, exercises, showWeights],
  )

  const pick = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    try {
      const blob = await preparePhoto(file)
      setPhoto({ blob, url: URL.createObjectURL(blob) })
    } catch (e) {
      setError(feedMessage(e))
    }
  }

  const share = async () => {
    if (!stats || !title.trim()) return
    setBusy(true)
    setError(null)
    try {
      await sharePost({ id, sourceId: workout.uid, title, caption, stats, photo: photo?.blob })
      clearFeedCache()
      toast({ text: 'Shared to the feed' })
      navigate(`/feed/post/${id}`)
    } catch (e) {
      setError(feedMessage(e))
      setBusy(false)
    }
  }

  let body
  if (me.status === 'signed-out') {
    body = (
      <>
        <p className="sheet-note">Sign in to share your workouts and see other people’s.</p>
        <GoogleButton />
      </>
    )
  } else if (me.status !== 'ready') {
    body = <p className="feed-loading">{me.status === 'error' ? me.error : 'Loading…'}</p>
  } else if (!me.profile) {
    body = (
      <>
        <p className="sheet-note">First, pick the name and handle people will see. Anyone signed in can find you by them.</p>
        <ProfileForm initial={null} submitLabel="Continue" onSaved={() => {}} />
      </>
    )
  } else if (stats) {
    const preview: FeedPost = {
      ...me.profile,
      id,
      kind: 'workout',
      source_id: workout.uid,
      title: title.trim() || 'Workout',
      caption: caption.trim(),
      stats,
      photo_path: null,
      photoUrl: photo?.url,
      createdAt: now,
      props: 0,
      comments: 0,
      propped: false,
    }
    body = (
      <form
        className="share-form"
        onSubmit={(e) => {
          e.preventDefault()
          void share()
        }}
      >
        <label className="sheet-field">
          <span>Title</span>
          <input className="text-input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="sheet-field">
          <span>Caption (optional)</span>
          <textarea
            className="text-input textarea"
            rows={2}
            maxLength={500}
            placeholder="How did it go?"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </label>
        <div className="share-photo">
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void pick(e.target.files?.[0])} />
          {photo ? (
            <>
              <img src={photo.url} alt="Your photo" className="share-thumb" />
              <button type="button" className="text-btn" onClick={() => fileRef.current?.click()}>
                Change photo
              </button>
              <button type="button" className="text-btn danger" onClick={() => setPhoto(null)}>
                Remove
              </button>
            </>
          ) : (
            <button type="button" className="secondary-btn small" onClick={() => fileRef.current?.click()}>
              Add a photo
            </button>
          )}
        </div>
        <label className="check-row">
          <input type="checkbox" checked={showWeights} onChange={(e) => setShowWeights(e.target.checked)} />
          Show weights and volume
        </label>
        <p className="share-preview-label">How it will look</p>
        <PostCard post={preview} now={now} mine preview />
        <p className="sheet-footnote">
          Anyone signed in can see this post. Only what’s shown above is shared; your other workouts, weight and food stay private. Photo
          location data is removed.
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="food-footer">
          <button type="submit" className="primary-btn block" disabled={busy || !title.trim()}>
            {busy ? 'Sharing…' : 'Share'}
          </button>
        </div>
      </form>
    )
  } else {
    body = <p className="feed-loading">Loading…</p>
  }

  return (
    <Sheet label="Share to feed" onClose={onClose} className="form-sheet share-sheet">
      <h2 className="sheet-title">Share to feed</h2>
      {body}
    </Sheet>
  )
}
