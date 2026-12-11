// Cardio and sport: walks, runs, rides, badminton, cricket, football… logged on their own or as part of a workout.

import { useLiveQuery } from 'dexie-react-hooks'
import { db, newUid, type CardioEntry, type CardioType } from '../db'
import { CARDIO_GROUPS, CARDIO_NAME, CARDIO_TYPES, GROUP_OF, type CardioGroup } from '../data/cardio'

export { CARDIO_NAME, CARDIO_TYPES }
import { recordDeletion, requestSync } from './sync'
import { endOfWeek } from './time'

export interface NewCardio {
  type: CardioType
  minutes: number
  distanceKm?: number
  at?: number
  workoutUid?: string
  /** The yoga flow it came from. */
  title?: string
}

export async function logCardio(c: NewCardio): Promise<number> {
  const id = await db.cardio.add({
    uid: newUid(),
    type: c.type,
    at: c.at ?? Date.now(),
    minutes: c.minutes,
    ...(c.distanceKm ? { distanceKm: c.distanceKm } : {}),
    ...(c.workoutUid ? { workoutUid: c.workoutUid } : {}),
    ...(c.title ? { title: c.title.slice(0, 60) } : {}),
    dirty: 1,
    mtime: Date.now(),
  })
  requestSync()
  return id
}

export async function deleteCardio(id: number): Promise<void> {
  await db.transaction('rw', db.cardio, db.deletions, async () => {
    const c = await db.cardio.get(id)
    if (c) await recordDeletion('cardio_sessions', c.uid)
    await db.cardio.delete(id)
  })
  requestSync()
}

/** Every session, newest first. */
export function useCardio(): CardioEntry[] | undefined {
  return useLiveQuery(() => db.cardio.orderBy('at').reverse().toArray(), [])
}

/** Sessions logged as part of one workout. */
export function useWorkoutCardio(workoutUid: string | undefined): CardioEntry[] | undefined {
  return useLiveQuery(
    () => (workoutUid ? db.cardio.where('workoutUid').equals(workoutUid).sortBy('at') : Promise.resolve([] as CardioEntry[])),
    [workoutUid],
  )
}

export interface CardioTotals {
  sessions: number
  minutes: number
  km: number
}

/** Totals for sessions starting in [from, to), for the given groups (default: cardio and sport, not yoga). */
export function cardioTotals(list: CardioEntry[], from: number, to: number, groups: CardioGroup[] = CARDIO_GROUPS): CardioTotals {
  const inRange = list.filter((c) => c.at >= from && c.at < to && groups.includes(GROUP_OF[c.type] ?? 'sport'))
  return {
    sessions: inRange.length,
    minutes: Math.round(inRange.reduce((n, c) => n + c.minutes, 0)),
    km: Math.round(inRange.reduce((n, c) => n + (c.distanceKm ?? 0), 0) * 10) / 10,
  }
}

export const weekCardio = (list: CardioEntry[], weekStart: number, groups: CardioGroup[] = CARDIO_GROUPS) =>
  cardioTotals(list, weekStart, endOfWeek(weekStart), groups)

/** "1 h 5 min" / "45 min" */
export function formatMinutes(min: number): string {
  const m = Math.round(min)
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`
}

/** "5:21 /km" pace for runs and walks with a distance. */
export function pace(minutes: number, km?: number): string | null {
  if (!km || km <= 0) return null
  const perKm = minutes / km
  const m = Math.floor(perKm)
  const s = Math.round((perKm - m) * 60)
  return s === 60 ? `${m + 1}:00 /km` : `${m}:${String(s).padStart(2, '0')} /km`
}
