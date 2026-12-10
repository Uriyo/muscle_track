import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useLocation } from 'react-router'
import { ROUTINE_BY_ID } from '../data/routines'
import { db } from '../db'
import { useActiveWorkout, useExerciseMap, useNow } from '../hooks/useData'
import { useRestTimer } from '../hooks/useRestTimer'
import { formatClock } from '../lib/time'
import { Cover, coverFor } from './Cover'
import { RestTimerBar } from './RestTimerBar'

/**
 * "Now playing" bar above the tabs. On the workout screen it's the rest timer; anywhere
 * else it shows the workout in progress and the rest countdown, one tap from the workout.
 */
export function MiniPlayer() {
  const { pathname } = useLocation()
  const active = useActiveWorkout()
  const exercises = useExerciseMap()
  const rest = useRestTimer()
  const now = useNow(1000)
  const last = useLiveQuery(
    async () => (active ? (await db.sets.where({ workoutId: active.id }).sortBy('at')).at(-1) : undefined),
    [active?.id],
  )
  const count = useLiveQuery(() => (active ? db.sets.where({ workoutId: active.id }).filter((s) => !s.warmup).count() : 0), [active?.id])

  if (pathname === '/workout' || !active) return <RestTimerBar />

  const title = active.routineId ? ROUTINE_BY_ID.get(active.routineId)?.name : 'Workout'
  const sub = last ? `${exercises.get(last.exerciseId)?.name ?? 'Exercise'}, ${count ?? 0} sets` : 'No sets yet'
  const resting = rest.timer && rest.remaining > 0
  const progress = resting && rest.timer ? rest.remaining / rest.timer.total : 0

  return (
    <Link to="/workout" className="mini-player" aria-label={`Back to ${title}`}>
      <Cover kind={coverFor(active.routineId)} />
      <span className="mini-text">
        <span className="mini-title">{title}</span>
        <span className="mini-sub">{sub}</span>
      </span>
      <span className="mini-right num">{resting ? formatClock(rest.remaining) : formatClock((now - active.startedAt) / 1000)}</span>
      <span className="mini-label">{resting ? 'rest' : 'elapsed'}</span>
      <span className="mini-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
    </Link>
  )
}
