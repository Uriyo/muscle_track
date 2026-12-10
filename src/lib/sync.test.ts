// Sync engine against an in-memory stand-in for Supabase (same filters the app uses).
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
const server = {
  user: 'user-a' as string | null,
  clock: 0,
  tables: { workouts: [] as Row[], sets: [] as Row[], custom_exercises: [] as Row[], body_weights: [] as Row[], routines: [] as Row[], cardio_sessions: [] as Row[], meals: [] as Row[] } as Record<string, Row[]>,
}
const stamp = () => new Date(Date.UTC(2026, 0, 1) + ++server.clock).toISOString()
const keyCols: Record<string, string[]> = {
  workouts: ['id'],
  sets: ['id'],
  custom_exercises: ['user_id', 'id'],
  body_weights: ['user_id', 'day'],
  routines: ['user_id', 'id'],
  cardio_sessions: ['id'],
  meals: ['id'],
}
const sameKey = (table: string, a: Row, b: Row) => keyCols[table].every((c) => a[c] === b[c])
const ok = <T,>(data?: T) => Promise.resolve({ data, error: null })

const fake = {
  auth: { getSession: () => Promise.resolve({ data: { session: server.user ? { user: { id: server.user } } : null } }) },
  from(table: string) {
    const rows = server.tables[table]
    return {
      upsert(incoming: Row[]) {
        for (const r of incoming) {
          if (r.user_id !== server.user) throw new Error('RLS: wrong user')
          const existing = rows.find((x) => sameKey(table, x, r))
          if (existing) Object.assign(existing, r, { updated_at: stamp() })
          else rows.push({ ...r, updated_at: stamp() })
        }
        return ok()
      },
      update(patch: Row) {
        return {
          in(col: string, keys: unknown[]) {
            for (const r of rows) if (r.user_id === server.user && keys.includes(r[col])) Object.assign(r, patch, { updated_at: stamp() })
            return ok()
          },
        }
      },
      select() {
        return {
          gt: (col: string, since: string) => ({
            order: () => ({
              limit: (n: number) =>
                ok(
                  rows
                    .filter((r) => r.user_id === server.user && (r[col] as string) > since)
                    .sort((a, b) => ((a[col] as string) < (b[col] as string) ? -1 : 1))
                    .slice(0, n)
                    .map((r) => ({ ...r })),
                ),
            }),
          }),
        }
      },
    }
  },
}

vi.mock('./supabase', () => ({ supabase: fake, googleSignInEnabled: async () => true }))
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true })

const { db, newUid } = await import('../db')
const { syncNow } = await import('./sync')
const { startWorkout, logSet, deleteSet, finishWorkout, deleteWorkout, swapExerciseInWorkout } = await import('./workouts')
const { workoutTitle } = await import('../data/routines')
const { saveRoutine, getRoutine, getPlan, renameDay, addDay, moveDay, deleteDay, applyTemplate } = await import('./routines')
const { logCardio, deleteCardio } = await import('./cardio')
const { addMeal, deleteMeal } = await import('./food')
const { saveWeight } = await import('./weightLog')

/** A fresh install: empty local database, same signed-in user. */
async function newDevice() {
  db.close()
  await db.delete()
  await db.open()
}

async function logSampleWorkout() {
  const w = await startWorkout('push')
  await logSet(w, 'bench-press', { weight: 60, reps: 8, warmup: false })
  await logSet(w, 'bench-press', { weight: 62.5, reps: 6, warmup: false })
  await logSet(w, 'lateral-raise', { weight: 10, reps: 12, warmup: true })
  await finishWorkout(w)
  return w
}

beforeEach(async () => {
  server.user = 'user-a'
  server.clock = 0
  for (const t of Object.keys(server.tables)) server.tables[t] = []
  await newDevice()
})

