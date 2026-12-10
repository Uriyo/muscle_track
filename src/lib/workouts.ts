import Dexie from 'dexie'
import { db, newUid, type SetEntry, type Workout } from '../db'
import { dayAfter } from '../../supabase/functions/_shared/plan.ts'
import type { RoutineId } from '../data/routines'
import { getPlan, getRoutine } from './routines'
import type { SetValues } from './suggest'
import { recordDeletion, requestSync } from './sync'

const changed = () => ({ dirty: 1 as const, mtime: Date.now() })

export async function getActiveWorkout(): Promise<Workout | undefined> {
  const latest = await db.workouts.orderBy('startedAt').last()
  return latest && !latest.endedAt ? latest : undefined
}

export async function lastFinishedRoutine(): Promise<RoutineId | undefined> {
  const w = await db.workouts
    .orderBy('startedAt')
    .reverse()
    .filter((w) => !!w.endedAt && !!w.routineId)
    .first()
  return w?.routineId
}

/** Starts a workout with your current plan for that day (Library → Plan). */
export async function startWorkout(routineId?: RoutineId): Promise<number> {
  const active = await getActiveWorkout()
  if (active) return active.id

  const day = routineId ? await getRoutine(routineId) : undefined
  const exerciseIds = day ? day.items.map((i) => i.exerciseId) : []

  const id = await db.workouts.add({
    uid: newUid(),
    startedAt: Date.now(),
    ...(day ? { routineId: day.id, routineName: day.name } : {}),
    exerciseIds,
    ...changed(),
  })
  requestSync()
  return id
}

/** Resumes the workout in progress, or starts the next day in your rotation. */
export async function startNextWorkout(): Promise<number> {
  const active = await getActiveWorkout()
  if (active) return active.id
  return startWorkout(dayAfter(await getPlan(), await lastFinishedRoutine())?.id)
}

/** Finishes the workout. An empty one (no sets, no cardio) is discarded instead. Returns false if discarded. */
export async function finishWorkout(workoutId: number): Promise<boolean> {
  const w = await db.workouts.get(workoutId)
  const count = (await db.sets.where({ workoutId }).count()) + (w ? await db.cardio.where('workoutUid').equals(w.uid).count() : 0)
  if (count === 0) {
    await deleteWorkout(workoutId)
    return false
  }
  await db.workouts.update(workoutId, { endedAt: Date.now(), ...changed() })
  requestSync(0)
  return true
}

/** Deletes a workout with its sets and the cardio done as part of it. */
export async function deleteWorkout(workoutId: number): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets, db.cardio, db.deletions], async () => {
    const w = await db.workouts.get(workoutId)
    const sets = await db.sets.where({ workoutId }).toArray()
    for (const s of sets) await recordDeletion('sets', s.uid)
    await db.sets.bulkDelete(sets.map((s) => s.id))
    const cardio = w ? await db.cardio.where('workoutUid').equals(w.uid).toArray() : []
    for (const c of cardio) await recordDeletion('cardio_sessions', c.uid)
    await db.cardio.bulkDelete(cardio.map((c) => c.id))
    if (w) await recordDeletion('workouts', w.uid)
    await db.workouts.delete(workoutId)
  })
  requestSync()
}

export async function addExerciseToWorkout(workoutId: number, exerciseId: string): Promise<void> {
  const w = await db.workouts.get(workoutId)
  if (!w || w.exerciseIds.includes(exerciseId)) return
  await db.workouts.update(workoutId, { exerciseIds: [...w.exerciseIds, exerciseId], ...changed() })
  requestSync()
}

/** Swap an exercise for its "or" choice (e.g. pull-ups for lat pulldowns), keeping its place in the list. */
export async function swapExerciseInWorkout(workoutId: number, fromId: string, toId: string): Promise<void> {
  const w = await db.workouts.get(workoutId)
  if (!w || !w.exerciseIds.includes(fromId)) return
  const exerciseIds = w.exerciseIds.includes(toId)
    ? w.exerciseIds.filter((id) => id !== fromId)
    : w.exerciseIds.map((id) => (id === fromId ? toId : id))
  await db.workouts.update(workoutId, { exerciseIds, ...changed() })
  requestSync()
}

export async function removeExerciseFromWorkout(workoutId: number, exerciseId: string): Promise<void> {
  await db.transaction('rw', db.workouts, db.sets, db.deletions, async () => {
    const w = await db.workouts.get(workoutId)
    if (!w) return
    const sets = await db.sets.where({ workoutId }).filter((s) => s.exerciseId === exerciseId).toArray()
    for (const s of sets) await recordDeletion('sets', s.uid)
    await db.sets.bulkDelete(sets.map((s) => s.id))
    await db.workouts.update(workoutId, { exerciseIds: w.exerciseIds.filter((id) => id !== exerciseId), ...changed() })
  })
  requestSync()
}

/** `uid` lets a caller fix the set's id in advance (a notification's planned set), so it's logged once. */
export async function logSet(workoutId: number, exerciseId: string, v: SetValues, uid = newUid()): Promise<number> {
  const id = await db.sets.add({
    uid,
    workoutId,
    exerciseId,
    weight: v.weight,
    reps: v.reps,
    warmup: v.warmup,
    at: Date.now(),
    ...changed(),
  })
  requestSync()
  return id
}

export async function updateSet(id: number, v: SetValues): Promise<void> {
  await db.sets.update(id, { weight: v.weight, reps: v.reps, warmup: v.warmup, ...changed() })
  requestSync()
}

export async function deleteSet(id: number): Promise<void> {
  await db.transaction('rw', db.sets, db.deletions, async () => {
    const s = await db.sets.get(id)
    if (s) await recordDeletion('sets', s.uid)
    await db.sets.delete(id)
  })
  requestSync()
}

/** Sets from the most recent other workout that included this exercise, in the order you did them. */
export async function previousSessionSets(
  exerciseId: string,
  excludeWorkoutId: number,
): Promise<{ sets: SetEntry[]; at: number } | null> {
  const latest = await db.sets
    .where('[exerciseId+at]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .filter((s) => s.workoutId !== excludeWorkoutId)
    .first()
  if (!latest) return null
  const sets = await db.sets
    .where({ workoutId: latest.workoutId })
    .filter((s) => s.exerciseId === exerciseId)
    .sortBy('at')
  return { sets, at: latest.at }
}

export function setsBetween(from: number, to: number): Promise<SetEntry[]> {
  return db.sets.where('at').between(from, to, true, false).toArray()
}

/** Exercise ids you've logged recently, most recent first. */
export async function recentExerciseIds(days = 60): Promise<string[]> {
  const since = Date.now() - days * 24 * 60 * 60 * 1000
  const sets = await db.sets.where('at').aboveOrEqual(since).reverse().toArray()
  return [...new Set(sets.map((s) => s.exerciseId))]
}
