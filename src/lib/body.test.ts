import { describe, expect, it } from 'vitest'
import { cleanMeal } from '../../supabase/functions/_shared/coach.ts'
import { CARDIO_TYPES } from '../data/cardio'
import { BUILTIN_EXERCISES } from '../data/exercises'
import type { CardioEntry, MealEntry } from '../db'
import { cardioTotals, formatMinutes, pace } from './cardio'
import { proteinTarget } from './protein'
import { startOfMonth } from './time'
import { monthWrapped } from './wrapped'

const at = (d: number, h = 18) => new Date(2026, 11, d, h).getTime()
const cardio = (type: CardioEntry['type'], d: number, minutes: number, distanceKm?: number): CardioEntry => ({
  id: d * 100 + minutes,
  uid: `c${d}-${minutes}`,
  type,
  at: at(d),
  minutes,
  ...(distanceKm ? { distanceKm } : {}),
  dirty: 0,
  mtime: 0,
})
const meal = (d: number, protein: number): MealEntry => ({
  id: d * 1000 + protein,
  uid: `m${d}-${protein}`,
  at: at(d, 13),
  day: `2026-12-${String(d).padStart(2, '0')}`,
  name: 'Meal',
  protein,
  source: 'manual',
  dirty: 0,
  mtime: 0,
})

describe('protein target', () => {
  it('is grams per kg of body weight, rounded to 5 g', () => {
    expect(proteinTarget(72.4)).toBe(130) // 1.8 × 72.4 = 130.3
    expect(proteinTarget(80, 2)).toBe(160)
    expect(proteinTarget(undefined)).toBe(120) // until you log a weight
  })
})

describe('meal estimates', () => {
  it('cleans up what the model returns', () => {
    const m = cleanMeal({
      name: '',
      items: [
        { name: 'Chicken', portion: '150 g', protein_g: 46.6, calories: 247 },
        { name: 'Rice', portion: '1 cup', protein_g: -3, calories: 206 },
      ],
      protein_g: 999,
      calories: 1,
      confidence: 'very sure' as never,
      note: 'Assumed a typical plate.',
    })
    expect(m).toEqual({
      name: 'Meal',
      items: [
        { name: 'Chicken', portion: '150 g', protein_g: 47, calories: 247 },
        { name: 'Rice', portion: '1 cup', protein_g: 0, calories: 206 },
      ],
      protein_g: 47, // totals follow the items
      calories: 453,
      confidence: 'low',
      note: 'Assumed a typical plate.',
    })
  })
})

describe('cardio', () => {
  const list = [cardio('run', 7, 25, 4.2), cardio('badminton', 9, 60), cardio('walk', 20, 40, 3)]
  it('totals a range', () => {
    expect(cardioTotals(list, at(7, 0), at(14, 0))).toEqual({ sessions: 2, minutes: 85, km: 4.2 })
  })
  it('formats time and pace', () => {
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(85)).toBe('1 h 25 min')
    expect(formatMinutes(120)).toBe('2 h')
    expect(pace(25, 4.2)).toBe('5:57 /km')
    expect(pace(30)).toBeNull()
  })
  it('counts yoga on its own, not as cardio', async () => {
    const { YOGA_GROUPS } = await import('../data/cardio')
    const withYoga = [...list, cardio('vinyasa', 8, 45), cardio('stretching', 8, 10)]
    expect(cardioTotals(withYoga, at(7, 0), at(14, 0))).toEqual({ sessions: 2, minutes: 85, km: 4.2 })
    expect(cardioTotals(withYoga, at(7, 0), at(14, 0), YOGA_GROUPS)).toEqual({ sessions: 2, minutes: 55, km: 0 })
  })
  it('has a yoga & mobility group', () => {
    const yoga = CARDIO_TYPES.filter((t) => t.group === 'yoga').map((t) => t.name)
    expect(yoga).toEqual(['Yoga', 'Hatha', 'Vinyasa', 'Power yoga', 'Yin', 'Ashtanga', 'Hot yoga', 'Stretching', 'Mobility', 'Pilates', 'Breathwork'])
    expect(CARDIO_TYPES.filter((t) => t.group === 'yoga').every((t) => !t.distance)).toBe(true)
  })
  it('includes sports, and offers distance only where it makes sense', () => {
    const byId = new Map(CARDIO_TYPES.map((t) => [t.id, t]))
    for (const id of ['badminton', 'cricket', 'football'] as const) expect(byId.get(id)).toMatchObject({ group: 'sport', distance: false })
    expect(byId.get('run')?.distance).toBe(true)
  })
})

describe('wrapped: beyond the weights', () => {
  const exercises = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))
  const weights = [{ id: 1, day: '2026-12-01', kg: 72.4, at: 0, dirty: 0 as const }]
  const now = at(28)
  it('adds up cardio and sport, and protein days against the target', () => {
    const w = monthWrapped({
      workouts: [],
      sets: [],
      weights,
      exercises,
      monthStart: startOfMonth(now),
      now,
      cardio: [cardio('badminton', 3, 60), cardio('badminton', 10, 75), cardio('run', 12, 30, 5), cardio('vinyasa', 14, 45), cardio('yin', 15, 30), cardio('vinyasa', 16, 40)],
      meals: [meal(3, 80), meal(3, 60), meal(4, 90), meal(5, 135)],
    })
    expect(w.active).toEqual({ sessions: 3, minutes: 165, km: 5, top: 'Badminton' })
    expect(w.yoga).toEqual({ sessions: 3, minutes: 115, top: 'Vinyasa' })
    // target for 72.4 kg is 130 g: Dec 3 (140) and Dec 5 (135) hit it, Dec 4 (90) didn't
    expect(w.protein).toEqual({ daysLogged: 3, daysOnTarget: 2, average: 122 })
  })
  it('leaves them out when nothing was logged', () => {
    const w = monthWrapped({ workouts: [], sets: [], weights, exercises, monthStart: startOfMonth(now), now })
    expect(w.active).toBeNull()
    expect(w.yoga).toBeNull()
    expect(w.protein).toBeNull()
  })
})

describe('common foods', () => {
  it('have sensible numbers (protein can’t be more calories than the food has)', async () => {
    const { COMMON_FOODS } = await import('../data/foods')
    expect(COMMON_FOODS.map((f) => f.id)).toEqual(expect.arrayContaining(['whey', 'egg', 'paneer', 'chicken', 'soya', 'dal']))
    for (const f of COMMON_FOODS) {
      expect(f.protein, f.id).toBeGreaterThan(0)
      expect(f.protein * 4, f.id).toBeLessThanOrEqual(f.calories + 1)
      expect([0.5, 1], f.id).toContain(f.step)
    }
    expect(new Set(COMMON_FOODS.map((f) => f.id)).size).toBe(COMMON_FOODS.length)
  })

  it('names servings', async () => {
    const { servingName } = await import('./food')
    expect(servingName('Egg', 1)).toBe('Egg')
    expect(servingName('Egg', 3)).toBe('3 × Egg')
    expect(servingName('Chicken breast', 1.5)).toBe('1.5 × Chicken breast')
  })
})
