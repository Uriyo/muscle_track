import { describe, expect, it } from 'vitest'
import { BUILTIN_EXERCISES } from '../data/exercises'
import type { CardioEntry, CardioType, MealEntry, SetEntry, WeightEntry, Workout } from '../db'
import { insightsFor, pickTop, weekReport, type Insight, type InsightInput } from './insights'
import { endOfWeek, shiftWeek, startOfWeek } from './time'
import { dayKey } from './weight'

const exercises = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))
const NOW = new Date(2026, 11, 11, 20).getTime() // Fri 11 Dec 2026, evening
const THIS = startOfWeek(NOW)
const DAY = 86_400_000
const at = (week: number, d: number, h = 18) => shiftWeek(THIS, week) + d * DAY + h * 3_600_000

type Plan = [exerciseId: string, kg: (w: number) => number, reps: number[]][]

/** Builds a log: for each week offset (−5 … 0) and day, the plan's sets, with `restSec` between sets. */
function log(days: { week: number; day: number; plan: Plan; restSec?: number; hour?: number }[]) {
  const workouts: Workout[] = []
  const sets: SetEntry[] = []
  let id = 0
  for (const d of days) {
    const start = at(d.week, d.day, d.hour)
    if (start > NOW) continue
    const workoutId = workouts.length + 1
    let t = start + 5 * 60_000
    for (const [ex, kg, reps] of d.plan) {
      for (const r of reps) {
        id++
        sets.push({ id, uid: `s${id}`, workoutId, exerciseId: ex, weight: kg(d.week + 5), reps: r, warmup: false, at: t, dirty: 0, mtime: 0 })
        t += (d.restSec ?? 150) * 1000
      }
      t += 60_000
    }
    workouts.push({ id: workoutId, uid: `w${workoutId}`, startedAt: start, endedAt: t, exerciseIds: d.plan.map((p) => p[0]), dirty: 0, mtime: 0 })
  }
  return { workouts, sets }
}

const PUSH: Plan = [
  ['bench-press', (w) => 60 + 2.5 * w, [8, 8, 7]],
  ['seated-overhead-press', (w) => 35 + 1.25 * w, [10, 9, 8]],
  ['triceps-pushdown', () => 25, [12, 12, 11]],
]
const PULL: Plan = [
  ['barbell-row', (w) => 55 + 2.5 * w, [10, 9, 8]],
  ['lat-pulldown', (w) => 50 + 2.5 * w, [12, 10, 10]],
  ['barbell-curl', () => 25, [12, 10]],
]
const LEGS: Plan = [
  ['squat', (w) => 80 + 5 * w, [8, 7, 6]],
  ['romanian-deadlift', (w) => 70 + 2.5 * w, [10, 9, 8]],
  ['standing-calf-raise', () => 60, [15, 15]],
]
const weeks = [-5, -4, -3, -2, -1, 0]
const balanced = log(weeks.flatMap((week) => [{ week, day: 0, plan: PUSH }, { week, day: 1, plan: PULL }, { week, day: 3, plan: LEGS }]))

const base = (over: Partial<InsightInput> = {}): InsightInput => ({ ...balanced, weights: [], cardio: [], meals: [], exercises, now: NOW, ...over })
const week = { kind: 'week' as const, from: THIS, to: endOfWeek(THIS) }
const find = (list: Insight[], prefix: string) => list.find((i) => i.id.startsWith(prefix))

describe('progress', () => {
  it('finds the fastest-rising lift', () => {
    const r = find(insightsFor(base(), week), 'rising:')
    expect(r?.id).toBe('rising:squat') // 5 kg a week beats 2.5 kg a week
    expect(r?.title).toMatch(/^Squat up \d+% in 5 weeks$/)
    expect(r?.tone).toBe('win')
  })

  it('spots a lift that has stopped going up, but only once it has been 4 weeks', () => {
    const flat = log(weeks.flatMap((week) => [{ week, day: 0, plan: [['bench-press', (w: number) => (w < 1 ? 60 : 70), [8, 8]], ['triceps-pushdown', () => 25, [12, 12]]] as Plan }, { week, day: 3, plan: LEGS }]))
    const s = find(insightsFor(base(flat), week), 'stuck:')
    expect(s?.title).toBe('Bench press hasn’t gone up in 4 weeks'.replace('’', "'"))
    expect(s?.tone).toBe('tip')
    expect(find(insightsFor(base(), week), 'stuck:')).toBeUndefined()
  })

  it('celebrates new bests in the period', () => {
    const b = find(insightsFor(base(), week), 'bests:')
    expect(b?.title).toBe('6 new bests this week')
    expect(b?.body).toMatch(/^The biggest jump: squat 105 × 8, \d+% past your old best\.$/)
  })
})

