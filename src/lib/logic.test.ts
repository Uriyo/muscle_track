import { describe, expect, it } from 'vitest'
import { BUILTIN_EXERCISES } from '../data/exercises'
import { dayAfter, resolvePlan } from '../../supabase/functions/_shared/plan.ts'
import { cleanItems, dayLabel, formatTarget, STARTER_ROUTINES } from '../data/routines'
import { suggestNextSet, type SetValues } from './suggest'
import { shiftWeek, startOfWeek } from './time'
import { setsPerMuscle, setsPerRegion } from './volume'

const exercises = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))
const set = (weight: number, reps: number, warmup = false): SetValues => ({ weight, reps, warmup })
const FALLBACK = set(20, 10)

describe('suggestNextSet', () => {
  const lastTime = [set(40, 10, true), set(80, 8), set(80, 8), set(80, 7)]

  it('starts with the first set from last time', () => {
    expect(suggestNextSet([], lastTime, FALLBACK)).toEqual(set(40, 10, true))
  })

  it('uses defaults the first time', () => {
    expect(suggestNextSet([], [], FALLBACK)).toEqual(FALLBACK)
  })

  it('follows last time while weights match', () => {
    expect(suggestNextSet([set(40, 10, true)], lastTime, FALLBACK)).toEqual(set(80, 8))
    expect(suggestNextSet([set(40, 10, true), set(80, 8)], lastTime, FALLBACK)).toEqual(set(80, 8))
    expect(suggestNextSet([set(40, 10, true), set(80, 9), set(80, 8)], lastTime, FALLBACK)).toEqual(set(80, 7))
  })

  it('after a different warm-up, goes back to last time’s working set', () => {
    expect(suggestNextSet([set(50, 8, true)], lastTime, FALLBACK)).toEqual(set(80, 8))
  })

  it('repeats your own last set once you change weight', () => {
    expect(suggestNextSet([set(40, 10, true), set(82.5, 8)], lastTime, FALLBACK)).toEqual(set(82.5, 8))
  })

  it('repeats your last set when you go past last time’s set count', () => {
    const done = [set(40, 10, true), set(80, 8), set(80, 8), set(80, 7)]
    expect(suggestNextSet(done, lastTime, FALLBACK)).toEqual(set(80, 7))
  })

  it('returns only weight, reps and warm-up, never ids or timestamps from a logged set', () => {
    const logged = [{ id: 7, workoutId: 1, exerciseId: 'squat', at: 123, ...set(100, 5) }]
    expect(suggestNextSet([], logged, FALLBACK)).toStrictEqual(set(100, 5))
    expect(suggestNextSet([set(100, 5)], [...logged, ...logged], FALLBACK)).toStrictEqual(set(100, 5))
  })

  it('never suggests a warm-up when repeating your own set', () => {
    expect(suggestNextSet([set(20, 10, true)], [], FALLBACK)).toEqual(set(20, 10))
  })
})

describe('setsPerMuscle', () => {
  it('counts main muscles as 1 and helpers as ½', () => {
    const t = setsPerMuscle([{ exerciseId: 'bench-press', warmup: false }], exercises)
    expect(t.chest).toBe(1)
    expect(t.triceps).toBe(0.5)
    expect(t.shoulders).toBe(0.5)
    expect(t.back).toBe(0)
  })

  it('ignores warm-ups and unknown exercises', () => {
    const t = setsPerMuscle(
      [
        { exerciseId: 'squat', warmup: true },
        { exerciseId: 'not-a-real-exercise', warmup: false },
      ],
      exercises,
    )
    expect(Object.values(t).every((n) => n === 0)).toBe(true)
  })

  it('gives a muscle at most 1 per set even when two parts are hit', () => {
    // Overhead press: front delt main, side delt helper — still 1 for shoulders.
    const t = setsPerMuscle([{ exerciseId: 'overhead-press', warmup: false }], exercises)
    expect(t.shoulders).toBe(1)
  })

  it('reports all 11 muscles, so untrained ones show as 0', () => {
    expect(Object.keys(setsPerMuscle([], exercises))).toHaveLength(11)
  })
})

describe('setsPerRegion', () => {
  it('separates width and thickness work for the back', () => {
    const r = setsPerRegion(
      [
        { exerciseId: 'cable-row', warmup: false },
        { exerciseId: 'cable-row', warmup: false },
      ],
      exercises,
    )
    expect(r['back.mid']).toBe(2)
    expect(r['back.lats']).toBe(1)
  })
})

