// Planning the set a notification button logs, and making sure it can only be logged once.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: null, googleSignInEnabled: async () => false }))

const { db } = await import('../db')
const { startWorkout, logSet, finishWorkout } = await import('./workouts')
const { planNextSet, logPlannedSet } = await import('./nextSet')

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
})

describe('next set', () => {
  it('plans the next set from the routine target and the sets so far', async () => {
    const w = await startWorkout('pull') // deadlift 3 × 5 first
    const first = await planNextSet(w, 'deadlift')
    expect(first).toMatchObject({ workoutId: w, exerciseId: 'deadlift', weight: 20, reps: 5, warmup: false, name: 'Deadlift', set: '20 × 5' })
    expect(first!.restSec).toBe(180)
    await logSet(w, 'deadlift', { weight: 100, reps: 5, warmup: false })
    expect(await planNextSet(w, 'deadlift')).toMatchObject({ weight: 100, reps: 5, set: '100 × 5' })
  })

  it('offers nothing once the target sets are done, or after the workout ends', async () => {
    const w = await startWorkout('pull')
    for (let i = 0; i < 3; i++) await logSet(w, 'deadlift', { weight: 100, reps: 5, warmup: false })
    expect(await planNextSet(w, 'deadlift')).toBeNull()
    expect(await planNextSet(w, 'pull-up')).not.toBeNull()
    await finishWorkout(w)
    expect(await planNextSet(w, 'pull-up')).toBeNull()
  })

  it('logs a planned set exactly once, and not into a finished workout', async () => {
    const w = await startWorkout('push')
    const next = (await planNextSet(w, 'bench-press'))!
    expect(await logPlannedSet(next)).toBe('logged')
    expect(await logPlannedSet(next)).toBe('already') // second tap, or a late message after a background save
    const sets = await db.sets.where({ workoutId: w }).toArray()
    expect(sets).toHaveLength(1)
    expect(sets[0]).toMatchObject({ uid: next.token, weight: next.weight, reps: next.reps, dirty: 1 })

    const after = (await planNextSet(w, 'bench-press'))!
    await finishWorkout(w)
    expect(await logPlannedSet(after)).toBe('gone')
    expect(await db.sets.where({ workoutId: w }).count()).toBe(1)
  })
})
