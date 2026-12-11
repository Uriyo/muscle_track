import Dexie, { type EntityTable } from 'dexie'
import type { Exercise } from './data/exercises'
import type { RoutineId, RoutineItem } from './data/routines'
import type { FlowStep } from './data/yoga'

/** 1 = changed on this device and not uploaded yet. (IndexedDB can't index booleans.) */
export type Dirty = 0 | 1

/**
 * Random v4 UUID. crypto.randomUUID only exists on HTTPS and localhost, so a phone opening the dev server at
 * http://<computer-ip>:5173 builds one from getRandomValues, which works everywhere.
 */
export function newUid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export interface Workout {
  id: number
  /** Stable id shared with the cloud copy. */
  uid: string
  startedAt: number
  endedAt?: number
  routineId?: RoutineId
  /** The day's name when the workout started, so history keeps it after you rename or delete the day. */
  routineName?: string
  /** Exercises on the workout screen, in order (including ones with no sets yet). */
  exerciseIds: string[]
  dirty: Dirty
  /** Last local change, used to tell whether a row changed while it was uploading. */
  mtime: number
}

export interface SetEntry {
  id: number
  uid: string
  workoutId: number
  exerciseId: string
  /** kg. For bodyweight exercises this is added weight. */
  weight: number
  /** Reps, or seconds for timed exercises. */
  reps: number
  warmup: boolean
  at: number
  dirty: Dirty
  mtime: number
}

export interface WeightEntry {
  id: number
  /** Local calendar day, YYYY-MM-DD. One entry per day. */
  day: string
  kg: number
  /** When it was logged or last changed. */
  at: number
  dirty: Dirty
}

export type CardioType =
  | 'walk'
  | 'run'
  | 'cycle'
  | 'row'
  | 'elliptical'
  | 'stairs'
  | 'swim'
  | 'hike'
  | 'skipping'
  | 'hiit'
  | 'badminton'
  | 'cricket'
  | 'football'
  | 'tennis'
  | 'table-tennis'
  | 'basketball'
  | 'volleyball'
  | 'yoga'
  | 'dance'
  | 'other'
  | 'hatha'
  | 'vinyasa'
  | 'power-yoga'
  | 'yin'
  | 'ashtanga'
  | 'hot-yoga'
  | 'stretching'
  | 'mobility'
  | 'pilates'
  | 'breathwork'

export interface CardioEntry {
  id: number
  uid: string
  type: CardioType
  /** When it started. */
  at: number
  minutes: number
  distanceKm?: number
  /** The workout it was part of (a treadmill finisher), by its shared id. */
  workoutUid?: string
  /** A yoga flow it came from ("Sun Salutation A"). */
  title?: string
  dirty: Dirty
  mtime: number
}

export interface MealEntry {
  id: number
  uid: string
  at: number
  /** Local calendar day, YYYY-MM-DD. */
  day: string
  name: string
  protein: number
  calories?: number
  source: 'photo' | 'quick' | 'manual'
  dirty: Dirty
  mtime: number
}

/**
 * A day of your plan. Nothing is stored until you change your plan; from then on every day is stored with its
 * name and position (supabase/functions/_shared/plan.ts). Rows from the first version have no name.
 */
export interface StoredRoutine {
  id: RoutineId
  name?: string
  position?: number
  items: RoutineItem[]
  dirty: Dirty
  mtime: number
}

/** A yoga flow you made (Library → Yoga). Built-in flows live in code. */
export interface StoredFlow {
  /** Shared id (a UUID). */
  id: string
  name: string
  /** What it's logged as. */
  style: CardioType
  steps: FlowStep[]
  createdAt: number
  dirty: Dirty
  mtime: number
}

/** A local delete waiting to be uploaded (the cloud keeps a soft-deleted row). */
export interface Deletion {
  id: number
  table: 'workouts' | 'sets' | 'body_weights' | 'custom_exercises' | 'routines' | 'cardio_sessions' | 'meals' | 'yoga_flows'
  key: string
}

export interface Meta {
  key: string
  value: string
}

export const db = new Dexie('gym-log') as Dexie & {
  /** Only exercises you create. Built-in ones live in code. */
  exercises: EntityTable<Exercise, 'id'>
  workouts: EntityTable<Workout, 'id'>
  sets: EntityTable<SetEntry, 'id'>
  weights: EntityTable<WeightEntry, 'id'>
  routines: EntityTable<StoredRoutine, 'id'>
  cardio: EntityTable<CardioEntry, 'id'>
  meals: EntityTable<MealEntry, 'id'>
  flows: EntityTable<StoredFlow, 'id'>
  deletions: EntityTable<Deletion, 'id'>
  meta: EntityTable<Meta, 'key'>
}

db.version(1).stores({
  exercises: 'id, name',
  workouts: '++id, startedAt',
  sets: '++id, workoutId, exerciseId, at, [exerciseId+at]',
})

// v2: body weight log.
db.version(2).stores({
  weights: '++id, &day',
})

// v3: cloud sync. Every row gets a shared id and an "unsynced" flag; existing rows are
// marked unsynced so they upload the first time you sign in.
db.version(3)
  .stores({
    exercises: 'id, name, dirty',
    workouts: '++id, startedAt, &uid, dirty',
    sets: '++id, workoutId, exerciseId, at, [exerciseId+at], &uid, dirty',
    weights: '++id, &day, dirty',
    deletions: '++id',
    meta: 'key',
  })
  .upgrade(async (tx) => {
    const now = Date.now()
    await tx
      .table('workouts')
      .toCollection()
      .modify((w) => Object.assign(w, { uid: newUid(), dirty: 1, mtime: now }))
    await tx
      .table('sets')
      .toCollection()
      .modify((s) => Object.assign(s, { uid: newUid(), dirty: 1, mtime: now }))
    await tx.table('weights').toCollection().modify((w) => Object.assign(w, { dirty: 1 }))
    await tx.table('exercises').toCollection().modify((e) => Object.assign(e, { dirty: 1 }))
  })

// v4: training days you've edited.
db.version(4).stores({
  routines: 'id, dirty',
})

// v5: cardio sessions and meals.
db.version(5).stores({
  cardio: '++id, &uid, at, workoutUid, dirty',
  meals: '++id, &uid, at, day, dirty',
})

// v6: your own yoga flows.
db.version(6).stores({
  flows: 'id, dirty',
})

export async function getMeta(key: string): Promise<string | undefined> {
  return (await db.meta.get(key))?.value
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value })
}

// Ask the browser not to clear this data when storage runs low.
if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {})
}
