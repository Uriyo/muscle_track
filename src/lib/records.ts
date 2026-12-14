// All-time records: lifetime totals, your best set on every exercise, and your biggest weeks, months and runs.
// Pure functions over the whole history.

import type { Exercise } from '../data/exercises'
import { GROUP_OF } from '../data/cardio'
import type { CardioEntry, SetEntry, Workout } from '../db'
import { likeLifting } from './compare'
import { setScore, setVolume } from './summary'
import { shiftWeek, startOfMonth, startOfWeek } from './time'

const MAX_SESSION_MIN = 180

export interface LiftRecord {
  exerciseId: string
  name: string
  /** "100 × 6", "12 reps", "90 s" */
  set: string
  /** Estimated one-rep max in kg, for weighted lifts. */
  estMaxKg: number | null
  at: number
  /** Sessions it's been done in (most-trained first). */
  sessions: number
}

export interface Records {
  since: number | null
  totals: { workouts: number; sets: number; tonnes: number; hours: number; like: string | null }
  lifts: LiftRecord[]
  bestWeek: { start: number; sets: number } | null
  bestMonth: { start: number; workouts: number } | null
  heaviestSession: { at: number; kg: number } | null
  longestSession: { at: number; minutes: number } | null
  longestStreak: number
  longestRun: { at: number; km: number } | null
  fastestPace: { at: number; secPerKm: number; km: number } | null
  mostActiveWeek: { start: number; minutes: number } | null
  yoga: { minutes: number; sessions: number; bestWeek: { start: number; minutes: number } | null } | null
}

function setText(ex: Exercise | undefined, weight: number, reps: number): string {
  if (ex?.unit === 'seconds') return weight > 0 ? `${weight} kg for ${reps} s` : `${reps} s`
  return weight > 0 ? `${Math.round(weight * 10) / 10} × ${reps}` : `${reps} reps`
}

function maxBy<T>(list: T[], value: (t: T) => number): T | null {
  let best: T | null = null
  let bestV = -Infinity
  for (const t of list) {
    const v = value(t)
    if (v > bestV) {
      best = t
      bestV = v
    }
  }
  return best
}

