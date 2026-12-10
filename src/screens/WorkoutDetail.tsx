import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { SetList } from '../components/SetList'
import { ShareToFeed } from '../components/ShareToFeed'
import { MUSCLES } from '../data/muscles'
import { WorkoutCardio } from '../components/WorkoutCardio'
import { workoutTitle } from '../data/routines'
import { db, type SetEntry } from '../db'
import type { Exercise } from '../data/exercises'
import { useExerciseMap, useNow } from '../hooks/useData'
import { useHistory } from '../hooks/useHistory'
import { progress } from '../lib/gamify'
import { formatSet, formatSetCount } from '../lib/format'
import { formatDay, formatDuration } from '../lib/time'
import { setsPerMuscle } from '../lib/volume'
import { deleteWorkout } from '../lib/workouts'

export function WorkoutDetail() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const justFinished = !!(useLocation().state as { justFinished?: boolean } | null)?.justFinished
  const exercises = useExerciseMap()
  const data = useLiveQuery(async () => {
    const workout = await db.workouts.get(id)
    if (!workout) return null
    const sets = await db.sets.where({ workoutId: id }).sortBy('at')
    return { workout, sets }
  }, [id])

  const byExercise = useMemo(() => {
    const map = new Map<string, SetEntry[]>()
    for (const s of data?.sets ?? []) map.set(s.exerciseId, [...(map.get(s.exerciseId) ?? []), s])
    return map
  }, [data])

  if (data === undefined) return null
  if (data === null) return <Navigate to="/library" replace />

  const { workout, sets } = data
  if (!workout.endedAt) return <Navigate to="/workout" replace />

  const totals = setsPerMuscle(sets, exercises)
  const worked = MUSCLES.filter((m) => totals[m.id] > 0)

  const remove = async () => {
    if (!window.confirm('Delete this workout and all its sets?')) return
    await deleteWorkout(id)
    navigate('/library', { replace: true })
  }

  return (
    <div className="screen-pad">
      <h1 className="screen-title">{workoutTitle(workout)}</h1>
      <p className="screen-sub">
        {formatDay(workout.startedAt)}, {formatDuration(workout.endedAt - workout.startedAt)}
      </p>

      {justFinished && <Celebration workoutId={id} exercises={exercises} />}
      {sets.length > 0 && <ShareToFeed workout={workout} />}

      {worked.length > 0 && (
        <ul className="session-muscles">
          {worked.map((m) => (
            <li key={m.id}>
              {m.name} <span className="num">{formatSetCount(totals[m.id])}</span>
            </li>
          ))}
        </ul>
      )}

      {[...byExercise.entries()].map(([exerciseId, list]) => {
        const ex = exercises.get(exerciseId)
        return (
          <section key={exerciseId} className="detail-ex">
            <h2>{ex?.name ?? 'Deleted exercise'}</h2>
            <SetList exercise={ex} sets={list} />
          </section>
        )
      })}

      <WorkoutCardio workoutUid={workout.uid} editable />

      <p className="footnote">Tap a set to fix a typo. Long-press to mark it as a warm-up.</p>
      <button type="button" className="text-btn danger" onClick={() => void remove()}>
        Delete workout
      </button>
    </div>
  )
}

/** Shown right after finishing: XP earned, records set and badges unlocked by this workout. */
function Celebration({ workoutId, exercises }: { workoutId: number; exercises: Map<string, Exercise> }) {
  const history = useHistory()
  const now = useNow(60_000)
  const result = useMemo(() => {
    if (!history) return null
    const after = progress({ ...history, exercises, now })
    const before = progress({
      workouts: history.workouts.filter((w) => w.id !== workoutId),
      sets: history.sets.filter((s) => s.workoutId !== workoutId),
      weights: history.weights,
      exercises,
      now,
    })
    const had = new Set(before.badges.filter((b) => b.earned).map((b) => b.id))
    return {
      xp: after.xp - before.xp,
      level: after.level,
      levelUp: after.level > before.level,
      records: after.bests.filter((b) => b.workoutId === workoutId),
      badges: after.badges.filter((b) => b.earned && !had.has(b.id)),
    }
  }, [history, exercises, workoutId, now])
  if (!result) return null

  return (
    <section className="celebration" aria-label="Workout complete">
      <p className="celebration-xp num">+{result.xp} XP</p>
      <p className="celebration-line">{result.levelUp ? `Level up! You’re now level ${result.level}.` : `Workout complete. Level ${result.level}.`}</p>
      {result.records.length > 0 && (
        <ul className="celebration-list">
          {result.records.map((r) => (
            <li key={r.exerciseId}>
              New best: {exercises.get(r.exerciseId)?.name} <span className="num">{formatSet(exercises.get(r.exerciseId), r.weight, r.reps)}</span>
            </li>
          ))}
        </ul>
      )}
      {result.badges.length > 0 && (
        <ul className="celebration-list">
          {result.badges.map((b) => (
            <li key={b.id}>Badge unlocked: {b.name}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