describe('balance', () => {
  it('flags a push-heavy month and quads far ahead of hamstrings', () => {
    const quadDay: Plan = [['squat', () => 80, [8, 8, 8]], ['leg-press', () => 150, [10, 10, 10]], ['leg-extension', () => 40, [12, 12, 12]]]
    const pushy = log(weeks.flatMap((week) => [{ week, day: 0, plan: PUSH }, { week, day: 2, plan: PUSH }, { week, day: 4, plan: quadDay }]))
    const list = insightsFor(base(pushy), week)
    expect(find(list, 'balance:push')?.title).toMatch(/^Push sets outnumber pull/)
    expect(find(list, 'balance:legs')?.title).toMatch(/^Quads get/)
    expect(find(insightsFor(base(), week), 'balance:')).toBeUndefined()
  })

  it('names muscles with no sets in 3 weeks', () => {
    const noCalves = log(weeks.flatMap((week) => [{ week, day: 0, plan: PUSH }, { week, day: 1, plan: PULL }, { week, day: 3, plan: LEGS.slice(0, 2) }]))
    expect(find(insightsFor(base(noCalves), week), 'skipped:')?.title).toBe('Calves: no sets in 3 weeks')
    // Squats give abs half credit and Romanian deadlifts forearms: nothing is skipped in the full plan.
    expect(find(insightsFor(base(), week), 'skipped:')).toBeUndefined()
  })
})

describe('habits', () => {
  it('suggests longer rests when big lifts get under 100 seconds', () => {
    const rushed = log(weeks.flatMap((week) => [{ week, day: 0, plan: PUSH, restSec: 75 }, { week, day: 3, plan: LEGS, restSec: 75 }]))
    expect(find(insightsFor(base(rushed), week), 'rest:')?.id).toBe('rest:short')
    expect(find(insightsFor(base(), week), 'rest:')?.title).toBe('You rest about 2:30 between sets')
  })

  it('notices when most sessions are in the evening', () => {
    expect(find(insightsFor(base(), week), 'timing:')?.title).toBe('Evening lifter: 18 of your last 18 sessions')
  })

  it('marks round-number workouts', () => {
    // 15 workouts before this week and 3 in it. With 8 more from earlier weeks: 23 before, 26 by now.
    const more = log([-13, -12, -11, -10, -9, -8, -7, -6].flatMap((week) => [{ week, day: 0, plan: PUSH }]))
    const shift = (w: Workout) => ({ ...w, id: w.id + 1000 })
    const merged = {
      workouts: [...balanced.workouts, ...more.workouts.map(shift)],
      sets: [...balanced.sets, ...more.sets.map((s) => ({ ...s, id: s.id + 10_000, workoutId: s.workoutId + 1000 }))],
    }
    const m = find(insightsFor(base(merged), week), 'milestone:workouts')
    expect(m?.title).toBe('Workout number 25')
  })
})

