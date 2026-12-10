import { useRef } from 'react'
import type { Exercise } from '../data/exercises'
import type { SetEntry } from '../db'
import { formatSet } from '../lib/format'

interface Props {
  exercise: Exercise | undefined
  set: SetEntry
  /** Working-set number, or null for a warm-up. */
  number: number | null
  onTap: () => void
  onLongPress: () => void
}

const LONG_PRESS_MS = 450

/** A logged set. Tap to edit, long-press to flip warm-up. */
export function SetRow({ exercise, set, number, onTap, onLongPress }: Props) {
  const timer = useRef<number | null>(null)
  const longPressed = useRef(false)

  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
  }

  return (
    <button
      type="button"
      className={`set-row ${set.warmup ? 'is-warmup' : ''}`}
      onPointerDown={() => {
        longPressed.current = false
        timer.current = window.setTimeout(() => {
          longPressed.current = true
          navigator.vibrate?.(20)
          onLongPress()
        }, LONG_PRESS_MS)
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!longPressed.current) onTap()
      }}
    >
      <span className="set-row-num">{number ?? 'W'}</span>
      <span className="set-row-value num">{formatSet(exercise, set.weight, set.reps)}</span>
      {set.warmup && <span className="set-row-tag">warm-up</span>}
    </button>
  )
}
