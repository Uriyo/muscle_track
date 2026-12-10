// What a feed post shares, built from a workout on this phone. Pure functions (unit-tested).
//
// A post is a copy of these numbers at the moment you share: editing or deleting the workout later doesn't
// change it, and nothing else from your log goes with it. Posts from other people are checked before use.

import { CARDIO_NAME } from '../data/cardio'
import type { Exercise } from '../data/exercises'
import { MUSCLES, REGION_BY_ID, type MuscleId, type RegionId } from '../data/muscles'
import type { CardioEntry, CardioType, SetEntry, Workout } from '../db'
import { formatSet } from './format'
import { personalBests } from './gamify'
import { setScore, setVolume } from './summary'
import { setsPerMuscle, setsPerRegion } from './volume'

export interface PostStats {
  v: 1
  minutes: number
  /** Working sets (warm-ups left out). */
  sets: number
  /** Total kg lifted (weight × reps), when you chose to show weights. */
  volumeKg?: number
  /** In the order you did them; `best` is the top set ("80 × 6", "BW × 12", "12 reps"). */
  exercises: { name: string; sets: number; best?: string }[]
  /** New personal bests set in this workout. `set` is empty when weights are hidden. */
  bests: { name: string; set: string }[]
  /** Sets per muscle and per body part, for the little body map. */
  muscles: Partial<Record<MuscleId, number>>
  regions: Partial<Record<RegionId, number>>
  cardio: { name: string; minutes: number; km?: number }[]
}

const MAX_EXERCISES = 20
const clip = (s: string, n: number) => s.replace(/\s+/g, ' ').trim().slice(0, n)
const round1 = (n: number) => Math.round(n * 10) / 10
const nonZero = <K extends string>(rec: Partial<Record<K, number>>) =>
  Object.fromEntries(Object.entries(rec).filter(([, v]) => (v as number) > 0).map(([k, v]) => [k, round1(v as number)])) as Partial<Record<K, number>>

/** "12 reps", "45 s": a set without its weight. */
function repsOnly(ex: Exercise | undefined, reps: number) {
  return ex?.unit === 'seconds' ? `${reps} s` : `${reps} ${reps === 1 ? 'rep' : 'reps'}`
}

export interface WorkoutInput {
  workout: Pick<Workout, 'id' | 'startedAt' | 'endedAt' | 'exerciseIds'>
  /** This workout's sets. */
  sets: SetEntry[]
  /** Every set you've logged, to tell which of today's sets were personal bests. */
  allSets: SetEntry[]
  cardio: Pick<CardioEntry, 'type' | 'minutes' | 'distanceKm'>[]
  exercises: Map<string, Exercise>
  showWeights: boolean
}

export function buildWorkoutStats({ workout, sets, allSets, cardio, exercises, showWeights }: WorkoutInput): PostStats {
  const working = sets.filter((s) => !s.warmup)
  const order = [...workout.exerciseIds, ...working.map((s) => s.exerciseId)].filter((id, i, all) => all.indexOf(id) === i)
  const list: PostStats['exercises'] = []
  for (const id of order) {
    const mine = working.filter((s) => s.exerciseId === id)
    if (mine.length === 0) continue
    const ex = exercises.get(id)
    const top = mine.reduce((a, b) => (setScore(ex, b.weight, b.reps) > setScore(ex, a.weight, a.reps) ? b : a))
    list.push({ name: clip(ex?.name ?? 'Exercise', 60), sets: mine.length, best: showWeights ? formatSet(ex, top.weight, top.reps) : repsOnly(ex, top.reps) })
  }
  const volume = working.reduce((n, s) => n + setVolume(exercises.get(s.exerciseId), s), 0)
  const bests = personalBests(allSets, exercises)
    .filter((b) => b.workoutId === workout.id)
    .map((b) => {
      const ex = exercises.get(b.exerciseId)
      return { name: clip(ex?.name ?? 'Exercise', 60), set: showWeights ? formatSet(ex, b.weight, b.reps) : '' }
    })
  return {
    v: 1,
    minutes: workout.endedAt ? Math.max(1, Math.round((workout.endedAt - workout.startedAt) / 60_000)) : 0,
    sets: working.length,
    ...(showWeights && volume > 0 ? { volumeKg: Math.round(volume) } : {}),
    exercises: list.slice(0, MAX_EXERCISES),
    bests: bests.slice(0, 10),
    muscles: nonZero(setsPerMuscle(working, exercises)),
    regions: nonZero(setsPerRegion(working, exercises)),
    cardio: cardio.slice(0, 10).map((c) => ({
      name: CARDIO_NAME[c.type as CardioType] ?? 'Activity',
      minutes: Math.round(c.minutes),
      ...(c.distanceKm ? { km: round1(c.distanceKm) } : {}),
    })),
  }
}

