import { describe, expect, it } from 'vitest'
import { BUILTIN_EXERCISES } from '../data/exercises'
import type { SetEntry } from '../db'
import { autoTitle, buildWorkoutStats, cleanStats, formatCount, formatMinutes, HANDLE_RE, suggestHandle, timeAgo } from './postStats'

const exercises = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))
let n = 0
const set = (workoutId: number, exerciseId: string, weight: number, reps: number, warmup = false): SetEntry => ({
  id: ++n,
  uid: `s${n}`,
  workoutId,
  exerciseId,
  weight,
  reps,
  warmup,
  at: workoutId * 1e7 + n,
  dirty: 0,
  mtime: 0,
})

const start = new Date(2026, 11, 10, 18, 30).getTime()
const workout = { id: 2, startedAt: start, endedAt: start + 65 * 60_000, exerciseIds: ['bench-press', 'pull-up', 'plank'] }
const before = [set(1, 'bench-press', 70, 6), set(1, 'pull-up', 0, 8)]
const today = [
  set(2, 'bench-press', 40, 10, true),
  set(2, 'bench-press', 80, 6),
  set(2, 'bench-press', 75, 8),
  set(2, 'plank', 0, 45),
  set(2, 'pull-up', 0, 7),
]
const input = { workout, sets: today, allSets: [...before, ...today], cardio: [{ type: 'run' as const, minutes: 12.4, distanceKm: 2.04 }], exercises }

describe('post stats', () => {
  it('shares time, working sets, volume, each exercise’s best set, new bests, muscles and cardio', () => {
    const s = buildWorkoutStats({ ...input, showWeights: true })
    expect(s).toMatchObject({ v: 1, minutes: 65, sets: 4, volumeKg: 80 * 6 + 75 * 8 })
    expect(s.exercises).toEqual([
      { name: 'Bench press', sets: 2, best: '80 × 6' },
      { name: 'Pull-up', sets: 1, best: 'BW × 7' },
      { name: 'Plank', sets: 1, best: 'BW × 45s' },
    ])
    // Bench beat last time; pull-ups didn't; plank was the first time (a baseline, not a record).
    expect(s.bests).toEqual([{ name: 'Bench press', set: '80 × 6' }])
    expect(s.muscles.chest).toBe(2)
    expect(s.regions['chest.mid']).toBe(2)
    expect(s.cardio).toEqual([{ name: 'Run', minutes: 12, km: 2 }])
  })

  it('can leave the weights out', () => {
    const s = buildWorkoutStats({ ...input, showWeights: false })
    expect(s.volumeKg).toBeUndefined()
    expect(s.exercises.map((e) => e.best)).toEqual(['6 reps', '7 reps', '45 s'])
    expect(s.bests).toEqual([{ name: 'Bench press', set: '' }])
    expect(JSON.stringify(s)).not.toMatch(/80|75/)
  })

  it('reads other people’s stats defensively', () => {
    const built = buildWorkoutStats({ ...input, showWeights: true })
    expect(cleanStats(JSON.parse(JSON.stringify(built)))).toEqual(built)
    const junk = cleanStats({
      minutes: -5,
      sets: 'lots',
      volumeKg: 1e12,
      exercises: [{ name: '<b>x</b>'.repeat(20), sets: 3 }, { sets: 2 }, 'nope'],
      bests: null,
      muscles: { chest: 4, hacked: 9, back: -1 },
      regions: { 'chest.mid': 2, 'not.a.region': 3 },
      cardio: [{ name: 'Swim', minutes: 30, km: 'far' }],
    })
    expect(junk).toMatchObject({ minutes: 0, sets: 0, volumeKg: 10_000_000, bests: [], muscles: { chest: 4 }, regions: { 'chest.mid': 2 }, cardio: [{ name: 'Swim', minutes: 30 }] })
    expect(junk.exercises).toHaveLength(1)
    expect(junk.exercises[0].name).toHaveLength(60)
    expect(cleanStats(null)).toMatchObject({ minutes: 0, exercises: [] })
  })

  it('titles a post by the time of day and the day trained', () => {
    expect(autoTitle(new Date(2026, 11, 10, 7).getTime(), 'Push')).toBe('Morning Push')
    expect(autoTitle(new Date(2026, 11, 10, 18).getTime(), 'Upper A')).toBe('Evening Upper A')
    expect(autoTitle(new Date(2026, 11, 10, 14).getTime())).toBe('Afternoon workout')
    expect(autoTitle(new Date(2026, 11, 10, 23).getTime())).toBe('Night workout')
  })

  it('says how long ago', () => {
    const now = new Date(2026, 11, 10, 20, 0).getTime()
    expect(timeAgo(now - 20_000, now)).toBe('Just now')
    expect(timeAgo(now - 12 * 60_000, now)).toBe('12 min ago')
    expect(timeAgo(now - 3 * 3600_000, now)).toBe('3 h ago')
    expect(timeAgo(new Date(2026, 11, 9, 22).getTime(), now)).toBe('Yesterday')
    expect(timeAgo(new Date(2026, 11, 7, 9).getTime(), now)).toBe('Monday')
    expect(timeAgo(new Date(2026, 10, 2, 9).getTime(), now)).toBe('2 Nov')
    expect(timeAgo(new Date(2025, 10, 2, 9).getTime(), now)).toBe('2 Nov 2025')
  })

  it('suggests valid handles', () => {
    expect(suggestHandle('Asha Verma')).toBe('asha_verma')
    expect(suggestHandle('Zoë   O’Neil!!')).toBe('zoe_o_neil')
    expect(suggestHandle('A very long name that keeps going')).toMatch(HANDLE_RE)
    expect(suggestHandle('Al')).toMatch(/^al_\d{3}$/)
    expect(suggestHandle('李')).toMatch(/^lifter_\d{3}$/)
    expect(HANDLE_RE.test('Asha')).toBe(false)
    expect(HANDLE_RE.test('ab')).toBe(false)
  })

  it('formats counts and durations', () => {
    expect(formatCount(6240)).toBe('6,240')
    expect(formatCount(12_400)).toBe('12.4k')
    expect(formatCount(250_000)).toBe('250k')
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(65)).toBe('1 h 05 min')
  })
})
