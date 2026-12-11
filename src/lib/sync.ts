// Background sync between this device (IndexedDB) and Supabase.
//
// - Every local write marks its row dirty (or records a deletion) and calls requestSync().
// - Push: upload dirty rows, then soft-delete what was deleted here.
// - Pull: download rows changed since the last pull (server updated_at is the cursor) and
//   apply them, skipping any row that has unsent local changes (this device wins until it pushes).
// - The first account to sign in on a device adopts the data already on it. If a different
//   account signs in later, the device's copy is replaced with that account's data.

import type { Exercise } from '../data/exercises'
import type { RegionId } from '../data/muscles'
import { DAY_NAME_MAX, cleanItems, type RoutineId, type RoutineItem } from '../data/routines'
import { cleanFlowName, cleanSteps, isFlowStyle, type FlowStep } from '../data/yoga'
import {
  db,
  getMeta,
  setMeta,
  type CardioEntry,
  type CardioType,
  type Deletion,
  type MealEntry,
  type SetEntry,
  type StoredFlow,
  type StoredRoutine,
  type WeightEntry,
  type Workout,
} from '../db'
import { publishStreak } from './streakShare'
import { dayKey } from './weight'
import { supabase } from './supabase'

// ---------- Change tracking (called by every write) ----------

let timer: ReturnType<typeof setTimeout> | undefined

/** Sync soon. Several writes in a row are batched into one sync. */
export function requestSync(delayMs = 1500): void {
  if (!supabase) return
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delayMs)
}

/** Remember a local delete so it reaches the cloud. Call inside the deleting transaction. */
export function recordDeletion(table: Deletion['table'], key: string): Promise<number> {
  return db.deletions.add({ table, key } as Deletion)
}

// ---------- Row mapping (pure; unit-tested) ----------

export interface RemoteWorkout {
  id: string
  user_id: string
  started_at: string
  ended_at: string | null
  routine_id: string | null
  routine_name?: string | null
  exercise_ids: string[]
  deleted: boolean
  updated_at?: string
}

export interface RemoteSet {
  id: string
  user_id: string
  workout_id: string
  exercise_id: string
  weight_kg: number | string
  reps: number | string
  warmup: boolean
  logged_at: string
  deleted: boolean
  updated_at?: string
}

export interface RemoteWeight {
  user_id: string
  day: string
  kg: number | string
  deleted: boolean
  updated_at?: string
}

export interface RemoteExercise {
  user_id: string
  id: string
  name: string
  equipment: string
  primary_regions: string[]
  secondary_regions: string[]
  rest_sec: number
  unit: string
  deleted: boolean
  updated_at?: string
}

export interface RemoteRoutine {
  user_id: string
  id: string
  name?: string | null
  position?: number | null
  items: RoutineItem[]
  deleted: boolean
  updated_at?: string
}

export interface RemoteCardio {
  id: string
  user_id: string
  started_at: string
  type: string
  minutes: number | string
  distance_km: number | string | null
  workout_id: string | null
  title?: string | null
  deleted: boolean
  updated_at?: string
}

export interface RemoteFlow {
  id: string
  user_id: string
  name: string
  style: string
  steps: FlowStep[]
  created_at: string
  deleted: boolean
  updated_at?: string
}

export interface RemoteMeal {
  id: string
  user_id: string
  eaten_at: string
  name: string
  protein_g: number | string
  calories: number | null
  source: string
  deleted: boolean
  updated_at?: string
}

const iso = (ms: number) => new Date(ms).toISOString()

export function workoutToRemote(w: Workout, userId: string): RemoteWorkout {
  return {
    id: w.uid,
    user_id: userId,
    started_at: iso(w.startedAt),
    ended_at: w.endedAt ? iso(w.endedAt) : null,
    routine_id: w.routineId ?? null,
    routine_name: w.routineName ?? null,
    exercise_ids: w.exerciseIds,
    deleted: false,
  }
}

export function workoutFromRemote(r: RemoteWorkout): Omit<Workout, 'id'> {
  return {
    uid: r.id,
    startedAt: Date.parse(r.started_at),
    endedAt: r.ended_at ? Date.parse(r.ended_at) : undefined,
    routineId: (r.routine_id ?? undefined) as RoutineId | undefined,
    routineName: cleanName(r.routine_name),
    exerciseIds: r.exercise_ids ?? [],
    dirty: 0,
    mtime: Date.now(),
  }
}

