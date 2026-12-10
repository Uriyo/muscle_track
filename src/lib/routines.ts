import { useLiveQuery } from 'dexie-react-hooks'
import { STARTER_BY_ID, STARTER_ROUTINES, type Routine, type RoutineId, type RoutineItem } from '../data/routines'
import { db } from '../db'
import { recordDeletion, requestSync } from './sync'

export type MyRoutine = Routine & { edited: boolean }

/** Your version of a day: the one you edited, otherwise the starter plan. */
export async function getRoutine(id: RoutineId): Promise<MyRoutine> {
  const starter = STARTER_BY_ID.get(id)!
  const stored = await db.routines.get(id)
  return stored ? { ...starter, items: stored.items, edited: true } : { ...starter, edited: false }
}

/** All days, in rotation order. */
export function useRoutines(): MyRoutine[] | undefined {
  return useLiveQuery(async () => {
    const stored = new Map((await db.routines.toArray()).map((r) => [r.id, r]))
    return STARTER_ROUTINES.map((r) => {
      const s = stored.get(r.id)
      return s ? { ...r, items: s.items, edited: true } : { ...r, edited: false }
    })
  }, [])
}

export async function saveRoutine(id: RoutineId, items: RoutineItem[]): Promise<void> {
  await db.transaction('rw', db.routines, db.deletions, async () => {
    // A reset still waiting to upload would otherwise soft-delete this save in the cloud.
    await db.deletions.filter((d) => d.table === 'routines' && d.key === id).delete()
    await db.routines.put({ id, items, dirty: 1, mtime: Date.now() })
  })
  requestSync()
}

/** Back to the starter plan. */
export async function resetRoutine(id: RoutineId): Promise<void> {
  await db.transaction('rw', db.routines, db.deletions, async () => {
    if (!(await db.routines.get(id))) return
    await recordDeletion('routines', id)
    await db.routines.delete(id)
  })
  requestSync()
}

/** The routine target for an exercise in a workout (also when you swapped to the "or" choice). */
export function targetFor(items: RoutineItem[] | undefined, exerciseId: string): RoutineItem | undefined {
  return items?.find((i) => i.exerciseId === exerciseId) ?? items?.find((i) => i.alt === exerciseId)
}
