import { useEffect, useMemo, useRef, useState } from 'react'
import { newUid } from '../db'
import { useToast } from '../hooks/useToast'
import { feedMessage, postPhoto, preparePhoto } from '../lib/feed'
import { clearFeedCache } from '../lib/feedCache'
import { Sheet } from './Sheet'

type Photo = { blob: Blob; url: string }

/**
 * The Feed's + button: opens the camera or photo library straight away, then a sheet to add a caption and post.
 */
export function NewPhotoPost({ onPosted }: { onPosted: () => void }) {
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [preparing, setPreparing] = useState(false)

  useEffect(() => () => (photo ? URL.revokeObjectURL(photo.url) : undefined), [photo])

  const pick = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast({ text: 'That isn’t a photo. Pick a JPEG or PNG.' })
      return
    }
    setPreparing(true)
    try {
      const blob = await preparePhoto(file)
      setPhoto({ blob, url: URL.createObjectURL(blob) })
    } catch (e) {
      toast({ text: feedMessage(e) === 'Something went wrong. Try again.' ? 'Couldn’t open that photo. Try another one.' : feedMessage(e) })
    } finally {
      setPreparing(false)
    }
  }

  return (
    <>
      <button type="button" className="feed-icon feed-new" aria-label="Post a photo" disabled={preparing} onClick={() => fileRef.current?.click()}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void pick(e.target.files?.[0])
          e.target.value = '' // so picking the same photo again still works
        }}
      />
      {photo && (
        <PhotoSheet
          photo={photo}
          onChangePhoto={() => fileRef.current?.click()}
          onClose={() => setPhoto(null)}
          onPosted={() => {
            setPhoto(null)
            onPosted()
          }}
        />
      )}
    </>
  )
}

function PhotoSheet({
  photo,
  onChangePhoto,
  onClose,
  onPosted,
}: {
  photo: Photo
  onChangePhoto: () => void
  onClose: () => void
  onPosted: () => void
}) {
  const toast = useToast()
  const id = useMemo(() => newUid(), [])
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const post = async () => {
    setBusy(true)
    setError(null)
    try {
      await postPhoto({ id, caption, photo: photo.blob })
      clearFeedCache()
      toast({ text: 'Posted to the feed' })
      onPosted()
    } catch (e) {
      setError(feedMessage(e))
      setBusy(false)
    }
  }

  return (
    <Sheet label="Post a photo" onClose={onClose} className="form-sheet share-sheet">
      <h2 className="sheet-title">Post a photo</h2>
      <form
        className="share-form"
        onSubmit={(e) => {
          e.preventDefault()
          void post()
        }}
      >
        <div className="photo-pick">
          <img src={photo.url} alt="The photo you picked" />
          <button type="button" className="text-btn change-photo" onClick={onChangePhoto}>
            Change photo
          </button>
        </div>
        <label className="sheet-field">
          <span>Caption (optional)</span>
          <textarea
            className="text-input textarea"
            rows={3}
            maxLength={500}
            placeholder="Progress pic, new gym, post-workout meal…"
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- you just picked the photo; the caption is next
            autoFocus
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </label>
        <p className="sheet-footnote">Anyone signed in can see this post. Location data is removed from the photo before it’s uploaded.</p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="food-footer">
          <button type="submit" className="primary-btn block" disabled={busy}>
            {busy ? 'Posting…' : 'Post'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
