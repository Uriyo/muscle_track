// Weekly numbers for the Summary tab, charts and the AI coach. Pure functions.

import type { Exercise } from '../data/exercises'
import type { SetEntry } from '../db'
import { endOfWeek, shiftWeek, startOfWeek } from './time'

export interface WeekStats {
  start: number
  workouts: number
  workingSets: number
  /** kg × reps over working sets (timed exercises excluded). */
  volumeKg: number
  /** Monday → Sunday: trained that day? */
  days: boolean[]
}

/** Score used for personal bests: estimated 1RM, or reps/seconds when there's no load. */
export function setScore(ex: Exercise | undefined, weight: number, reps: number): number {
  if (ex?.unit === 'seconds') return reps
  if (weight <= 0) return reps
  return reps <= 1 ? weight : weight * (1 + reps / 30)
}

export function setVolume(ex: Exercise | undefined, s: Pick<SetEntry, 'weight' | 'reps' | 'warmup'>): number {
  if (s.warmup || ex?.unit === 'seconds') return 0
  return s.weight * s.reps
}

export function weekStats(start: number, sets: SetEntry[], exercises: Map<string, Exercise>): WeekStats {
  const end = endOfWeek(start)
  const inWeek = sets.filter((s) => s.at >= start && s.at < end)
  const days = Array<boolean>(7).fill(false)
  for (const s of inWeek) days[(new Date(s.at).getDay() + 6) % 7] = true
  return {
    start,
    workouts: new Set(inWeek.map((s) => s.workoutId)).size,
    workingSets: inWeek.filter((s) => !s.warmup).length,
    volumeKg: Math.round(inWeek.reduce((sum, s) => sum + setVolume(exercises.get(s.exerciseId), s), 0)),
    days,
  }
}

/** The last `count` weeks ending with the week of `now`, oldest first. */
export function recentWeeks(now: number, count: number): number[] {
  const thisWeek = startOfWeek(now)
  return Array.from({ length: count }, (_, i) => shiftWeek(thisWeek, i - count + 1))
}

/** Percent change, or null when there's nothing to compare with. */
export function percentChange(now: number, before: number): number | null {
  if (before <= 0) return null
  return Math.round(((now - before) / before) * 100)
}

export function formatVolume(kg: number): string {
  if (kg >= 100_000) return `${Math.round(kg / 1000)}k`
  if (kg >= 10_000) return `${(kg / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return kg.toLocaleString('en-US')
}
