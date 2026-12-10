// The set you'd log next, planned when a rest starts, so the "Rest over" notification can offer a
// "Log 60 × 8" button. Logging it again is harmless: the plan's token becomes the set's id.

import { BUILTIN_EXERCISES, type Exercise } from '../data/exercises'
import { isRoutineId } from '../data/routines'
import { db, newUid } from '../db'
import { formatSet } from './format'
import { getRoutine, targetFor } from './routines'
import { firstTimeDefaults, suggestNextSet } from './suggest'
import { logSet, previousSessionSets } from './workouts'

export interface NextSet {
  /** Becomes the logged set's id, so the same plan can only ever be logged once. */
  token: string
  workoutId: number
  exerciseId: string
  weight: number
  reps: number
  warmup: boolean
  /** "Bench press" */
  name: string
  /** "60 × 8" */
  set: string
  /** Rest to start after logging it. */
  restSec: number
}

export async function exerciseById(id: string): Promise<Exercise | undefined> {
  return BUILTIN_EXERCISES.find((e) => e.id === id) ?? (await db.exercises.get(id))
}

/** What comes next for this exercise, or null when today's target is done or the workout has ended. */
export async function planNextSet(workoutId: number, exerciseId: string): Promise<NextSet | null> {
  const [ex, workout] = await Promise.all([exerciseById(exerciseId), db.workouts.get(workoutId)])
  if (!ex || !workout || workout.endedAt) return null
  const sets = await db.sets.where({ workoutId }).filter((s) => s.exerciseId === exerciseId).sortBy('at')
  const target = isRoutineId(workout.routineId) ? targetFor((await getRoutine(workout.routineId)).items, exerciseId) : undefined
  if (target && sets.filter((s) => !s.warmup).length >= target.sets) return null
  const previous = await previousSessionSets(exerciseId, workoutId)
  const v = suggestNextSet(sets, previous?.sets ?? [], firstTimeDefaults(ex, target?.reps))
  return {
    token: newUid(),
    workoutId,
    exerciseId,
    weight: v.weight,
    reps: v.reps,
    warmup: v.warmup,
    name: ex.name,
    set: `${v.warmup ? 'warm-up ' : ''}${formatSet(ex, v.weight, v.reps)}`,
    restSec: v.warmup ? 60 : ex.restSec,
  }
}

/**
 * Logs a planned set. 'already' means it was logged before (e.g. by the service worker while the app
 * slept); the row is re-saved so open screens notice it. 'gone' means the workout has ended.
 */
export async function logPlannedSet(next: NextSet): Promise<'logged' | 'already' | 'gone'> {
  const existing = await db.sets.where('uid').equals(next.token).first()
  if (existing) {
    await db.sets.put(existing)
    return 'already'
  }
  const workout = await db.workouts.get(next.workoutId)
  if (!workout || workout.endedAt) return 'gone'
  await logSet(next.workoutId, next.exerciseId, { weight: next.weight, reps: next.reps, warmup: next.warmup }, next.token)
  return 'logged'
}