export function setToRemote(s: SetEntry, workoutUid: string, userId: string): RemoteSet {
  return {
    id: s.uid,
    user_id: userId,
    workout_id: workoutUid,
    exercise_id: s.exerciseId,
    weight_kg: s.weight,
    reps: s.reps,
    warmup: s.warmup,
    logged_at: iso(s.at),
    deleted: false,
  }
}

export function setFromRemote(r: RemoteSet, workoutId: number): Omit<SetEntry, 'id'> {
  return {
    uid: r.id,
    workoutId,
    exerciseId: r.exercise_id,
    weight: Number(r.weight_kg),
    reps: Number(r.reps),
    warmup: r.warmup,
    at: Date.parse(r.logged_at),
    dirty: 0,
    mtime: Date.now(),
  }
}

export function weightToRemote(w: WeightEntry, userId: string): RemoteWeight {
  return { user_id: userId, day: w.day, kg: w.kg, deleted: false }
}

export function weightFromRemote(r: RemoteWeight): Omit<WeightEntry, 'id'> {
  return { day: r.day, kg: Number(r.kg), at: r.updated_at ? Date.parse(r.updated_at) : Date.now(), dirty: 0 }
}

export function exerciseToRemote(e: Exercise, userId: string): RemoteExercise {
  return {
    user_id: userId,
    id: e.id,
    name: e.name,
    equipment: e.equipment,
    primary_regions: e.primary,
    secondary_regions: e.secondary,
    rest_sec: e.restSec,
    unit: e.unit,
    deleted: false,
  }
}

export function exerciseFromRemote(r: RemoteExercise): Exercise {
  return {
    id: r.id,
    name: r.name,
    equipment: r.equipment as Exercise['equipment'],
    primary: r.primary_regions as RegionId[],
    secondary: r.secondary_regions as RegionId[],
    restSec: r.rest_sec,
    unit: r.unit as Exercise['unit'],
    custom: true,
    dirty: 0,
  }
}

const cleanName = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, DAY_NAME_MAX) : undefined)

export function routineToRemote(r: StoredRoutine, userId: string): RemoteRoutine {
  return { user_id: userId, id: r.id, name: r.name ?? null, position: r.position ?? null, items: r.items, deleted: false }
}

export function routineFromRemote(r: RemoteRoutine): StoredRoutine {
  const position = Number.isInteger(r.position) ? (r.position as number) : undefined
  const name = cleanName(r.name)
  return { id: r.id as RoutineId, ...(name ? { name } : {}), ...(position !== undefined ? { position } : {}), items: cleanItems(r.items), dirty: 0, mtime: Date.now() }
}

export function cardioToRemote(c: CardioEntry, userId: string): RemoteCardio {
  return {
    id: c.uid,
    user_id: userId,
    started_at: iso(c.at),
    type: c.type,
    minutes: c.minutes,
    distance_km: c.distanceKm ?? null,
    workout_id: c.workoutUid ?? null,
    title: c.title ?? null,
    deleted: false,
  }
}

export function cardioFromRemote(r: RemoteCardio): Omit<CardioEntry, 'id'> {
  return {
    uid: r.id,
    type: r.type as CardioType,
    at: Date.parse(r.started_at),
    minutes: Number(r.minutes),
    ...(r.distance_km !== null ? { distanceKm: Number(r.distance_km) } : {}),
    ...(r.workout_id ? { workoutUid: r.workout_id } : {}),
    ...(r.title ? { title: r.title.slice(0, 60) } : {}),
    dirty: 0,
    mtime: Date.now(),
  }
}

export function flowToRemote(f: StoredFlow, userId: string): RemoteFlow {
  return { id: f.id, user_id: userId, name: f.name, style: f.style, steps: f.steps, created_at: iso(f.createdAt), deleted: false }
}

/** A flow from the cloud, or null if it isn't usable (no name or no steps left after cleaning). */
export function flowFromRemote(r: RemoteFlow): StoredFlow | null {
  const name = cleanFlowName(r.name)
  const steps = cleanSteps(r.steps)
  if (!name || !steps.length) return null
  return { id: r.id, name, style: isFlowStyle(r.style) ? r.style : 'yoga', steps, createdAt: Date.parse(r.created_at) || Date.now(), dirty: 0, mtime: Date.now() }
}

export function mealToRemote(m: MealEntry, userId: string): RemoteMeal {
  return {
    id: m.uid,
    user_id: userId,
    eaten_at: iso(m.at),
    name: m.name,
    protein_g: m.protein,
    calories: m.calories ?? null,
    source: m.source,
    deleted: false,
  }
}

