// Facts about your own training, mixed in with the general ones while you wait (lib/facts.ts, pickFact).

import type { Exercise } from '../data/exercises'
import type { Fact } from '../data/facts'
import type { CardioEntry, MealEntry, SetEntry, WeightEntry, Workout } from '../db'
import { insightsFor } from './insights'
import { allTimeRecords } from './records'
import { endOfWeek, startOfWeek } from './time'

const SOURCE = 'Your Gym Log'
const monthYear = (t: number) => new Date(t).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export function personalFacts(input: {
  workouts: Workout[]
  sets: SetEntry[]
  weights: WeightEntry[]
  cardio: CardioEntry[]
  meals: MealEntry[]
  exercises: Map<string, Exercise>
  gramsPerKg?: number
  now: number
}): Fact[] {
  const r = allTimeRecords(input)
  if (r.totals.workouts < 3 || r.since === null) return []
  const out: Fact[] = []
  const add = (id: string, text: string, topic: Fact['topic'] = 'strength') => out.push({ id: `me:${id}`, text, topic, source: SOURCE })
  add(
    'tonnes',
    `You've lifted ${r.totals.tonnes.toLocaleString('en-US')} tonnes since ${monthYear(r.since)}${r.totals.like ? `: about as heavy as ${r.totals.like}` : ''}.`,
  )
  add('workouts', `${r.totals.workouts} workouts and ${r.totals.hours} hours of training since ${monthYear(r.since)}.`)
  for (const l of r.lifts.slice(0, 2)) add(`best:${l.exerciseId}`, `Your best ${l.name.toLowerCase()} set: ${l.set}, on ${day(l.at)}.`)
  if (r.longestStreak >= 3) add('streak', `Your longest streak: ${r.longestStreak} weeks in a row with 3 or more workouts.`)
  if (r.longestRun) add('run', `Your longest run: ${r.longestRun.km} km, on ${day(r.longestRun.at)}.`, 'cardio')
  // This week's wins, in the engine's words.
  const week = startOfWeek(input.now)
  for (const i of insightsFor(input, { kind: 'week', from: week, to: endOfWeek(week) }).filter((i) => i.tone === 'win').slice(0, 2))
    add(`week:${i.id}`, `${i.title}. ${i.body}`, i.group === 'cardio' ? 'cardio' : 'strength')
  return out
}
