import { useLiveQuery } from 'dexie-react-hooks'
import { db, type WeightEntry } from '../db'
import { recordDeletion, requestSync } from './sync'

/** Saves the weight for a day, replacing that day's entry if there is one. */
export async function saveWeight(day: string, kg: number): Promise<void> {
  await db.transaction('rw', db.weights, db.deletions, async () => {
    // Re-logging a day you deleted: drop the pending delete so it can't remove this entry.
    await db.deletions.filter((d) => d.table === 'body_weights' && d.key === day).delete()
    const existing = await db.weights.where('day').equals(day).first()
    if (existing) await db.weights.update(existing.id, { kg, at: Date.now(), dirty: 1 })
    else await db.weights.add({ day, kg, at: Date.now(), dirty: 1 })
  })
  requestSync()
}

export async function deleteWeight(id: number): Promise<void> {
  await db.transaction('rw', db.weights, db.deletions, async () => {
    const w = await db.weights.get(id)
    if (w) await recordDeletion('body_weights', w.day)
    await db.weights.delete(id)
  })
  requestSync()
}

/** Every weigh-in, oldest first. `undefined` while loading. */
export function useWeights(): WeightEntry[] | undefined {
  return useLiveQuery(() => db.weights.orderBy('day').toArray(), [])
}