export function mealFromRemote(r: RemoteMeal): Omit<MealEntry, 'id'> {
  const at = Date.parse(r.eaten_at)
  return {
    uid: r.id,
    at,
    day: dayKey(at),
    name: r.name,
    protein: Number(r.protein_g),
    ...(r.calories !== null ? { calories: r.calories } : {}),
    source: r.source as MealEntry['source'],
    dirty: 0,
    mtime: Date.now(),
  }
}

// ---------- Sync state (for the UI) ----------

export interface SyncState {
  status: 'local' | 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error'
  lastSynced?: number
  error?: string
}

let state: SyncState = { status: supabase ? 'signed-out' : 'local' }
const subscribers = new Set<(s: SyncState) => void>()

export function subscribeSync(fn: (s: SyncState) => void): () => void {
  subscribers.add(fn)
  fn(state)
  return () => subscribers.delete(fn)
}

function setState(patch: Partial<SyncState>): void {
  state = { ...state, ...patch }
  for (const fn of subscribers) fn(state)
}

// ---------- Engine ----------

let running: Promise<void> | null = null
let again = false

/** Runs a sync now (or once more after the one in progress). */
export function syncNow(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    try {
      do {
        again = false
        await syncOnce()
      } while (again)
    } finally {
      running = null
    }
  })()
  return running
}

async function syncOnce(): Promise<void> {
  if (!supabase) return
  const { data } = await supabase.auth.getSession()
  const session = data.session
  if (!session) return setState({ status: 'signed-out' })
  if (!navigator.onLine) return setState({ status: 'offline' })

  setState({ status: 'syncing', error: undefined })
  try {
    const userId = session.user.id
    await claimDevice(userId)
    await push(userId)
    await pull()
    // Your streak on the Feed, if you show it there. A failure here isn't a sync failure; the next sync retries.
    await publishStreak(userId).catch(() => {})
    const now = Date.now()
    await setMeta('lastSynced', String(now))
    setState({ status: 'synced', lastSynced: now })
  } catch (e) {
    setState({ status: navigator.onLine ? 'error' : 'offline', error: e instanceof Error ? e.message : String(e) })
  }
}

const SYNCED_TABLES = ['workouts', 'sets', 'body_weights', 'custom_exercises', 'routines', 'cardio_sessions', 'meals', 'yoga_flows'] as const

async function claimDevice(userId: string): Promise<void> {
  const owner = await getMeta('owner')
  if (owner === userId) return
  if (owner) {
    // Another account's copy: replace it with this account's data.
    await db.transaction('rw', [db.workouts, db.sets, db.weights, db.exercises, db.routines, db.cardio, db.meals, db.flows, db.deletions, db.meta], async () => {
      await Promise.all([
        db.workouts.clear(),
        db.sets.clear(),
        db.weights.clear(),
        db.exercises.clear(),
        db.routines.clear(),
        db.cardio.clear(),
        db.meals.clear(),
        db.flows.clear(),
        db.deletions.clear(),
      ])
      await Promise.all(SYNCED_TABLES.map((t) => db.meta.delete(`cursor:${t}`)))
    })
  }
  await setMeta('owner', userId)
}

const CHUNK = 400

function chunks<T>(list: T[], size = CHUNK): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

