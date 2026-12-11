// Your weekly streak on the Feed (pure helpers; the syncing lives in streakShare.ts).
//
// While you've chosen to show it, your Feed profile keeps two numbers: how many weeks the streak has run, and
// the Monday of the latest week that counted. A streak is still alive while that week is this week or last week
// (this week isn't over yet), so anyone reading it can tell when it has lapsed without your app being open.

import type { SetEntry } from '../db'
import { streakRun } from './gamify'
import { shiftWeek, startOfWeek } from './time'
import { dayKey } from './weight'

export interface StreakFields {
  streak_weeks: number | null
  /** Local date (YYYY-MM-DD) of the Monday of the latest week that counted. */
  streak_week: string | null
}

export const NO_STREAK: StreakFields = { streak_weeks: null, streak_week: null }

/** Your streak, ready to keep on your Feed profile. */
export function streakFields(sets: Pick<SetEntry, 'at' | 'workoutId'>[], now: number): StreakFields {
  const run = streakRun(sets, now)
  return run.weeks > 0 && run.lastWeek !== null ? { streak_weeks: run.weeks, streak_week: dayKey(run.lastWeek) } : NO_STREAK
}

/** Someone's streak as of `now`, or 0 once a whole week has gone by without them keeping it up. */
export function liveStreak(p: Partial<StreakFields>, now: number): number {
  if (!p.streak_weeks || !p.streak_week) return 0
  const [y, m, d] = p.streak_week.split('-').map(Number)
  if (!y || !m || !d) return 0
  return new Date(y, m - 1, d).getTime() >= shiftWeek(startOfWeek(now), -1) ? p.streak_weeks : 0
}

/** "5-week streak" */
export function streakLabel(weeks: number): string {
  return `${weeks}-week streak`
}