describe('body, food and cardio', () => {
  const weigh = (from: number, perDay: number, days = 42): WeightEntry[] =>
    Array.from({ length: days }, (_, i) => ({ id: i, day: dayKey(NOW - (days - 1 - i) * DAY), kg: Math.round((from + perDay * i) * 10) / 10, at: 0, dirty: 0 as const }))

  it('reads the weight trend and warns when it drops too fast', () => {
    expect(find(insightsFor(base({ weights: weigh(80, -0.06) }), week), 'weight:')?.title).toBe('Down 0.4 kg a week')
    expect(find(insightsFor(base({ weights: weigh(80, -0.15) }), week), 'weight:')?.id).toBe('weight:fast')
    expect(find(insightsFor(base({ weights: weigh(76, 0) }), week), 'weight:')?.id).toBe('weight:steady')
  })

  it('calls out losing weight while getting stronger', () => {
    const r = find(insightsFor(base({ weights: weigh(80, -0.05) }), week), 'recomp:')
    expect(r?.title).toBe('Losing weight, getting stronger')
    expect(r?.score).toBeGreaterThan(70)
  })

  it('compares protein on rest days with training days', () => {
    const meals: MealEntry[] = []
    for (let d = 0; d < 4; d++) {
      const t = THIS + d * DAY + 13 * 3_600_000
      const trained = d === 0 || d === 1 || d === 3
      meals.push({ id: d, uid: `m${d}`, at: t, day: dayKey(t), name: 'Lunch', protein: trained ? 150 : 90, source: 'quick', dirty: 0, mtime: 0 })
    }
    // Two rest days are needed: add last Sunday's.
    const sun = THIS - DAY + 13 * 3_600_000
    meals.push({ id: 9, uid: 'm9', at: sun, day: dayKey(sun), name: 'Lunch', protein: 80, source: 'quick', dirty: 0, mtime: 0 })
    const p = insightsFor(base({ meals }), { kind: 'week', from: THIS - DAY, to: endOfWeek(THIS) })
    expect(find(p, 'protein:')?.id).toBe('protein:rest-days')
  })

  it('counts active minutes against WHO’s 150, vigorous minutes double', () => {
    const c = (type: CardioType, d: number, minutes: number, km?: number): CardioEntry => ({ id: d, uid: `c${d}`, type, at: THIS + d * DAY + 7 * 3_600_000, minutes, distanceKm: km, dirty: 0, mtime: 0 })
    expect(find(insightsFor(base({ cardio: [c('run', 0, 40, 7), c('walk', 2, 75)] }), week), 'active:')?.title).toBe("155 active minutes: WHO's 150 done")
    expect(find(insightsFor(base({ cardio: [c('walk', 0, 70)] }), week), 'active:')?.id).toBe('active:close')
    // No cardio logged lately: no nagging.
    expect(find(insightsFor(base(), week), 'active:')).toBeUndefined()
  })

  it('sees running pace improve', () => {
    const runs: CardioEntry[] = [-5, -4, -3, -2, -1, 0].map((w, i) => ({ id: i, uid: `r${i}`, type: 'run', at: at(w, 2, 7), minutes: 30 - i, distanceKm: 5, dirty: 0, mtime: 0 }))
    expect(find(insightsFor(base({ cardio: runs }), week), 'pace:')?.title).toBe('Running pace down to 5:00 per km')
  })
})

describe('choosing what to show', () => {
  const mk = (id: string, group: Insight['group'], tone: Insight['tone'], score: number): Insight => ({ id, group, tone, title: id, body: '', score })

  it('takes one per group, keeps a win in, and pushes last time’s headliners down', () => {
    const all = [mk('a', 'balance', 'tip', 60), mk('b', 'balance', 'tip', 59), mk('c', 'habits', 'fact', 50), mk('d', 'body', 'fact', 45), mk('e', 'records', 'win', 30)]
    expect(pickTop(all).map((i) => i.id)).toEqual(['a', 'c', 'e'])
    expect(pickTop(all, 3, new Set(['a'])).map((i) => i.id)).toEqual(['b', 'c', 'e'])
  })

  it('builds a week report with the top 3 first', () => {
    const r = weekReport(base(), THIS)
    expect(r.top).toHaveLength(3)
    expect(new Set(r.top.map((i) => i.group)).size).toBe(3)
    expect(r.all.slice(0, 3)).toEqual(r.top)
    expect(r.top.some((i) => i.tone === 'win')).toBe(true)
  })

  it('has nothing to say about an empty or future week', () => {
    expect(insightsFor(base({ workouts: [], sets: [] }), week)).toEqual([])
    expect(insightsFor(base(), { kind: 'week', from: shiftWeek(THIS, 1), to: shiftWeek(THIS, 2) })).toEqual([])
  })
})
