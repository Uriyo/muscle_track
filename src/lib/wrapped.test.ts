import { describe, expect, it } from 'vitest'
import { BUILTIN_EXERCISES } from '../data/exercises'
import type { SetEntry, WeightEntry, Workout } from '../db'
import { monthKey, monthFromKey, shiftMonth, startOfMonth } from './time'
import { likeLifting, monthWrapped, wrappedMonths } from './wrapped'

const exercises = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))
const at = (y: number, m: number, d: number, h = 7) => new Date(y, m - 1, d, h).getTime()

/** A tiny history builder: one workout per call, with working sets. */
function history() {
  const workouts: Workout[] = []
  const sets: SetEntry[] = []
  const weights: WeightEntry[] = []
  const train = (start: number, list: [string, number, number, number][]) => {
    const id = workouts.length + 1
    let t = start
    for (const [exerciseId, weight, reps, count] of list)
      for (let i = 0; i < count; i++) {
        t += 3 * 60_000
        sets.push({ id: sets.length + 1, uid: `s${sets.length}`, workoutId: id, exerciseId, weight, reps, warmup: false, at: t, dirty: 0, mtime: 0 })
      }
    workouts.push({ id, uid: `w${id}`, startedAt: start, endedAt: start + 60 * 60_000, exerciseIds: [], dirty: 0, mtime: 0 })
  }
  const weigh = (day: string, kg: number) => weights.push({ id: weights.length + 1, day, kg, at: 0, dirty: 0 })
  return { workouts, sets, weights, train, weigh }
}

describe('months', () => {
  it('round-trips month keys and steps across years', () => {
    const dec = startOfMonth(at(2026, 12, 10))
    expect(monthKey(dec)).toBe('2026-12')
    expect(monthFromKey('2026-12')).toBe(dec)
    expect(monthKey(shiftMonth(dec, 1))).toBe('2027-01')
    expect(monthFromKey('2026-13')).toBeUndefined()
    expect(monthFromKey('nope')).toBeUndefined()
  })
})

describe('like lifting', () => {
  it('picks the biggest thing you lifted at least one and a half of', () => {
    expect(likeLifting(23_400)).toBe('4 African elephants')
    expect(likeLifting(9_000)).toBe('1.5 African elephants')
    expect(likeLifting(3_000)).toBe('2 cars')
    expect(likeLifting(300_000)).toBe('2 blue whales')
    expect(likeLifting(50)).toBeNull()
  })
})

describe('monthly wrapped', () => {
  const h = history()
  // November: the bench baseline
  h.train(at(2026, 11, 20), [['bench-press', 55, 8, 3]])
  // December 2026 (the 1st is a Tuesday)
  h.train(at(2026, 12, 7), [['bench-press', 60, 8, 3], ['squat', 80, 5, 4]]) // Mon
  h.train(at(2026, 12, 9), [['deadlift', 100, 5, 3], ['pull-up', 0, 8, 3]]) // Wed
  h.train(at(2026, 12, 10), [['bench-press', 65, 8, 3]]) // Thu
  h.train(at(2026, 12, 11), [['squat', 85, 5, 4]]) // Fri: 3 days in a row
  h.train(at(2026, 12, 14), [['bench-press', 70, 8, 3], ['squat', 90, 5, 4]]) // Mon
  h.train(at(2026, 12, 21, 19), [['pull-up', 0, 10, 3]]) // Mon, evening
  h.weigh('2026-12-01', 72.4)
  h.weigh('2026-12-20', 71.6)
  const now = at(2026, 12, 28, 12)
  const w = monthWrapped({ ...h, exercises, monthStart: startOfMonth(now), now })

  it('counts the month and lays out its calendar', () => {
    expect(w.name).toBe('December')
    expect(w.inProgress).toBe(true)
    expect(w.workouts).toBe(6)
    expect(w.days).toBe(6)
    expect(w.minutes).toBe(6 * 60)
    expect(w.calendar.slice(0, 1)).toEqual([null]) // Monday blank, the 1st is Tuesday
    expect(w.calendar).toHaveLength(1 + 31)
    expect(w.calendar.filter(Boolean)).toHaveLength(6)
    expect(w.calendar[1 + 6]).toBe(true) // the 7th
  })

  it('adds up the work and finds the favourites', () => {
    expect(w.workingSets).toBe(30)
    expect(w.volumeKg).toBe((60 + 65 + 70) * 8 * 3 + (80 + 85 + 90) * 5 * 4 + 100 * 5 * 3)
    expect(w.topExercises[0]).toMatchObject({ id: 'squat', sets: 12 })
    expect(w.topExercises.map((e) => e.id)).toContain('bench-press')
    expect(w.muscles[0].sets).toBeGreaterThan(0)
    expect(w.muscles).toHaveLength(11)
    expect(w.favoriteDay).toEqual({ name: 'Monday', count: 3 })
    expect(w.timeOfDay?.label).toBe('Early bird')
    expect(w.longestRun).toBe(3)
  })

  it('finds personal bests and the biggest jump since the month began', () => {
    // bench beat its November best three times, squat its first December session twice, pull-ups once
    expect(w.prCount).toBe(6)
    expect(w.prs.map((p) => p.name)).toEqual(['Bench press', 'Pull-up', 'Squat'])
    // Bench: 55 × 8 in November → 70 × 8 now is +27% estimated one-rep max (beats pull-ups' 8 → 10 reps, +25%)
    expect(w.biggestGain).toEqual({ name: 'Bench press', from: '70 kg', to: '89 kg', pct: 27, what: 'estimated one-rep max' })
  })

  it('tracks body weight, XP and badges for the month', () => {
    expect(w.weight).toEqual({ from: 72.4, to: 71.6, change: -0.8, entries: 2 })
    expect(w.xp).toBeGreaterThan(0)
    expect(w.badges).toContain('New best')
    expect(w.badges).not.toContain('First rep') // earned in November
    expect(w.lastMonth).toEqual({ workouts: 1, volumeKg: 55 * 8 * 3 })
  })

  it('gives the month a personality with traits', () => {
    expect(w.personality.name).toBeTruthy()
    expect(w.personality.traits).toContain('Monday regular')
    expect(w.personality.traits.length).toBeLessThanOrEqual(3)
  })

  it('a light month is a fresh start, and months are listed newest first', () => {
    const light = monthWrapped({ ...h, exercises, monthStart: startOfMonth(at(2026, 11, 1)), now })
    expect(light.personality.name).toBe('The Fresh Start')
    expect(light.inProgress).toBe(false)
    expect(wrappedMonths(h.workouts).map(monthKey)).toEqual(['2026-12', '2026-11'])
  })
})
