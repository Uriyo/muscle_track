import { describe, expect, it } from 'vitest'
import { BUILTIN_EXERCISES } from '../data/exercises'
import type { CardioEntry, SetEntry, Workout } from '../db'
import { personalFacts } from './personalFacts'
import { allTimeRecords } from './records'
import { monthWrapped, yearWrapped } from './wrapped'

const exercises = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))
const NOW = new Date(2026, 11, 11, 20).getTime()

/** Workouts on the given dates (y, m, d), each with squats at `kg` and a few curls. */
function history(days: [number, number, number, number][]) {
  const workouts: Workout[] = []
  const sets: SetEntry[] = []
  for (const [y, m, d, kg] of days) {
    const start = new Date(y, m, d, 18).getTime()
    const id = workouts.length + 1
    workouts.push({ id, uid: `w${id}`, startedAt: start, endedAt: start + 60 * 60_000, exerciseIds: ['squat', 'barbell-curl'], dirty: 0, mtime: 0 })
    ;[
      ['squat', kg, 5],
      ['squat', kg, 5],
      ['barbell-curl', 30, 10],
    ].forEach(([ex, w, r], i) => sets.push({ id: sets.length + 1, uid: `s${sets.length + 1}`, workoutId: id, exerciseId: ex as string, weight: w as number, reps: r as number, warmup: false, at: start + (i + 1) * 180_000, dirty: 0, mtime: 0 }))
  }
  return { workouts, sets }
}

const h = history([
  [2025, 10, 3, 80],
  [2026, 2, 2, 90],
  [2026, 2, 4, 92.5],
  [2026, 2, 6, 95],
  [2026, 10, 2, 100],
  [2026, 10, 4, 102.5],
  [2026, 11, 7, 105],
])
const runs: CardioEntry[] = [
  { id: 1, uid: 'c1', type: 'run', at: new Date(2026, 2, 1, 7).getTime(), minutes: 30, distanceKm: 5, dirty: 0, mtime: 0 },
  { id: 2, uid: 'c2', type: 'run', at: new Date(2026, 3, 1, 7).getTime(), minutes: 60, distanceKm: 10, dirty: 0, mtime: 0 },
  { id: 3, uid: 'c3', type: 'run', at: new Date(2026, 4, 1, 7).getTime(), minutes: 25, distanceKm: 5, dirty: 0, mtime: 0 },
]

describe('all-time records', () => {
  const r = allTimeRecords({ ...h, cardio: runs, exercises })

  it('adds up your lifetime', () => {
    expect(r.totals.workouts).toBe(7)
    expect(r.totals.sets).toBe(21)
    expect(r.totals.hours).toBe(7)
    expect(r.since).toBe(new Date(2025, 10, 3, 18, 3).getTime())
  })

  it('keeps your best set on every exercise, most-trained first', () => {
    expect(r.lifts.map((l) => [l.name, l.set])).toEqual([
      ['Barbell curl', '30 × 10'],
      ['Squat', '105 × 5'],
    ])
    expect(r.lifts[1].estMaxKg).toBe(122.5)
  })

  it('finds the biggest week and month, and the longest and fastest runs', () => {
    expect(r.bestWeek?.sets).toBe(9) // 2–6 March: three sessions
    expect(new Date(r.bestMonth!.start).getMonth()).toBe(2)
    expect(r.longestRun?.km).toBe(10)
    expect(r.fastestPace?.secPerKm).toBe(300) // 5 km in 25 min
  })
})

describe('Year in review', () => {
  const y = yearWrapped({ ...h, weights: [], exercises, year: 2026, now: NOW, cardio: runs })

  it('covers the whole year, month by month', () => {
    expect(y.kind).toBe('year')
    expect(y.key).toBe('2026')
    expect(y.name).toBe('2026')
    expect(y.workouts).toBe(6)
    expect(y.months.map((m) => m.workouts)).toEqual([0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 2, 1])
    expect(y.bestMonth).toEqual({ name: 'March', workouts: 3 })
    expect(y.previousName).toBe('2025')
    expect(y.lastMonth?.workouts).toBe(1) // last year, for comparison
    expect(y.calendar).toEqual([])
  })

  it('comes with insights, and months still work as before', () => {
    expect(y.insights.length).toBeGreaterThan(0)
    const m = monthWrapped({ ...h, weights: [], exercises, monthStart: new Date(2026, 10, 1).getTime(), now: NOW })
    expect(m.kind).toBe('month')
    expect(m.key).toBe('2026-11')
    expect(m.previousName).toBe('October')
    expect(m.months).toEqual([])
    expect(m.calendar.length).toBeGreaterThan(28)
  })
})

describe('facts about your own training', () => {
  it('turns your records into short facts, marked as from your log', () => {
    const facts = personalFacts({ ...h, weights: [], cardio: runs, meals: [], exercises, now: NOW })
    expect(facts.map((f) => f.id)).toEqual(expect.arrayContaining(['me:tonnes', 'me:workouts', 'me:best:squat', 'me:run']))
    expect(facts.every((f) => f.source === 'Your Gym Log' && f.text.length <= 200)).toBe(true)
    expect(facts.find((f) => f.id === 'me:best:squat')?.text).toBe('Your best squat set: 105 × 5, on 7 Dec.')
  })

  it('stays quiet until there are a few workouts', () => {
    const few = history([[2026, 11, 7, 100]])
    expect(personalFacts({ ...few, weights: [], cardio: [], meals: [], exercises, now: NOW })).toEqual([])
  })
})