async function push(userId: string): Promise<void> {
  const sb = supabase!

  // Workouts first: sets reference them.
  for (const batch of chunks(await db.workouts.where('dirty').equals(1).toArray())) {
    const { error } = await sb.from('workouts').upsert(batch.map((w) => workoutToRemote(w, userId)), { onConflict: 'id' })
    if (error) throw error
    const sent = new Map(batch.map((w) => [w.id, w.mtime]))
    await db.workouts
      .where('id')
      .anyOf([...sent.keys()])
      .modify((w) => {
        if (w.mtime === sent.get(w.id)) w.dirty = 0
      })
  }

  for (const batch of chunks(await db.exercises.where('dirty').equals(1).toArray())) {
    const { error } = await sb
      .from('custom_exercises')
      .upsert(batch.map((e) => exerciseToRemote(e, userId)), { onConflict: 'user_id,id' })
    if (error) throw error
    await db.exercises.where('id').anyOf(batch.map((e) => e.id)).modify({ dirty: 0 })
  }

  const dirtySets = await db.sets.where('dirty').equals(1).toArray()
  const parents = await db.workouts.bulkGet([...new Set(dirtySets.map((s) => s.workoutId))])
  const uidOf = new Map(parents.filter((w) => !!w).map((w) => [w!.id, w!.uid]))
  for (const batch of chunks(dirtySets.filter((s) => uidOf.has(s.workoutId)))) {
    const { error } = await sb
      .from('sets')
      .upsert(batch.map((s) => setToRemote(s, uidOf.get(s.workoutId)!, userId)), { onConflict: 'id' })
    if (error) throw error
    const sent = new Map(batch.map((s) => [s.id, s.mtime]))
    await db.sets
      .where('id')
      .anyOf([...sent.keys()])
      .modify((s) => {
        if (s.mtime === sent.get(s.id)) s.dirty = 0
      })
  }

  for (const batch of chunks(await db.weights.where('dirty').equals(1).toArray())) {
    const { error } = await sb.from('body_weights').upsert(batch.map((w) => weightToRemote(w, userId)), { onConflict: 'user_id,day' })
    if (error) throw error
    const sent = new Map(batch.map((w) => [w.id, w.at]))
    await db.weights
      .where('id')
      .anyOf([...sent.keys()])
      .modify((w) => {
        if (w.at === sent.get(w.id)) w.dirty = 0
      })
  }

  for (const batch of chunks(await db.routines.where('dirty').equals(1).toArray())) {
    const { error } = await sb.from('routines').upsert(batch.map((r) => routineToRemote(r, userId)), { onConflict: 'user_id,id' })
    if (error) throw error
    const sent = new Map(batch.map((r) => [r.id, r.mtime]))
    await db.routines
      .where('id')
      .anyOf([...sent.keys()])
      .modify((r) => {
        if (r.mtime === sent.get(r.id)) r.dirty = 0
      })
  }

  for (const batch of chunks(await db.cardio.where('dirty').equals(1).toArray())) {
    const { error } = await sb.from('cardio_sessions').upsert(batch.map((c) => cardioToRemote(c, userId)), { onConflict: 'id' })
    if (error) throw error
    const sent = new Map(batch.map((c) => [c.id, c.mtime]))
    await db.cardio
      .where('id')
      .anyOf([...sent.keys()])
      .modify((c) => {
        if (c.mtime === sent.get(c.id)) c.dirty = 0
      })
  }

  for (const batch of chunks(await db.meals.where('dirty').equals(1).toArray())) {
    const { error } = await sb.from('meals').upsert(batch.map((m) => mealToRemote(m, userId)), { onConflict: 'id' })
    if (error) throw error
    const sent = new Map(batch.map((m) => [m.id, m.mtime]))
    await db.meals
      .where('id')
      .anyOf([...sent.keys()])
      .modify((m) => {
        if (m.mtime === sent.get(m.id)) m.dirty = 0
      })
  }

  for (const batch of chunks(await db.flows.where('dirty').equals(1).toArray())) {
    const { error } = await sb.from('yoga_flows').upsert(batch.map((f) => flowToRemote(f, userId)), { onConflict: 'id' })
    if (error) throw error
    const sent = new Map(batch.map((f) => [f.id, f.mtime]))
    await db.flows
      .where('id')
      .anyOf([...sent.keys()])
      .modify((f) => {
        if (f.mtime === sent.get(f.id)) f.dirty = 0
      })
  }

  const deletions = await db.deletions.toArray()
  for (const table of SYNCED_TABLES) {
    const rows = deletions.filter((d) => d.table === table)
    for (const batch of chunks(rows)) {
      const column = table === 'body_weights' ? 'day' : 'id'
      const { error } = await sb.from(table).update({ deleted: true }).in(column, batch.map((d) => d.key))
      if (error) throw error
      await db.deletions.bulkDelete(batch.map((d) => d.id))
    }
  }
}

const PAGE = 1000
/** Re-read a little before the cursor so a slow concurrent write is never missed (applying twice is harmless). */
const OVERLAP_MS = 10_000

async function pullTable<T extends { updated_at?: string }>(table: (typeof SYNCED_TABLES)[number], apply: (rows: T[]) => Promise<void>) {
  const sb = supabase!
  const cursor = await getMeta(`cursor:${table}`)
  // First page re-reads a short overlap; later pages move strictly forward (every row has its
  // own server timestamp, so strict paging never skips one).
  let since = cursor ? new Date(Math.max(0, Date.parse(cursor) - OVERLAP_MS)).toISOString() : '1970-01-01T00:00:00Z'
  for (;;) {
    const { data, error } = await sb.from(table).select('*').gt('updated_at', since).order('updated_at').limit(PAGE)
    if (error) throw error
    const rows = (data ?? []) as T[]
    if (rows.length) await apply(rows)
    const last = rows.at(-1)?.updated_at
    if (last && (!cursor || Date.parse(last) >= Date.parse(cursor))) await setMeta(`cursor:${table}`, last)
    if (rows.length < PAGE || !last) break
    since = last
  }
}

