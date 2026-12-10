import { describe, expect, it } from 'vitest'
import { BUILTIN_EXERCISES } from '../data/exercises'
import type { SetEntry, Workout } from '../db'
import { levelFor, levelThreshold, personalBests, progress, weakSpot, weeklyQuests, weeklyStreak } from './gamify'
import { setScore, weekStats } from './summary'
import { shiftWeek, startOfWeek } from './time'

const exercises = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))
const NOW = new Date(2026, 11, 10, 18).getTime() // Thu 10 Dec 2026
const WEEK = startOfWeek(NOW)
let nextId = 1

function set(workoutId: number, exerciseId: string, weight: number, reps: number, at: number, warmup = false): SetEntry {
  return { id: nextId++, uid: `s${nextId}`, workoutId, exerciseId, weight, reps, warmup, at, dirty: 0, mtime: 0 }
}
const day = (weekStart: number, d: number, h = 18) => weekStart + d * 86_400_000 + h * 3_600_000

describe('levels', () => {
  it('get further apart as you climb', () => {
    expect([1, 2, 3, 4, 5].map(levelThreshold)).toEqual([0, 250, 750, 1500, 2500])
    expect(levelFor(0)).toEqual({ level: 1, from: 0, to: 250 })
    expect(levelFor(800).level).toBe(3)
  })
})

describe('personal bests', () => {
  it('first session is the baseline; later sessions that beat it are records', () => {
    const sets = [
      set(1, 'bench-press', 60, 8, day(WEEK, -14)),
      set(1, 'bench-press', 62.5, 8, day(WEEK, -14) + 60_000), // same session: not a record
      set(2, 'bench-press', 62.5, 8, day(WEEK, -7)), // ties: not a record
      set(3, 'bench-press', 65, 8, day(WEEK, 0)),
      set(3, 'bench-press', 67.5, 6, day(WEEK, 0) + 60_000), // one record per exercise per workout
    ]
    const prs = personalBests(sets, exercises)
    expect(prs).toHaveLength(1)
    expect(prs[0]).toMatchObject({ workoutId: 3, exerciseId: 'bench-press' })
    expect(prs[0].score).toBeCloseTo(setScore(exercises.get('bench-press'), 65, 8))
  })

  it('uses reps for bodyweight work and seconds for holds', () => {
    expect(setScore(exercises.get('pull-up'), 0, 10)).toBe(10)
    expect(setScore(exercises.get('plank'), 0, 60)).toBe(60)
    expect(setScore(exercises.get('squat'), 100, 1)).toBe(100)
  })
})

describe('weekly streak', () => {
  const threeWorkouts = (weekStart: number, base: number) =>
    [0, 2, 4].map((d, i) => set(base + i, 'squat', 100, 5, day(weekStart, d)))

  it('counts weeks in a row with 3+ workouts, and this week stays alive until it ends', () => {
    const sets = [...threeWorkouts(shiftWeek(WEEK, -1), 10), ...threeWorkouts(shiftWeek(WEEK, -2), 20), set(30, 'squat', 100, 5, day(WEEK, 1))]
    expect(weeklyStreak(sets, NOW)).toBe(2)
    expect(weeklyStreak([...sets, ...threeWorkouts(WEEK, 40)], NOW)).toBe(3)
  })

  it('breaks on a short week', () => {
    const sets = [...threeWorkouts(shiftWeek(WEEK, -1), 10), ...threeWorkouts(shiftWeek(WEEK, -3), 20)]
    expect(weeklyStreak(sets, NOW)).toBe(1)
  })
})

describe('weekly quests', () => {
  it('starts new users on rear delts, the part people forget', () => {
    expect(weakSpot([], exercises, WEEK)).toBe('shoulders.rear')
  })

  it('targets your least-trained part and tracks progress', () => {
    // Four weeks of push-only training: no pulling at all.
    const prior = [1, 2, 3, 4].flatMap((w) =>
      ['bench-press', 'incline-db-press', 'dips', 'lateral-raise', 'overhead-triceps-extension', 'squat'].map((id) =>
        set(100 + w, id, 50, 8, day(shiftWeek(WEEK, -w), 1)),
      ),
    )
    const spot = weakSpot(prior, exercises, WEEK)
    expect(spot.startsWith('chest') || spot.startsWith('shoulders.front')).toBe(false)
    const quests = weeklyQuests([...prior, set(200, 'bench-press', 60, 8, day(WEEK, 0))], exercises, WEEK)
    expect(quests.map((q) => q.id.split('-')[0])).toEqual(['train', 'all', 'weak'])
    expect(quests[0]).toMatchObject({ value: 1, target: 3, done: false })
  })
})

describe('progress', () => {
  it('adds up XP and earns badges from history alone', () => {
    const workouts: Workout[] = [1, 2].map((id) => ({
      id,
      uid: `w${id}`,
      startedAt: day(WEEK, id - 1),
      endedAt: day(WEEK, id - 1) + 3_600_000,
      exerciseIds: [],
      dirty: 0,
      mtime: 0,
    }))
    const sets = [
      set(1, 'bench-press', 60, 10, day(WEEK, 0)),
      set(1, 'bench-press', 20, 10, day(WEEK, 0), true),
      set(2, 'bench-press', 70, 10, day(WEEK, 1)),
    ]
    const p = progress({ workouts, sets, weights: [], exercises, now: NOW })
    // 2 workouts × 50 + 2 sets × 10 + 1 warm-up × 2 + 1 PR × 100 + badges (first rep, one tonne, new best) × 200
    expect(p.xp).toBe(100 + 20 + 2 + 100 + 600)
    expect(p.badges.filter((b) => b.earned).map((b) => b.id)).toEqual(['first', 'ton', 'new-best'])
    expect(p.volumeKg).toBe(1300)
  })
})

describe('week stats', () => {
  it('counts workouts, working sets, volume and training days', () => {
    const s = weekStats(
      WEEK,
      [set(1, 'squat', 100, 5, day(WEEK, 0)), set(1, 'squat', 60, 5, day(WEEK, 0), true), set(2, 'plank', 0, 60, day(WEEK, 3))],
      exercises,
    )
    expect(s).toMatchObject({ workouts: 2, workingSets: 2, volumeKg: 500 })
    expect(s.days).toEqual([true, false, false, true, false, false, false])
  })
})
