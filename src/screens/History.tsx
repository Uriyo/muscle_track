import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { Cover, coverFor } from '../components/Cover'
import { ROUTINE_BY_ID } from '../data/routines'
import { db } from '../db'
import { formatDay, formatDuration } from '../lib/time'

/** Workouts, newest first, as library rows with cover art. */
export function WorkoutList() {
  const rows = useLiveQuery(async () => {
    const workouts = await db.workouts.orderBy('startedAt').reverse().toArray()
    return Promise.all(
      workouts.map(async (w) => ({
        ...w,
        setCount: await db.sets.where({ workoutId: w.id }).filter((s) => !s.warmup).count(),
      })),
    )
  }, [])

  if (!rows) return null
  if (rows.length === 0) return <p className="empty">Finished workouts show up here.</p>

  return (
    <ul className="lib-list">
      {rows.map((w) => (
        <li key={w.id}>
          <Link to={w.endedAt ? `/history/${w.id}` : '/workout'} className="lib-row">
            <Cover kind={coverFor(w.routineId)} />
            <span className="lib-text">
              <span className="lib-name">{w.routineId ? ROUTINE_BY_ID.get(w.routineId)?.name : 'Workout'}</span>
              <span className="lib-meta">
                {formatDay(w.startedAt)}, {w.endedAt ? formatDuration(w.endedAt - w.startedAt) : 'in progress'}, {w.setCount} sets
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
