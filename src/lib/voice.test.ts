import { describe, expect, it } from 'vitest'
import { BUILTIN_EXERCISES } from '../data/exercises'
import { STARTER_BY_ID } from '../data/routines'
import { parseVoice, wordsToDigits } from './voice'

const all = BUILTIN_EXERCISES
const push = STARTER_BY_ID.get('push')!.items.map(({ exerciseId: id }) => all.find((e) => e.id === id)!)
const p = (t: string, inWorkout = push) => parseVoice(t, inWorkout, all)

describe('number words', () => {
  it.each([
    ['eighty for eight', '80 for 8'],
    ['twenty two and a half for ten', '22.5 for 10'],
    ['a hundred and ten for five', '110 for 5'],
    ['seventy two point four', '72.4'],
    ['three sets of twelve', '3 sets of 12'],
    ['100 kilos for 5', '100 kg for 5'],
  ])('%s → %s', (spoken, digits) => expect(wordsToDigits(spoken)).toBe(digits))
})

describe('voice commands', () => {
  it('weight for reps on a named exercise', () => {
    expect(p('bench 80 for 8')).toMatchObject({ intent: 'log_set', exerciseId: 'bench-press', weightKg: 80, reps: 8 })
    expect(p('squats a hundred kilos for five', [])).toMatchObject({ exerciseId: 'squat', weightKg: 100, reps: 5 })
    expect(p('lateral raises 10 kg for 12')).toMatchObject({ exerciseId: 'lateral-raise', weightKg: 10, reps: 12 })
  })

  it('uses the open exercise when none is named', () => {
    const c = p('8 reps at 60')
    expect(c).toMatchObject({ intent: 'log_set', weightKg: 60, reps: 8 })
    expect(c?.exerciseId).toBeUndefined()
  })

  it('several sets at once, with the weight anywhere', () => {
    expect(p('3 sets of 10 at 22.5 on incline')).toMatchObject({ exerciseId: 'incline-db-press', sets: 3, reps: 10, weightKg: 22.5 })
    expect(p('did three sets of eight on the incline at twenty two and a half')).toMatchObject({
      exerciseId: 'incline-db-press',
      sets: 3,
      reps: 8,
      weightKg: 22.5,
    })
  })

  it('warm-ups, repeats and holds', () => {
    expect(p('warm up 40 for 10')).toMatchObject({ warmup: true, weightKg: 40, reps: 10 })
    expect(p('same again')).toMatchObject({ intent: 'log_set', repeat: true })
    expect(p('one more')).toMatchObject({ repeat: true })
    expect(p('plank 45 seconds', [])).toMatchObject({ exerciseId: 'plank', reps: 45 })
  })

  it('prefers exercises in the current workout', () => {
    expect(p('curl 30 for 10', STARTER_BY_ID.get('pull')!.items.map(({ exerciseId: id }) => all.find((e) => e.id === id)!))).toMatchObject({
      exerciseId: 'barbell-curl',
    })
    expect(p('hammer curls 14 for 12', [])).toMatchObject({ exerciseId: 'hammer-curl' })
  })

  it('body weight, including pounds', () => {
    expect(p('I weighed seventy two point four this morning')).toEqual({ intent: 'log_weight', bodyWeightKg: 72.4 })
    expect(p('body weight 160 pounds')).toEqual({ intent: 'log_weight', bodyWeightKg: 72.5 })
  })

  it('returns null for things it can’t read', () => {
    expect(p('hello there')).toBeNull()
    expect(p('bench press')).toBeNull()
  })
})