describe('exercise library', () => {
  it('has a main muscle for every exercise and every part of every muscle is covered', async () => {
    const { MUSCLES } = await import('../data/muscles')
    for (const e of BUILTIN_EXERCISES) expect(e.primary.length, e.id).toBeGreaterThan(0)
    const covered = new Set(BUILTIN_EXERCISES.flatMap((e) => e.primary))
    for (const r of MUSCLES.flatMap((m) => m.regions)) expect(covered.has(r.id), r.id).toBe(true)
  })

  it('the starter plan only uses real exercises, with sensible targets', async () => {
    const { STARTER_ROUTINES } = await import('../data/routines')
    for (const r of STARTER_ROUTINES)
      for (const i of r.items) {
        expect(exercises.has(i.exerciseId), i.exerciseId).toBe(true)
        if (i.alt) expect(exercises.has(i.alt), i.alt).toBe(true)
        expect(i.sets).toBeGreaterThan(0)
        expect(i.reps[0]).toBeLessThanOrEqual(i.reps[1])
      }
  })
})

describe('routines', () => {
  it('rotates through your days in order', () => {
    const next = (last?: string) => dayAfter(STARTER_ROUTINES, last)?.id
    expect(next(undefined)).toBe('push')
    expect(next('push')).toBe('pull')
    expect(next('pull')).toBe('legs')
    expect(next('legs')).toBe('upper')
    expect(next('upper')).toBe('push')
    // A day that's no longer in the plan starts you at the top.
    expect(next('chest')).toBe('push')
    expect(dayAfter([], 'push')).toBeUndefined()
  })

  it('works out the plan from stored days', () => {
    const starter = [
      { id: 'a', name: 'A', items: [1, 2] },
      { id: 'b', name: 'B', items: [3] },
    ]
    // Nothing stored: the starter plan.
    expect(resolvePlan([], starter)).toEqual([
      { id: 'a', name: 'A', items: [1, 2], stored: false },
      { id: 'b', name: 'B', items: [3], stored: false },
    ])
    // First-version rows (no name) only change a starter day's items.
    expect(resolvePlan([{ id: 'b', items: [9] }], starter).map((d) => [d.id, d.items])).toEqual([
      ['a', [1, 2]],
      ['b', [9]],
    ])
    // Named rows are the plan, in their order.
    expect(
      resolvePlan(
        [
          { id: 'x', name: 'Arms', position: 1, items: [] },
          { id: 'b', name: 'Back', position: 0, items: [3] },
        ],
        starter,
      ).map((d) => d.name),
    ).toEqual(['Back', 'Arms'])
  })

  it('labels days', () => {
    expect(dayLabel('Push')).toBe('Push day')
    expect(dayLabel('Upper A')).toBe('Upper A')
    expect(dayLabel('Leg day')).toBe('Leg day')
    expect(dayLabel('Day 3')).toBe('Day 3')
  })

  it('templates only use real exercises, with unique day ids and sensible targets', async () => {
    const { PLAN_TEMPLATES } = await import('../data/plans')
    for (const t of PLAN_TEMPLATES) {
      expect(new Set(t.days.map((d) => d.id)).size, t.id).toBe(t.days.length)
      for (const d of t.days) {
        expect(d.id, t.id).toMatch(/^[a-z0-9-]{1,40}$/)
        expect(d.name.length).toBeLessThanOrEqual(30)
        for (const i of d.items) {
          expect(exercises.has(i.exerciseId), `${t.id}/${d.id}: ${i.exerciseId}`).toBe(true)
          if (i.alt) expect(exercises.has(i.alt), `${t.id}/${d.id}: ${i.alt}`).toBe(true)
          expect(i.sets).toBeGreaterThan(0)
          expect(i.reps[0]).toBeLessThanOrEqual(i.reps[1])
        }
      }
    }
    // The same day id means the same day in every template that has it.
    const seen = new Map<string, string>()
    for (const d of PLAN_TEMPLATES.flatMap((t) => t.days)) {
      const key = JSON.stringify(d)
      expect(seen.get(d.id) ?? key, d.id).toBe(key)
      seen.set(d.id, key)
    }
  })

  it('has the four-day starter plan from the brief', async () => {
    const { STARTER_BY_ID } = await import('../data/routines')
    const plan = (id: 'push' | 'pull' | 'legs' | 'upper') => STARTER_BY_ID.get(id)!.items.map((i) => `${i.exerciseId} ${formatTarget(i)}`)
    expect(plan('push')).toEqual([
      'bench-press 4 × 6–8',
      'seated-overhead-press 3 × 8–10',
      'incline-db-press 3 × 10–12',
      'lateral-raise 3 × 15',
      'triceps-pushdown 3 × 12',
      'overhead-triceps-extension 2 × 12–15',
    ])
    expect(STARTER_BY_ID.get('pull')!.items[1]).toMatchObject({ exerciseId: 'pull-up', alt: 'lat-pulldown' })
    expect(plan('legs')[0]).toBe('squat 4 × 6–8')
    expect(STARTER_BY_ID.get('upper')!.items.at(-1)).toMatchObject({ exerciseId: 'dips', alt: 'close-grip-bench', sets: 3, reps: [10, 10] })
  })

  it('formats targets', () => {
    expect(formatTarget({ sets: 4, reps: [6, 8] })).toBe('4 × 6–8')
    expect(formatTarget({ sets: 3, reps: [15, 15] })).toBe('3 × 15')
    expect(formatTarget({ sets: 3, reps: [30, 45] }, 'seconds')).toBe('3 × 30–45 s')
  })

  it('drops malformed routine rows from the cloud', () => {
    expect(
      cleanItems([
        { exerciseId: 'squat', sets: 4, reps: [6, 8] },
        { exerciseId: 'squat', sets: 2, reps: [5, 5] }, // duplicate
        { exerciseId: '', sets: 3, reps: [8, 12] },
        { exerciseId: 'dips', sets: 0, reps: [8, 12] },
        { exerciseId: 'dips', sets: 3, reps: [12, 8] },
        { exerciseId: 'pull-up', sets: 3, reps: [8, 12], alt: 'lat-pulldown' },
        'junk',
      ]),
    ).toEqual([
      { exerciseId: 'squat', sets: 4, reps: [6, 8] },
      { exerciseId: 'pull-up', sets: 3, reps: [8, 12], alt: 'lat-pulldown' },
    ])
    expect(cleanItems({ not: 'a list' })).toEqual([])
  })
})