async function pull(): Promise<void> {
  await pullTable<RemoteWorkout>('workouts', (rows) =>
    db.transaction('rw', db.workouts, db.sets, async () => {
      for (const r of rows) {
        const local = await db.workouts.where('uid').equals(r.id).first()
        if (local?.dirty) continue
        if (r.deleted) {
          if (local) {
            await db.sets.where({ workoutId: local.id }).delete()
            await db.workouts.delete(local.id)
          }
        } else if (local) {
          await db.workouts.update(local.id, workoutFromRemote(r))
        } else {
          await db.workouts.add(workoutFromRemote(r) as Workout)
        }
      }
    }),
  )

  await pullTable<RemoteExercise>('custom_exercises', (rows) =>
    db.transaction('rw', db.exercises, async () => {
      for (const r of rows) {
        const local = await db.exercises.get(r.id)
        if (local?.dirty) continue
        if (r.deleted) await db.exercises.delete(r.id)
        else await db.exercises.put(exerciseFromRemote(r))
      }
    }),
  )

  await pullTable<RemoteSet>('sets', (rows) =>
    db.transaction('rw', db.workouts, db.sets, async () => {
      for (const r of rows) {
        const local = await db.sets.where('uid').equals(r.id).first()
        if (local?.dirty) continue
        if (r.deleted) {
          if (local) await db.sets.delete(local.id)
          continue
        }
        const parent = await db.workouts.where('uid').equals(r.workout_id).first()
        if (!parent) continue
        if (local) await db.sets.update(local.id, setFromRemote(r, parent.id))
        else await db.sets.add(setFromRemote(r, parent.id) as SetEntry)
      }
    }),
  )

  await pullTable<RemoteWeight>('body_weights', (rows) =>
    db.transaction('rw', db.weights, async () => {
      for (const r of rows) {
        const local = await db.weights.where('day').equals(r.day).first()
        if (local?.dirty) continue
        if (r.deleted) {
          if (local) await db.weights.delete(local.id)
        } else if (local) {
          await db.weights.update(local.id, weightFromRemote(r))
        } else {
          await db.weights.add(weightFromRemote(r) as WeightEntry)
        }
      }
    }),
  )

  await pullTable<RemoteRoutine>('routines', (rows) =>
    db.transaction('rw', db.routines, async () => {
      for (const r of rows) {
        const local = await db.routines.get(r.id as RoutineId)
        if (local?.dirty) continue
        if (r.deleted) await db.routines.delete(r.id as RoutineId)
        else await db.routines.put(routineFromRemote(r))
      }
    }),
  )

  await pullTable<RemoteCardio>('cardio_sessions', (rows) =>
    db.transaction('rw', db.cardio, async () => {
      for (const r of rows) {
        const local = await db.cardio.where('uid').equals(r.id).first()
        if (local?.dirty) continue
        if (r.deleted) {
          if (local) await db.cardio.delete(local.id)
        } else if (local) await db.cardio.update(local.id, cardioFromRemote(r))
        else await db.cardio.add(cardioFromRemote(r) as CardioEntry)
      }
    }),
  )

  await pullTable<RemoteMeal>('meals', (rows) =>
    db.transaction('rw', db.meals, async () => {
      for (const r of rows) {
        const local = await db.meals.where('uid').equals(r.id).first()
        if (local?.dirty) continue
        if (r.deleted) {
          if (local) await db.meals.delete(local.id)
        } else if (local) await db.meals.update(local.id, mealFromRemote(r))
        else await db.meals.add(mealFromRemote(r) as MealEntry)
      }
    }),
  )

  await pullTable<RemoteFlow>('yoga_flows', (rows) =>
    db.transaction('rw', db.flows, async () => {
      for (const r of rows) {
        const local = await db.flows.get(r.id)
        if (local?.dirty) continue
        const flow = r.deleted ? null : flowFromRemote(r)
        if (flow) await db.flows.put(flow)
        else if (local) await db.flows.delete(r.id)
      }
    }),
  )
}

// ---------- Triggers ----------

if (typeof window !== 'undefined' && supabase) {
  window.addEventListener('online', () => requestSync(0))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') requestSync(0)
  })
  setInterval(() => {
    if (document.visibilityState === 'visible') requestSync(0)
  }, 120_000)
}
