import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ExerciseCard } from '../components/ExerciseCard'
import { CardioSheet } from '../components/CardioSheet'
import { ExercisePicker } from '../components/ExercisePicker'
import { WorkoutCardio } from '../components/WorkoutCardio'
import { VoiceButton } from '../components/Voice'
import { dayLabel, workoutTitle } from '../data/routines'
import { db, type SetEntry } from '../db'
import { targetFor, useRoutines } from '../lib/routines'
import { useActiveWorkout, useExerciseMap, useNow } from '../hooks/useData'
import { useRestTimer } from '../hooks/useRestTimer'
import { useWakeLock } from '../hooks/useWakeLock'
import { formatClock } from '../lib/time'
import { addExerciseToWorkout, deleteWorkout, finishWorkout, swapExerciseInWorkout } from '../lib/workouts'

export function Workout() {
  const navigate = useNavigate()
  const workout = useActiveWorkout()
  const exercises = useExerciseMap()
  const routines = useRoutines()
  const rest = useRestTimer()
  const sets = useLiveQuery(
    () => (workout ? db.sets.where({ workoutId: workout.id }).sortBy('at') : Promise.resolve([] as SetEntry[])),
    [workout?.id],
  )
  const now = useNow(1000)
  const location = useLocation()
  // Arriving from "Add to workout" on the body map opens that exercise.
  const [focusId, setFocusId] = useState<string | null>(() => (location.state as { focus?: string } | null)?.focus ?? null)
  const [picking, setPicking] = useState(false)
  const [addingCardio, setAddingCardio] = useState(false)
  const [confirmFinish, setConfirmFinish] = useState(false)
  // Set while finishing/discarding, so the "no active workout" redirect doesn't override where we're going.
  const [leaving, setLeaving] = useState(false)

  useWakeLock(!!workout)

  useEffect(() => {
    if (!confirmFinish) return
    const id = window.setTimeout(() => setConfirmFinish(false), 3000)
    return () => window.clearTimeout(id)
  }, [confirmFinish])

  const byExercise = useMemo(() => {
    const map = new Map<string, SetEntry[]>()
    for (const s of sets ?? []) map.set(s.exerciseId, [...(map.get(s.exerciseId) ?? []), s])
    return map
  }, [sets])

  if (workout === undefined || sets === undefined || routines === undefined) return null
  if (workout === null) return leaving ? null : <Navigate to="/" replace />

  // Exercises with sets but missing from the list (shouldn't happen) still show up.
  const ids = [...workout.exerciseIds, ...[...byExercise.keys()].filter((id) => !workout.exerciseIds.includes(id))]
  // Open the exercise you logged last; otherwise the first one with no sets yet.
  const lastLogged = sets.at(-1)?.exerciseId
  const expandedId =
    (focusId && ids.includes(focusId) ? focusId : null) ??
    lastLogged ??
    ids.find((id) => !byExercise.has(id)) ??
    ids[0]

  const title = workoutTitle(workout)
  const plan = routines.find((r) => r.id === workout.routineId)
  const workingSets = sets.filter((s) => !s.warmup).length

  const finish = async () => {
    if (!confirmFinish) {
      setConfirmFinish(true)
      return
    }
    rest.stop()
    setLeaving(true)
    const kept = await finishWorkout(workout.id)
    navigate(kept ? `/history/${workout.id}` : '/', { replace: true, state: { justFinished: kept } })
  }

  const discard = async () => {
    if (!window.confirm('Discard this workout and all its sets?')) return
    rest.stop()
    setLeaving(true)
    await deleteWorkout(workout.id)
    navigate('/', { replace: true })
  }

  return (
    <div className="workout">
      <header className="workout-head">
        <div>
          <h1 className="workout-title">{title}</h1>
          <p className="workout-meta">
            <span className="num">{formatClock((now - workout.startedAt) / 1000)}</span> elapsed, {workingSets}{' '}
            {workingSets === 1 ? 'set' : 'sets'}
          </p>
        </div>
        <div className="head-actions">
          <VoiceButton focusExerciseId={expandedId} />
          <button type="button" className={`finish-btn ${confirmFinish ? 'confirm' : ''}`} onClick={() => void finish()}>
            {confirmFinish ? 'Tap again to finish' : 'Finish'}
          </button>
        </div>
      </header>

      <div className="ex-list">
        {ids.map((id) => {
          const ex = exercises.get(id)
          if (!ex) return null
          const target = targetFor(plan?.items, id)
          // "Pull-ups or lat pulldown": offer the other one, unless it's already in today's list.
          const otherId = target ? (target.exerciseId === id ? target.alt : target.exerciseId) : undefined
          const other = otherId && !ids.includes(otherId) ? exercises.get(otherId) : undefined
          return (
            <ExerciseCard
              key={id}
              workoutId={workout.id}
              exercise={ex}
              sets={byExercise.get(id) ?? []}
              expanded={id === expandedId}
              onExpand={() => setFocusId(id)}
              target={target}
              swap={
                other
                  ? {
                      name: other.name,
                      // Keep the swapped-in exercise open.
                      onSwap: () => {
                        setFocusId(other.id)
                        void swapExerciseInWorkout(workout.id, id, other.id)
                      },
                    }
                  : undefined
              }
            />
          )
        })}
        <WorkoutCardio workoutUid={workout.uid} editable />
        {ids.length === 0 && <p className="empty">Add your first exercise to start logging.</p>}
      </div>

      <div className="workout-foot">
        <div className="workout-foot-row">
          <button type="button" className="secondary-btn block" onClick={() => setPicking(true)}>
            Add exercise
          </button>
          <button type="button" className="secondary-btn block" onClick={() => setAddingCardio(true)}>
            Add cardio or yoga
          </button>
        </div>
        {plan && (
          <Link to={`/routines/${plan.id}`} className="text-btn edit-plan">
            Edit {dayLabel(plan.name)}
          </Link>
        )}
        <button type="button" className="text-btn danger" onClick={() => void discard()}>
          Discard workout
        </button>
      </div>

      {addingCardio && <CardioSheet workoutUid={workout.uid} onClose={() => setAddingCardio(false)} />}
      {picking && (
        <ExercisePicker
          excludeIds={ids}
          onClose={() => setPicking(false)}
          onPick={async (exerciseId) => {
            await addExerciseToWorkout(workout.id, exerciseId)
            setFocusId(exerciseId)
            setPicking(false)
          }}
        />
      )}
    </div>
  )
}