describe('weeks', () => {
  it('start on Monday', () => {
    const thu = new Date(2026, 11, 10, 18, 30).getTime() // Thu 10 Dec 2026
    const start = new Date(startOfWeek(thu))
    expect(start.getDay()).toBe(1)
    expect(start.getDate()).toBe(7)
    expect(start.getHours()).toBe(0)
  })

  it('treats Sunday as the end of the week', () => {
    const sun = new Date(2026, 11, 13, 21).getTime()
    expect(new Date(startOfWeek(sun)).getDate()).toBe(7)
    const mon = new Date(2026, 11, 14, 6).getTime()
    expect(new Date(startOfWeek(mon)).getDate()).toBe(14)
  })

  it('shifts by whole weeks', () => {
    const start = new Date(shiftWeek(startOfWeek(new Date(2026, 11, 10).getTime()), -1))
    expect([start.getMonth(), start.getDate()]).toEqual([10, 30])
  })
})

describe('body heat map', async () => {
  const { bodyHeat, heatLevel, partTarget } = await import('./heat')
  const { FRONT, BACK } = await import('../data/bodyMap')
  const { MUSCLES } = await import('../data/muscles')
  const { perWeek } = await import('./volume')

  it('holds each part to its share of the weekly target', () => {
    expect(partTarget('quads')).toBe(10)
    expect(partTarget('chest.upper')).toBeCloseTo(10 / 3)
    expect(partTarget('back.lats')).toBe(2.5)
    expect(partTarget('hamstrings')).toBe(10)
  })

  it('bins sets into five levels', () => {
    expect(heatLevel(0, 10)).toBe(0)
    expect(heatLevel(1, 10)).toBe(1)
    expect(heatLevel(5, 10)).toBe(2)
    expect(heatLevel(10, 10)).toBe(3)
    expect(heatLevel(19.5, 10)).toBe(3)
    expect(heatLevel(20, 10)).toBe(4)
  })

  it('heats the parts a push day trains and leaves the rest cold', () => {
    const sets = [
      ...Array(4).fill({ exerciseId: 'bench-press', warmup: false }),
      ...Array(3).fill({ exerciseId: 'incline-db-press', warmup: false }),
      ...Array(3).fill({ exerciseId: 'lateral-raise', warmup: false }),
    ]
    const heat = bodyHeat(setsPerRegion(sets, exercises), setsPerMuscle(sets, exercises))
    expect(heat.get('chest.mid')?.level).toBe(3) // 4 sets vs 3.3 share
    expect(heat.get('chest.upper')?.level).toBe(2) // 3 sets vs 3.3
    expect(heat.get('chest.lower')?.level).toBe(0) // no dips: the gap shows
    expect(heat.get('shoulders.front')?.level).toBe(3) // 3.5 from presses as helper
    expect(heat.get('shoulders.rear')?.level).toBe(0)
    expect(heat.get('quads')?.level).toBe(0)
  })

  it('combines both hamstring movements into one area', () => {
    const sets = [
      ...Array(3).fill({ exerciseId: 'leg-curl', warmup: false }),
      ...Array(3).fill({ exerciseId: 'romanian-deadlift', warmup: false }),
    ]
    const heat = bodyHeat(setsPerRegion(sets, exercises), setsPerMuscle(sets, exercises))
    expect(heat.get('hamstrings')?.sets).toBe(6)
    expect(heat.get('hamstrings')?.level).toBe(2)
  })

  it('averages over several weeks', () => {
    expect(perWeek({ chest: 12, back: 6 }, 4)).toEqual({ chest: 3, back: 1.5 })
    expect(perWeek({ chest: 12 }, 1)).toEqual({ chest: 12 })
  })

  it('draws every muscle part somewhere on the figure', () => {
    const drawn = new Set([...FRONT, ...BACK].map((s) => s.part).filter(Boolean))
    for (const m of MUSCLES) {
      if (m.id === 'hamstrings') expect(drawn.has('hamstrings')).toBe(true)
      else for (const r of m.regions) expect(drawn.has(r.id), r.id).toBe(true)
    }
  })
})

