// Your training split: an ordered list of days (Push, Pull, Legs, Upper to start with). You can change
// everything: add, rename, reorder and delete days, start from a template (Upper/Lower, Full body, Bro split…),
// and set each day's exercises, sets and reps (Library → Plan). The plan syncs with your account.

/** A day's id: "push", "upper-a", "day-x7k2q9"… (lowercase letters, digits, dashes). */
export type RoutineId = string

export interface RoutineItem {
  exerciseId: string
  sets: number
  /** Rep range, low to high (equal for a fixed number). Seconds for timed exercises. */
  reps: readonly [number, number]
  /** "Pull-ups or lat pulldown": the other choice, offered as a swap during the workout. */
  alt?: string
}

export interface Routine {
  id: RoutineId
  name: string
  items: RoutineItem[]
}

const item = (exerciseId: string, sets: number, low: number, high = low, alt?: string): RoutineItem => ({
  exerciseId,
  sets,
  reps: [low, high],
  ...(alt ? { alt } : {}),
})

/** The starter plan: push, pull, legs, then an upper-body day. */
export const STARTER_ROUTINES: Routine[] = [
  {
    id: 'push',
    name: 'Push',
    items: [
      item('bench-press', 4, 6, 8),
      item('seated-overhead-press', 3, 8, 10),
      item('incline-db-press', 3, 10, 12),
      item('lateral-raise', 3, 15),
      item('triceps-pushdown', 3, 12),
      item('overhead-triceps-extension', 2, 12, 15),
    ],
  },
  {
    id: 'pull',
    name: 'Pull',
    items: [
      item('deadlift', 3, 5),
      item('pull-up', 3, 8, 12, 'lat-pulldown'),
      item('barbell-row', 3, 8, 10),
      item('face-pull', 3, 15),
      item('barbell-curl', 3, 8, 12),
      item('hammer-curl', 2, 12),
    ],
  },
  {
    id: 'legs',
    name: 'Legs',
    items: [
      item('squat', 4, 6, 8),
      item('romanian-deadlift', 3, 8, 10),
      item('leg-press', 3, 10, 12),
      item('leg-curl', 3, 12),
      item('standing-calf-raise', 4, 15),
      item('hanging-leg-raise', 3, 12),
    ],
  },
  {
    id: 'upper',
    name: 'Upper',
    items: [
      item('incline-bench-press', 4, 8, 10),
      item('chest-supported-row', 3, 10, 12),
      item('db-shoulder-press', 3, 10, 12),
      item('straight-arm-pulldown', 3, 12, 15),
      item('cable-fly', 3, 12, 15),
      item('incline-db-curl', 3, 10, 12),
      item('dips', 3, 10, 10, 'close-grip-bench'),
    ],
  },
]

export const STARTER_BY_ID = new Map(STARTER_ROUTINES.map((r) => [r.id, r]))

export const isDayId = (x: unknown): x is RoutineId => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x)

/** A fresh id for a day you add. */
export const newDayId = () => `day-${Math.random().toString(36).slice(2, 8)}`

/** What a workout is called: the name of its day when it started (kept even if you rename the day later). */
export function workoutTitle(w: { routineId?: string; routineName?: string }): string {
  return w.routineName ?? (w.routineId ? STARTER_BY_ID.get(w.routineId)?.name : undefined) ?? 'Workout'
}

export { dayLabel } from '../../supabase/functions/_shared/plan.ts'

/** Longest name for a day. */
export const DAY_NAME_MAX = 30
/** Most days a plan can have. */
export const MAX_DAYS = 10

/** Defaults for an exercise you add to a day yourself. */
export const NEW_ITEM_TARGET = { reps: { sets: 3, reps: [8, 12] as const }, seconds: { sets: 3, reps: [30, 45] as const } }

/** "4 × 6–8", "3 × 15", "3 × 30–45 s". */
export function formatTarget(t: Pick<RoutineItem, 'sets' | 'reps'>, unit: 'reps' | 'seconds' = 'reps'): string {
  const [lo, hi] = t.reps
  const range = lo === hi ? `${lo}` : `${lo}–${hi}`
  return `${t.sets} × ${range}${unit === 'seconds' ? ' s' : ''}`
}

/** Keeps only well-formed items (rows from the cloud are checked before use). */
export function cleanItems(raw: unknown): RoutineItem[] {
  if (!Array.isArray(raw)) return []
  const out: RoutineItem[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const { exerciseId, sets, reps, alt } = r as Record<string, unknown>
    if (typeof exerciseId !== 'string' || !exerciseId) continue
    const s = Math.round(Number(sets))
    const [lo, hi] = Array.isArray(reps) ? reps.map(Number) : [NaN, NaN]
    if (!(s >= 1 && s <= 20) || !(lo > 0) || !(hi >= lo) || hi > 600) continue
    if (out.some((i) => i.exerciseId === exerciseId)) continue
    out.push({ exerciseId, sets: s, reps: [lo, hi], ...(typeof alt === 'string' && alt ? { alt } : {}) })
  }
  return out
}
