import { describe, expect, it } from 'vitest'
import { streakRun } from './gamify'
import { liveStreak, streakFields } from './streak'
import { shiftWeek, startOfWeek } from './time'
import { dayKey } from './weight'

const NOW = new Date(2026, 11, 10, 18).getTime() // Thu 10 Dec 2026
const WEEK = startOfWeek(NOW)
const at = (weekStart: number, d: number) => weekStart + d * 86_400_000 + 18 * 3_600_000
let workoutId = 1
/** n workouts in the week starting `weekStart`, one set each. */
const week = (weekStart: number, n: number) => Array.from({ length: n }, (_, i) => ({ workoutId: workoutId++, at: at(weekStart, i) }))

describe('streak on the feed', () => {
  it('counts this week once it has 3 workouts, and remembers that week', () => {
    const sets = [...week(shiftWeek(WEEK, -2), 3), ...week(shiftWeek(WEEK, -1), 4), ...week(WEEK, 3)]
    expect(streakRun(sets, NOW)).toEqual({ weeks: 3, lastWeek: WEEK })
    expect(streakFields(sets, NOW)).toEqual({ streak_weeks: 3, streak_week: dayKey(WEEK) })
  })

  it('keeps last week’s streak alive while this week is still going', () => {
    const sets = [...week(shiftWeek(WEEK, -2), 3), ...week(shiftWeek(WEEK, -1), 3), ...week(WEEK, 1)]
    expect(streakFields(sets, NOW)).toEqual({ streak_weeks: 2, streak_week: dayKey(shiftWeek(WEEK, -1)) })
  })

  it('has nothing to share without a streak', () => {
    expect(streakFields([...week(shiftWeek(WEEK, -1), 2), ...week(WEEK, 2)], NOW)).toEqual({ streak_weeks: null, streak_week: null })
    expect(streakFields([], NOW)).toEqual({ streak_weeks: null, streak_week: null })
  })

  it('shows a streak while its latest week is this week or last week, then hides it', () => {
    const p = (weeksAgo: number) => ({ streak_weeks: 6, streak_week: dayKey(shiftWeek(WEEK, -weeksAgo)) })
    expect(liveStreak(p(0), NOW)).toBe(6)
    expect(liveStreak(p(1), NOW)).toBe(6)
    expect(liveStreak(p(2), NOW)).toBe(0)
    // Read on the Monday after: last week's streak still stands until that week ends too.
    const nextMonday = shiftWeek(WEEK, 1) + 9 * 3_600_000
    expect(liveStreak(p(0), nextMonday)).toBe(6)
    expect(liveStreak(p(1), nextMonday)).toBe(0)
  })

  it('shows nothing for people who don’t share a streak, or for bad data', () => {
    expect(liveStreak({}, NOW)).toBe(0)
    expect(liveStreak({ streak_weeks: null, streak_week: null }, NOW)).toBe(0)
    expect(liveStreak({ streak_weeks: 4, streak_week: 'soon' }, NOW)).toBe(0)
  })
})