describe('body weight', async () => {
  const { dayKey, dayStart, daysBetween, rollingAverage, trendPerWeek, niceTicks, formatDelta } = await import('./weight')

  it('uses local calendar days', () => {
    const ts = new Date(2026, 11, 10, 23, 59).getTime()
    expect(dayKey(ts)).toBe('2026-12-10')
    expect(new Date(dayStart('2026-12-10')).getHours()).toBe(0)
  })

  it('counts days across month and year ends', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2) // spans a DST change in many places
  })

  it('averages the weigh-ins from the last 7 days, skipping missed days', () => {
    const e = [
      { day: '2026-12-01', kg: 80 },
      { day: '2026-12-02', kg: 82 },
      { day: '2026-12-07', kg: 78 }, // window 1–7 Dec: 80, 82, 78
      { day: '2026-12-08', kg: 76 }, // window 2–8 Dec: 82, 78, 76
    ]
    const avg = rollingAverage(e)
    expect(avg[0]).toBe(80)
    expect(avg[1]).toBe(81)
    expect(avg[2]).toBeCloseTo(80)
    expect(avg[3]).toBeCloseTo(78.667, 2)
  })

  it('measures the trend in kg per week, once there is a week of data', () => {
    const losing = Array.from({ length: 15 }, (_, i) => ({ day: dayKey(new Date(2026, 10, 1 + i).getTime()), kg: 80 - i * 0.1 }))
    expect(trendPerWeek(losing)).toBeCloseTo(-0.7)
    expect(trendPerWeek(losing.slice(0, 5))).toBeNull()
    expect(trendPerWeek([])).toBeNull()
  })

  it('picks round axis ticks', () => {
    expect(niceTicks(71.3, 73.8).ticks).toEqual([71, 72, 73, 74])
    const flat = niceTicks(72, 72)
    expect(flat.lo).toBeLessThan(72)
    expect(flat.hi).toBeGreaterThan(72)
  })

  it('formats changes with a sign', () => {
    expect(formatDelta(-0.44)).toBe('−0.4')
    expect(formatDelta(1.25)).toBe('+1.3')
    expect(formatDelta(0.01)).toBe('0.0')
  })
})