describe('sync', () => {
  it('uploads workouts, sets, weights and custom exercises with the right links', async () => {
    const w = await logSampleWorkout()
    await saveWeight('2026-12-10', 72.4)
    await db.exercises.add({
      id: 'custom-y-raise',
      name: 'Cable Y-raise',
      equipment: 'cable',
      primary: ['shoulders.side'],
      secondary: [],
      restSec: 90,
      unit: 'reps',
      custom: true,
      dirty: 1,
    })
    await syncNow()

    const workout = await db.workouts.get(w)
    expect(server.tables.workouts).toHaveLength(1)
    expect(server.tables.workouts[0]).toMatchObject({ id: workout!.uid, user_id: 'user-a', routine_id: 'push', deleted: false })
    expect(server.tables.sets).toHaveLength(3)
    expect(server.tables.sets.every((s) => s.workout_id === workout!.uid)).toBe(true)
    expect(server.tables.body_weights).toEqual([expect.objectContaining({ day: '2026-12-10', kg: 72.4 })])
    expect(server.tables.custom_exercises[0]).toMatchObject({ id: 'custom-y-raise', primary_regions: ['shoulders.side'] })
    // Everything is marked as sent.
    expect(await db.sets.where('dirty').equals(1).count()).toBe(0)
    expect(await db.workouts.where('dirty').equals(1).count()).toBe(0)
  })

  it('rebuilds the same data on a new phone', async () => {
    await logSampleWorkout()
    await saveWeight('2026-12-10', 72.4)
    await syncNow()
    const before = (await db.sets.toArray()).map(({ uid, exerciseId, weight, reps, warmup, at }) => ({ uid, exerciseId, weight, reps, warmup, at }))

    await newDevice()
    await syncNow()
    const after = (await db.sets.toArray()).map(({ uid, exerciseId, weight, reps, warmup, at }) => ({ uid, exerciseId, weight, reps, warmup, at }))
    expect(after.sort((a, b) => a.at - b.at)).toEqual(before.sort((a, b) => a.at - b.at))
    const [w] = await db.workouts.toArray()
    expect(w.endedAt).toBeDefined()
    expect(await db.sets.where({ workoutId: w.id }).count()).toBe(3) // sets point at the local workout id
    expect((await db.weights.toArray())[0]).toMatchObject({ day: '2026-12-10', kg: 72.4, dirty: 0 })
  })

  it('sends deletes to the cloud and applies them on other phones', async () => {
    const w = await logSampleWorkout()
    await syncNow()
    const [first] = await db.sets.where({ workoutId: w }).sortBy('at')
    await deleteSet(first.id)
    await syncNow()
    expect(server.tables.sets.find((s) => s.id === first.uid)?.deleted).toBe(true)
    expect(await db.deletions.count()).toBe(0)

    // A phone that never saw the set doesn't create it.
    await newDevice()
    await syncNow()
    expect(await db.sets.count()).toBe(2)

    // A whole workout deleted elsewhere disappears here on the next pull.
    for (const r of server.tables.workouts) Object.assign(r, { deleted: true, updated_at: stamp() })
    for (const r of server.tables.sets) Object.assign(r, { deleted: true, updated_at: stamp() })
    await syncNow()
    expect(await db.workouts.count()).toBe(0)
    expect(await db.sets.count()).toBe(0)
  })

  it('keeps unsent local edits when the cloud has an older copy', async () => {
    await saveWeight('2026-12-10', 72.4)
    await syncNow()
    // Another phone changed it in the cloud…
    Object.assign(server.tables.body_weights[0], { kg: 71.0, updated_at: stamp() })
    // …while this phone changed it offline and hasn't pushed yet.
    await saveWeight('2026-12-10', 73.0)
    await syncNow() // push first, then pull
    expect((await db.weights.toArray())[0].kg).toBe(73)
    expect(server.tables.body_weights[0].kg).toBe(73)
  })

  it('a deleted-then-relogged day stays logged', async () => {
    await saveWeight('2026-12-10', 72.4)
    await syncNow()
    const [entry] = await db.weights.toArray()
    const { deleteWeight } = await import('./weightLog')
    await deleteWeight(entry.id)
    await saveWeight('2026-12-10', 72.0)
    await syncNow()
    expect(server.tables.body_weights[0]).toMatchObject({ kg: 72, deleted: false })
  })

  it('replaces this phone’s data when a different account signs in', async () => {
    await logSampleWorkout()
    await syncNow()
    server.user = 'user-b'
    await syncNow()
    expect(await db.workouts.count()).toBe(0)
    expect(await db.sets.count()).toBe(0)
    expect(server.tables.workouts.every((w) => w.user_id === 'user-a')).toBe(true)
  })

  it('downloads more than one page of rows', async () => {
    const w = await startWorkout('legs')
    await db.transaction('rw', db.sets, async () => {
      for (let i = 0; i < 2300; i++) {
        await db.sets.add({
          uid: crypto.randomUUID(),
          workoutId: w,
          exerciseId: 'squat',
          weight: 100,
          reps: 5,
          warmup: false,
          at: Date.now() + i,
          dirty: 1,
          mtime: 1,
        })
      }
    })
    await syncNow()
    expect(server.tables.sets).toHaveLength(2300)
    await newDevice()
    await syncNow()
    expect(await db.sets.count()).toBe(2300)
  })

  it('does nothing while signed out', async () => {
    server.user = null
    await logSampleWorkout()
    await syncNow()
    expect(server.tables.sets).toHaveLength(0)
    expect(await db.sets.where('dirty').equals(1).count()).toBe(3)
  })

  it('still makes valid ids on plain http, where crypto.randomUUID is missing', async () => {
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true })
    try {
      const ids = new Set(Array.from({ length: 500 }, newUid))
      expect(ids.size).toBe(500)
      for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
      // And the app works end to end without it.
      await logSampleWorkout()
      await syncNow()
      expect(server.tables.sets).toHaveLength(3)
    } finally {
      Reflect.deleteProperty(crypto, 'randomUUID')
    }
    expect(typeof crypto.randomUUID).toBe('function')
  })

  it('syncs your split: edits, names, order, new and deleted days', async () => {
    const mine = [
      { exerciseId: 'dips', sets: 5, reps: [6, 10] as const },
      { exerciseId: 'bench-press', sets: 3, reps: [5, 5] as const },
    ]
    // Before any change nothing is stored: the starter plan is used.
    expect((await getPlan()).map((d) => [d.id, d.stored])).toEqual([
      ['push', false],
      ['pull', false],
      ['legs', false],
      ['upper', false],
    ])
    await saveRoutine('push', mine)
    await syncNow()
    // The first change stores every day with its name and place.
    expect([...server.tables.routines].sort((x, y) => Number(x.position) - Number(y.position)).map((r) => [r.id, r.name, r.position, r.deleted])).toEqual([
      ['push', 'Push', 0, false],
      ['pull', 'Pull', 1, false],
      ['legs', 'Legs', 2, false],
      ['upper', 'Upper', 3, false],
    ])
    expect(server.tables.routines.find((r) => r.id === 'push')!.items).toEqual(mine)
    expect(await db.routines.where('dirty').equals(1).count()).toBe(0)

    await renameDay('push', '  Chest   & tris ')
    const arms = await addDay()
    await renameDay(arms, 'Arms')
    await moveDay(arms, -1)
    await deleteDay('legs')
    await syncNow()
    const live = server.tables.routines.filter((r) => !r.deleted)
    expect(live.sort((x, y) => Number(x.position) - Number(y.position)).map((r) => r.name)).toEqual(['Chest & tris', 'Pull', 'Arms', 'Upper'])
    expect(server.tables.routines.find((r) => r.id === 'legs')!.deleted).toBe(true)

    // A new phone gets the same plan.
    await newDevice()
    await syncNow()
    expect((await getPlan()).map((d) => d.name)).toEqual(['Chest & tris', 'Pull', 'Arms', 'Upper'])
    expect((await getRoutine('push'))!.items).toEqual(mine)
    await expect(deleteDay('push').then(() => deleteDay('pull')).then(() => deleteDay(arms)).then(() => deleteDay('upper'))).rejects.toThrow(/at least one day/)
    expect(await getPlan()).toHaveLength(1)
  })

  it('templates replace your days; a day deleted and brought back before syncing stays', async () => {
    const { PLAN_TEMPLATES } = await import('../data/plans')
    const tpl = (id: string) => PLAN_TEMPLATES.find((t) => t.id === id)!
    await saveRoutine('legs', [{ exerciseId: 'squat', sets: 5, reps: [5, 5] }])
    await syncNow()
    await applyTemplate(tpl('upper-lower'))
    expect((await getPlan()).map((d) => d.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    await applyTemplate(tpl('ppl-upper'))
    await syncNow()
    expect(server.tables.routines.filter((r) => !r.deleted).map((r) => r.id).sort()).toEqual(['legs', 'pull', 'push', 'upper'])
    expect(server.tables.routines.find((r) => r.id === 'legs')).toMatchObject({ deleted: false, name: 'Legs', position: 2 })
    expect(server.tables.routines.find((r) => r.id === 'legs')!.items).toHaveLength(6)
    expect(server.tables.routines.find((r) => r.id === 'upper-a')).toBeUndefined()
  })

  it('a plan from the first version (only edited days stored) still shows every day', async () => {
    server.tables.routines.push({ user_id: 'user-a', id: 'pull', items: [{ exerciseId: 'lat-pulldown', sets: 3, reps: [10, 12] }], deleted: false, updated_at: new Date().toISOString() })
    await newDevice()
    await syncNow()
    const plan = await getPlan()
    expect(plan.map((d) => [d.name, d.items.length])).toEqual([
      ['Push', 6],
      ['Pull', 1],
      ['Legs', 6],
      ['Upper', 7],
    ])
    // The next change stores the whole plan, keeping that edit.
    await renameDay('upper', 'Upper body')
    expect((await getPlan()).map((d) => [d.name, d.items.length])).toEqual([
      ['Push', 6],
      ['Pull', 1],
      ['Legs', 6],
      ['Upper body', 7],
    ])
  })

  it('starts each day from your current plan, and swaps the "or" exercise in place', async () => {
    const upper = await db.workouts.get(await startWorkout('upper'))
    expect(upper!.exerciseIds).toEqual([
      'incline-bench-press',
      'chest-supported-row',
      'db-shoulder-press',
      'straight-arm-pulldown',
      'cable-fly',
      'incline-db-curl',
      'dips',
    ])
    await swapExerciseInWorkout(upper!.id, 'dips', 'close-grip-bench')
    expect((await db.workouts.get(upper!.id))!.exerciseIds.at(-1)).toBe('close-grip-bench')
    await deleteWorkout(upper!.id)

    await saveRoutine('pull', [{ exerciseId: 'lat-pulldown', sets: 3, reps: [10, 12] }])
    const pull = await db.workouts.get(await startWorkout('pull'))
    expect(pull!.exerciseIds).toEqual(['lat-pulldown'])
    expect(pull).toMatchObject({ routineId: 'pull', routineName: 'Pull' })

    // The workout keeps its day's name after a rename, and the name syncs.
    await renameDay('pull', 'Back & biceps')
    expect(workoutTitle((await db.workouts.get(pull!.id))!)).toBe('Pull')
    await syncNow()
    expect(server.tables.workouts.find((w) => w.id === pull!.uid)).toMatchObject({ routine_id: 'pull', routine_name: 'Pull' })
    await newDevice()
    await syncNow()
    expect(await db.workouts.toArray()).toEqual([expect.objectContaining({ routineId: 'pull', routineName: 'Pull' })])
  })

  it('syncs cardio and meals, including deletes', async () => {
    const w = await logSampleWorkout()
    const workout = await db.workouts.get(w)
    await logCardio({ type: 'run', minutes: 25, distanceKm: 4.2, workoutUid: workout!.uid })
    const walk = await logCardio({ type: 'walk', minutes: 40 })
    await addMeal({ name: 'Chicken fried rice', protein: 18, calories: 400, source: 'photo' })
    const shake = await addMeal({ name: 'Protein shake', protein: 25, source: 'quick' })
    await syncNow()
    expect(server.tables.cardio_sessions).toHaveLength(2)
    expect(server.tables.cardio_sessions.find((c) => c.type === 'run')).toMatchObject({ minutes: 25, distance_km: 4.2, workout_id: workout!.uid })
    expect(server.tables.meals.map((m) => m.protein_g).sort()).toEqual([18, 25])

    await deleteCardio(walk)
    await deleteMeal(shake)
    await syncNow()
    expect(server.tables.cardio_sessions.find((c) => c.type === 'walk')?.deleted).toBe(true)

    await newDevice()
    await syncNow()
    const cardio = await db.cardio.toArray()
    expect(cardio).toEqual([expect.objectContaining({ type: 'run', minutes: 25, distanceKm: 4.2, workoutUid: workout!.uid, dirty: 0 })])
    const meals = await db.meals.toArray()
    expect(meals).toEqual([expect.objectContaining({ name: 'Chicken fried rice', protein: 18, calories: 400, source: 'photo' })])
    expect(meals[0].day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('a workout with only cardio is kept; deleting a workout deletes its cardio', async () => {
    const w = await startWorkout()
    const uid = (await db.workouts.get(w))!.uid
    await logCardio({ type: 'run', minutes: 30, workoutUid: uid })
    expect(await finishWorkout(w)).toBe(true)
    await syncNow()
    await deleteWorkout(w)
    expect(await db.cardio.count()).toBe(0)
    await syncNow()
    expect(server.tables.cardio_sessions[0].deleted).toBe(true)
    expect(server.tables.workouts[0].deleted).toBe(true)
  })

  it('a discarded empty workout leaves no trace in the cloud', async () => {
    const w = await startWorkout('pull')
    await syncNow()
    expect(server.tables.workouts).toHaveLength(1)
    await deleteWorkout(w)
    await syncNow()
    expect(server.tables.workouts[0].deleted).toBe(true)
  })
})