export function allTimeRecords({ workouts, sets, cardio, exercises }: { workouts: Workout[]; sets: SetEntry[]; cardio: CardioEntry[]; exercises: Map<string, Exercise> }): Records {
  const working = sets.filter((s) => !s.warmup)
  const finished = workouts.filter((w) => w.endedAt && working.some((s) => s.workoutId === w.id))
  const minutes = (w: Workout) => Math.min((w.endedAt! - w.startedAt) / 60_000, MAX_SESSION_MIN)
  const volume = (list: SetEntry[]) => list.reduce((n, s) => n + setVolume(exercises.get(s.exerciseId), s), 0)
  const totalKg = volume(working)

  // Best set per exercise
  const byExercise = new Map<string, { best: SetEntry; score: number; workouts: Set<number> }>()
  for (const s of working) {
    const ex = exercises.get(s.exerciseId)
    const score = setScore(ex, s.weight, s.reps)
    const cur = byExercise.get(s.exerciseId)
    if (!cur) byExercise.set(s.exerciseId, { best: s, score, workouts: new Set([s.workoutId]) })
    else {
      cur.workouts.add(s.workoutId)
      if (score > cur.score) {
        cur.best = s
        cur.score = score
      }
    }
  }
  const lifts: LiftRecord[] = [...byExercise]
    .map(([id, r]) => {
      const ex = exercises.get(id)
      const weighted = ex?.unit !== 'seconds' && r.best.weight > 0
      return {
        exerciseId: id,
        name: ex?.name ?? id,
        set: setText(ex, r.best.weight, r.best.reps),
        estMaxKg: weighted && r.best.reps > 1 ? Math.round(r.score * 10) / 10 : null,
        at: r.best.at,
        sessions: r.workouts.size,
      }
    })
    .sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name))

  // Weeks and months
  const perWeek = new Map<number, SetEntry[]>()
  for (const s of working) perWeek.set(startOfWeek(s.at), [...(perWeek.get(startOfWeek(s.at)) ?? []), s])
  const bestWeekEntry = maxBy([...perWeek], ([, list]) => list.length)
  const perMonth = new Map<number, number>()
  for (const w of finished) perMonth.set(startOfMonth(w.startedAt), (perMonth.get(startOfMonth(w.startedAt)) ?? 0) + 1)
  const bestMonthEntry = maxBy([...perMonth], ([, n]) => n)

  // Sessions
  const sessionKg = finished.map((w) => ({ at: w.startedAt, kg: Math.round(volume(working.filter((s) => s.workoutId === w.id))) }))
  const heaviest = maxBy(sessionKg, (s) => s.kg)
  const longest = maxBy(finished, minutes)

  // Longest streak of weeks with 3+ workouts
  let longestStreak = 0
  if (working.length) {
    const workoutsPerWeek = new Map<number, Set<number>>()
    for (const s of working) workoutsPerWeek.set(startOfWeek(s.at), (workoutsPerWeek.get(startOfWeek(s.at)) ?? new Set()).add(s.workoutId))
    const first = Math.min(...workoutsPerWeek.keys())
    const last = Math.max(...workoutsPerWeek.keys())
    let run = 0
    for (let w = first; w <= last; w = shiftWeek(w, 1)) {
      run = (workoutsPerWeek.get(w)?.size ?? 0) >= 3 ? run + 1 : 0
      longestStreak = Math.max(longestStreak, run)
    }
  }

  // Cardio and yoga
  const isYoga = (c: CardioEntry) => GROUP_OF[c.type] === 'yoga'
  const active = cardio.filter((c) => !isYoga(c))
  const runs = cardio.filter((c) => c.type === 'run' && (c.distanceKm ?? 0) > 0)
  const longestRun = maxBy(runs, (c) => c.distanceKm!)
  const fastest = maxBy(
    runs.filter((c) => c.distanceKm! >= 3),
    (c) => -(c.minutes * 60) / c.distanceKm!,
  )
  const weekMinutes = (list: CardioEntry[]) => {
    const m = new Map<number, number>()
    for (const c of list) m.set(startOfWeek(c.at), (m.get(startOfWeek(c.at)) ?? 0) + c.minutes)
    return maxBy([...m], ([, n]) => n)
  }
  const activeWeek = weekMinutes(active)
  const yogaList = cardio.filter(isYoga)
  const yogaWeek = weekMinutes(yogaList)

  const tonnes = Math.round(totalKg / 100) / 10
  return {
    since: working.length ? Math.min(...working.map((s) => s.at)) : null,
    totals: {
      workouts: finished.length,
      sets: working.length,
      tonnes,
      hours: Math.round(finished.reduce((n, w) => n + minutes(w), 0) / 60),
      like: likeLifting(totalKg),
    },
    lifts,
    bestWeek: bestWeekEntry ? { start: bestWeekEntry[0], sets: bestWeekEntry[1].length } : null,
    bestMonth: bestMonthEntry ? { start: bestMonthEntry[0], workouts: bestMonthEntry[1] } : null,
    heaviestSession: heaviest && heaviest.kg > 0 ? heaviest : null,
    longestSession: longest ? { at: longest.startedAt, minutes: Math.round(minutes(longest)) } : null,
    longestStreak,
    longestRun: longestRun ? { at: longestRun.at, km: longestRun.distanceKm! } : null,
    fastestPace: fastest ? { at: fastest.at, secPerKm: Math.round((fastest.minutes * 60) / fastest.distanceKm!), km: fastest.distanceKm! } : null,
    mostActiveWeek: activeWeek ? { start: activeWeek[0], minutes: Math.round(activeWeek[1]) } : null,
    yoga: yogaList.length
      ? {
          minutes: Math.round(yogaList.reduce((n, c) => n + c.minutes, 0)),
          sessions: yogaList.length,
          bestWeek: yogaWeek ? { start: yogaWeek[0], minutes: Math.round(yogaWeek[1]) } : null,
        }
      : null,
  }
}