const MUSCLE_IDS = new Set<string>(MUSCLES.map((m) => m.id))
const num = (x: unknown, max: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : 0)
const str = (x: unknown, n: number) => (typeof x === 'string' ? clip(x, n) : '')
const arr = (x: unknown, n: number): unknown[] => (Array.isArray(x) ? x.slice(0, n) : [])
const rec = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {})

/** Someone's post stats, checked: anything malformed is dropped rather than shown. */
export function cleanStats(raw: unknown): PostStats {
  const r = rec(raw)
  const keep = <K extends string>(x: unknown, ok: (k: string) => boolean) =>
    Object.fromEntries(Object.entries(rec(x)).filter(([k, v]) => ok(k) && num(v, 500) > 0).map(([k, v]) => [k, num(v, 500)])) as Partial<Record<K, number>>
  const volume = num(r.volumeKg, 10_000_000)
  return {
    v: 1,
    minutes: Math.round(num(r.minutes, 24 * 60)),
    sets: Math.round(num(r.sets, 1000)),
    ...(volume > 0 ? { volumeKg: Math.round(volume) } : {}),
    exercises: arr(r.exercises, MAX_EXERCISES)
      .map((e) => ({ name: str(rec(e).name, 60), sets: Math.round(num(rec(e).sets, 100)), best: str(rec(e).best, 30) || undefined }))
      .filter((e) => e.name),
    bests: arr(r.bests, 10)
      .map((b) => ({ name: str(rec(b).name, 60), set: str(rec(b).set, 30) }))
      .filter((b) => b.name),
    muscles: keep<MuscleId>(r.muscles, (k) => MUSCLE_IDS.has(k)),
    regions: keep<RegionId>(r.regions, (k) => REGION_BY_ID.has(k as RegionId)),
    cardio: arr(r.cardio, 10)
      .map((c) => {
        const km = num(rec(c).km, 1000)
        return { name: str(rec(c).name, 40), minutes: Math.round(num(rec(c).minutes, 24 * 60)), ...(km > 0 ? { km } : {}) }
      })
      .filter((c) => c.name),
  }
}

/** "Morning Push", "Evening Upper A", "Afternoon workout". */
export function autoTitle(startedAt: number, dayName?: string): string {
  const h = new Date(startedAt).getHours()
  const part = h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 21 ? 'Evening' : 'Night'
  return clip(`${part} ${dayName?.trim() || 'workout'}`, 80)
}

/** "Just now", "12 min ago", "3 h ago", "Yesterday", "Monday", "12 Dec", "12 Dec 2025". */
export function timeAgo(at: number, now: number): string {
  const min = Math.floor((now - at) / 60_000)
  if (min < 1) return 'Just now'
  if (min < 60) return `${min} min ago`
  const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0)
  const days = Math.round((startOfDay(now) - startOfDay(at)) / 86_400_000)
  if (days === 0) return `${Math.floor(min / 60)} h ago`
  if (days === 1) return 'Yesterday'
  const d = new Date(at)
  if (days < 7) return d.toLocaleDateString('en-GB', { weekday: 'long' })
  const sameYear = d.getFullYear() === new Date(now).getFullYear()
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** Handles: 3–20 lowercase letters, digits and underscores. */
export const HANDLE_RE = /^[a-z0-9_]{3,20}$/

/** A handle to suggest from a name: "Asha Verma" → "asha_verma". */
export function suggestHandle(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20)
    .replace(/_+$/, '')
  return base.length >= 3 ? base : `${base || 'lifter'}_${Math.floor(100 + Math.random() * 900)}`.slice(0, 20)
}

/** "1.2k", "6,240": compact numbers for counts and volumes. */
export function formatCount(n: number): string {
  if (n >= 100_000) return `${Math.round(n / 1000)}k`
  if (n >= 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return n.toLocaleString('en-GB')
}

/** "1 h 05 min", "45 min". */
export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`
}
