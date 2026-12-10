// Monthly Wrapped: a month of training turned into a short story. Pure functions over your history,
// so it's the same on every device and works offline.

import type { BodyPartKey } from '../data/bodyMap'
import type { Exercise } from '../data/exercises'
import { MUSCLES } from '../data/muscles'
import type { CardioEntry, MealEntry, SetEntry, WeightEntry, Workout } from '../db'
import { CARDIO_NAME, GROUP_OF } from '../data/cardio'
import { DEFAULT_G_PER_KG, proteinTarget } from './protein'
import { formatSet } from './format'
import { personalBests, progress } from './gamify'
import { bodyHeat, type PartHeat } from './heat'
import { setVolume } from './summary'
import { daysInMonth, monthName, shiftMonth, startOfMonth } from './time'
import { perWeek, setsPerMuscle, setsPerRegion } from './volume'
import { dayKey, dayStart } from './weight'

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** A session left running for hours (forgot to tap Finish) counts as this long at most. */
const MAX_SESSION = 3 * HOUR

export interface WrappedInput {
  workouts: Workout[]
  sets: SetEntry[]
  weights: WeightEntry[]
  exercises: Map<string, Exercise>
  monthStart: number
  now: number
  cardio?: CardioEntry[]
  meals?: MealEntry[]
  /** Protein target setting (grams per kg of body weight). */
  gramsPerKg?: number
}

export interface Ranked {
  id: string
  name: string
  sets: number
}

export type Tone = 'plum' | 'ocean' | 'moss' | 'ember' | 'night' | 'violet'

export interface Personality {
  name: string
  line: string
  traits: string[]
  tone: Tone
}

export interface MonthWrapped {
  monthStart: number
  /** "December", or "December 2025" outside the current year. */
  name: string
  /** True while the month isn't over yet. */
  inProgress: boolean
  workouts: number
  days: number
  minutes: number
  /** Monday-first calendar cells: null pads the first week, then one cell per day (true = trained). */
  calendar: (boolean | null)[]
  workingSets: number
  reps: number
  volumeKg: number
  /** "4 African elephants": what the month's total weighs about the same as. */
  likeLifting: string | null
  topExercises: Ranked[]
  /** Every muscle, most trained first (helpers count half). */
  muscles: Ranked[]
  heat: Map<BodyPartKey, PartHeat>
  prCount: number
  /** One per exercise, biggest improvement first. */
  prs: { name: string; set: string }[]
  biggestGain: { name: string; from: string; to: string; pct: number; what: string } | null
  favoriteDay: { name: string; count: number } | null
  timeOfDay: { label: string; detail: string } | null
  longestRun: number
  weight: { from: number; to: number; change: number; entries: number } | null
  xp: number
  level: number
  levelsGained: number
  badges: string[]
  lastMonth: { workouts: number; volumeKg: number } | null
  /** Cardio and sport. */
  active: { sessions: number; minutes: number; km: number; top: string | null } | null
  /** Yoga and mobility. */
  yoga: { sessions: number; minutes: number; top: string | null } | null
  /** Days with food logged, and how many reached the protein target. */
  protein: { daysLogged: number; daysOnTarget: number; average: number } | null
  personality: Personality
}

const THINGS = [
  { one: 'blue whale', many: 'blue whales', kg: 150_000 },
  { one: 'African elephant', many: 'African elephants', kg: 6_000 },
  { one: 'car', many: 'cars', kg: 1_500 },
  { one: 'grand piano', many: 'grand pianos', kg: 450 },
  { one: 'washing machine', many: 'washing machines', kg: 70 },
]

/** "4 African elephants", "1.5 cars"… or null for very small totals. */
export function likeLifting(kg: number): string | null {
  for (const t of THINGS) {
    const n = kg / t.kg
    if (n < 1.5) continue
    const shown = n >= 3 ? String(Math.round(n)) : String(Math.round(n * 10) / 10).replace(/\.0$/, '')
    return `${shown} ${t.many}`
  }
  return null
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const TIMES = [
  { until: 9, label: 'Early bird', range: 'before 9 am' },
  { until: 12, label: 'Morning lifter', range: 'between 9 am and noon' },
  { until: 15, label: 'Lunch-break lifter', range: 'between noon and 3 pm' },
  { until: 19, label: 'After-work lifter', range: 'between 3 and 7 pm' },
  { until: 24, label: 'Night owl', range: 'after 7 pm' },
]

/** Longest run of days in a row with a workout. */
function longestRun(days: string[]): number {
  const set = new Set(days)
  let best = 0
  for (const d of set) {
    if (set.has(dayKey(dayStart(d) - 12 * HOUR))) continue // the day before also counts: not the start of a run
    let run = 0
    // Step a day and a half from midnight and snap back to midnight, so clock changes can't skip a day.
    for (let t = dayStart(d); set.has(dayKey(t)); t = dayStart(dayKey(t + 36 * HOUR))) run++
    best = Math.max(best, run)
  }
  return best
}

function scoreText(ex: Exercise | undefined, score: number, weighted: boolean): string {
  if (ex?.unit === 'seconds') return `${Math.round(score)} s`
  if (!weighted) return `${Math.round(score)} reps`
  return `${Math.round(score)} kg`
}

export function monthWrapped({ workouts, sets, weights, exercises, monthStart, now, cardio = [], meals = [], gramsPerKg = DEFAULT_G_PER_KG }: WrappedInput): MonthWrapped {
  const start = startOfMonth(monthStart)
  const end = shiftMonth(start, 1)
  const inMonth = (t: number) => t >= start && t < end
  const nameOf = (id: string) => exercises.get(id)?.name ?? 'Exercise'

  const monthWorkouts = workouts.filter((w) => w.endedAt && inMonth(w.startedAt))
  const monthSets = sets.filter((s) => inMonth(s.at))
  const working = monthSets.filter((s) => !s.warmup)
  const trainedDays = [...new Set(monthWorkouts.map((w) => dayKey(w.startedAt)))]

  // Calendar
  const first = new Date(start)
  const lead = (first.getDay() + 6) % 7
  const dayCount = daysInMonth(start)
  const trained = new Set(trainedDays)
  const calendar: (boolean | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: dayCount }, (_, i) => trained.has(dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1, 12).getTime()))),
  ]

  // Volume
  const volumeKg = Math.round(working.reduce((sum, s) => sum + setVolume(exercises.get(s.exerciseId), s), 0))
  const reps = working.reduce((sum, s) => sum + (exercises.get(s.exerciseId)?.unit === 'seconds' ? 0 : s.reps), 0)

  // Top exercises
  const perExercise = new Map<string, { sets: number; volume: number }>()
  for (const s of working) {
    const cur = perExercise.get(s.exerciseId) ?? { sets: 0, volume: 0 }
    cur.sets++
    cur.volume += setVolume(exercises.get(s.exerciseId), s)
    perExercise.set(s.exerciseId, cur)
  }
  const topExercises = [...perExercise]
    .sort((a, b) => b[1].sets - a[1].sets || b[1].volume - a[1].volume)
    .slice(0, 5)
    .map(([id, v]) => ({ id, name: nameOf(id), sets: v.sets }))

  // Muscles and the month's heat map (per average week, so it reads like the weekly one)
  const muscleTotals = setsPerMuscle(monthSets, exercises)
  const muscles = MUSCLES.map((m) => ({ id: m.id, name: m.name, sets: muscleTotals[m.id] })).sort((a, b) => b.sets - a.sets)
  const weeks = Math.max(1, (Math.min(now, end) - start) / (7 * DAY))
  const heat = bodyHeat(perWeek(setsPerRegion(monthSets, exercises), weeks), perWeek(muscleTotals, weeks))

  // Personal bests: one line per exercise, biggest improvement first
  const allBests = personalBests(sets, exercises)
  const monthBests = allBests.filter((p) => inMonth(p.at))
  const bestPerExercise = new Map<string, (typeof monthBests)[number]>()
  for (const p of monthBests) {
    const cur = bestPerExercise.get(p.exerciseId)
    if (!cur || p.score > cur.score) bestPerExercise.set(p.exerciseId, p)
  }
  // Where each exercise stood when the month began (or its first session this month).
  const baseline = new Map<string, number>()
  for (const p of monthBests) if (!baseline.has(p.exerciseId)) baseline.set(p.exerciseId, p.previous)
  const gains = [...bestPerExercise.values()]
    .map((p) => ({ p, pct: p.score / baseline.get(p.exerciseId)! - 1 }))
    .sort((a, b) => b.pct - a.pct)
  const prs = gains.slice(0, 3).map(({ p }) => ({ name: nameOf(p.exerciseId), set: formatSet(exercises.get(p.exerciseId), p.weight, p.reps) }))
  const top = gains[0]
  const biggestGain =
    top && top.pct > 0
      ? (() => {
          const ex = exercises.get(top.p.exerciseId)
          const weighted = ex?.unit !== 'seconds' && top.p.weight > 0
          return {
            name: nameOf(top.p.exerciseId),
            from: scoreText(ex, baseline.get(top.p.exerciseId)!, weighted),
            to: scoreText(ex, top.p.score, weighted),
            pct: Math.round(top.pct * 100),
            what: ex?.unit === 'seconds' ? 'longest hold' : weighted ? 'estimated one-rep max' : 'most reps in a set',
          }
        })()
      : null

  // Rhythm
  const byWeekday = new Map<number, number>()
  for (const w of monthWorkouts) byWeekday.set(new Date(w.startedAt).getDay(), (byWeekday.get(new Date(w.startedAt).getDay()) ?? 0) + 1)
  const [favDay, favCount] = [...byWeekday].sort((a, b) => b[1] - a[1])[0] ?? [0, 0]
  const byTime = new Map<number, number>()
  for (const w of monthWorkouts) {
    const i = TIMES.findIndex((t) => new Date(w.startedAt).getHours() < t.until)
    byTime.set(i, (byTime.get(i) ?? 0) + 1)
  }
  const [timeIdx, timeCount] = [...byTime].sort((a, b) => b[1] - a[1])[0] ?? [0, 0]

  // Body weight
  const monthWeights = weights.filter((w) => inMonth(dayStart(w.day))).sort((a, b) => a.day.localeCompare(b.day))
  const weight =
    monthWeights.length >= 2
      ? {
          from: monthWeights[0].kg,
          to: monthWeights.at(-1)!.kg,
          change: Math.round((monthWeights.at(-1)!.kg - monthWeights[0].kg) * 10) / 10,
          entries: monthWeights.length,
        }
      : null

  // XP and badges earned this month
  const upTo = (t: number) => ({
    workouts: workouts.filter((w) => w.startedAt < t),
    sets: sets.filter((s) => s.at < t),
    weights: weights.filter((w) => dayStart(w.day) < t),
    exercises,
  })
  const before = progress({ ...upTo(start), now: start - 1 })
  const after = progress({ ...upTo(end), now: Math.min(now, end - 1) })
  const earnedBefore = new Set(before.badges.filter((b) => b.earned).map((b) => b.id))
  const badges = after.badges.filter((b) => b.earned && !earnedBefore.has(b.id)).map((b) => b.name)

  // Last month, for comparison
  const prevStart = shiftMonth(start, -1)
  const prevWorkouts = workouts.filter((w) => w.endedAt && w.startedAt >= prevStart && w.startedAt < start)
  const prevVolume = Math.round(
    sets.filter((s) => s.at >= prevStart && s.at < start).reduce((sum, s) => sum + setVolume(exercises.get(s.exerciseId), s), 0),
  )

  // Cardio and sport, and yoga on its own
  const topOf = (list: CardioEntry[]) => {
    const byType = new Map<string, number>()
    for (const c of list) byType.set(c.type, (byType.get(c.type) ?? 0) + c.minutes)
    const top = [...byType].sort((a, b) => b[1] - a[1])[0]?.[0]
    return top ? CARDIO_NAME[top as keyof typeof CARDIO_NAME] : null
  }
  const monthAll = cardio.filter((c) => inMonth(c.at))
  const monthYoga = monthAll.filter((c) => GROUP_OF[c.type] === 'yoga')
  const monthCardio = monthAll.filter((c) => GROUP_OF[c.type] !== 'yoga')
  const active = monthCardio.length
    ? {
        sessions: monthCardio.length,
        minutes: Math.round(monthCardio.reduce((n, c) => n + c.minutes, 0)),
        km: Math.round(monthCardio.reduce((n, c) => n + (c.distanceKm ?? 0), 0) * 10) / 10,
        top: topOf(monthCardio),
      }
    : null
  const yoga = monthYoga.length
    ? { sessions: monthYoga.length, minutes: Math.round(monthYoga.reduce((n, c) => n + c.minutes, 0)), top: topOf(monthYoga) }
    : null

  // Protein: each day against the target for your body weight at the time
  const perDay = new Map<string, number>()
  for (const m of meals) if (inMonth(m.at)) perDay.set(m.day, (perDay.get(m.day) ?? 0) + m.protein)
  const sortedWeights = [...weights].sort((a, b) => a.day.localeCompare(b.day))
  const weightOn = (day: string) => [...sortedWeights].reverse().find((w) => w.day <= day)?.kg ?? sortedWeights.at(-1)?.kg
  const days = [...perDay]
  const protein = days.length
    ? {
        daysLogged: days.length,
        daysOnTarget: days.filter(([day, g]) => g >= proteinTarget(weightOn(day), gramsPerKg)).length,
        average: Math.round(days.reduce((n, [, g]) => n + g, 0) / days.length),
      }
    : null

  const base = {
    monthStart: start,
    name: monthName(start, now),
    inProgress: now < end,
    workouts: monthWorkouts.length,
    days: trainedDays.length,
    minutes: Math.round(monthWorkouts.reduce((sum, w) => sum + Math.min(w.endedAt! - w.startedAt, MAX_SESSION), 0) / 60_000),
    calendar,
    workingSets: working.length,
    reps,
    volumeKg,
    likeLifting: likeLifting(volumeKg),
    topExercises,
    muscles,
    heat,
    prCount: monthBests.length,
    prs,
    biggestGain,
    favoriteDay: favCount >= 2 ? { name: WEEKDAYS[favDay], count: favCount } : null,
    timeOfDay:
      timeCount >= 2
        ? { label: TIMES[timeIdx].label, detail: `${timeCount} of your ${monthWorkouts.length} workouts started ${TIMES[timeIdx].range}` }
        : null,
    longestRun: longestRun(trainedDays),
    weight,
    xp: after.xp - before.xp,
    level: after.level,
    levelsGained: after.level - before.level,
    badges,
    lastMonth: prevWorkouts.length ? { workouts: prevWorkouts.length, volumeKg: prevVolume } : null,
    active,
    yoga,
    protein,
  }
  return { ...base, personality: personalityFor(base, timeIdx, timeCount) }
}

type Facts = Omit<MonthWrapped, 'personality'>

/** A training personality for the month, from the strongest pattern in it. */
export function personalityFor(m: Facts, timeIdx = 0, timeCount = 0): Personality {
  const total = m.muscles.reduce((n, x) => n + x.sets, 0) || 1
  const share = (ids: string[]) => m.muscles.filter((x) => ids.includes(x.id)).reduce((n, x) => n + x.sets, 0) / total
  const legs = share(['glutes', 'quads', 'hamstrings', 'calves'])
  const push = share(['chest', 'shoulders', 'triceps'])
  const perSession = m.workouts ? m.workingSets / m.workouts : 0
  const least = m.muscles.at(-1)!
  const traits = [
    m.favoriteDay && `${m.favoriteDay.name} regular`,
    timeCount >= 2 && TIMES[timeIdx].label,
    m.muscles[0].sets > 0 && `${m.muscles[0].name} first`,
    m.longestRun >= 3 && `${m.longestRun} days in a row`,
  ].filter((t): t is string => !!t)

  const pick = (name: string, line: string, tone: Tone): Personality => ({ name, line, traits: traits.slice(0, 3), tone })

  if (m.workouts < 3 || m.workingSets < 15)
    return pick('The Fresh Start', 'Every routine starts with a first few sessions. This month you put the first plates on the bar.', 'violet')
  if (m.prCount >= 6) return pick('The Record Breaker', `You kept moving the line: ${m.prCount} personal bests this month.`, 'ember')
  if (m.workouts >= 16) return pick('The Regular', `${m.workouts} workouts over ${m.days} days. The gym knows your name.`, 'ocean')
  if (legs >= 0.4) return pick('Leg Day Loyalist', `${Math.round(legs * 100)}% of your sets went to legs. You never skip it.`, 'moss')
  if (least.sets >= 4) return pick('The Balanced Builder', 'Every muscle group got real work this month. Nothing left behind.', 'ocean')
  if (perSession >= 22) return pick('The Volume Machine', `${Math.round(perSession)} working sets a session. You don't do short workouts.`, 'plum')
  if (push >= 0.45) return pick('The Presser', `${Math.round(push * 100)}% of your sets were pushing: chest, shoulders and triceps.`, 'plum')
  if (timeCount >= 0.6 * m.workouts && timeIdx === 0) return pick('Dawn Patrol', 'Most of your sessions were done before the day started.', 'ember')
  if (timeCount >= 0.6 * m.workouts && timeIdx === 4) return pick('The Night Shift', 'You train when everyone else has gone home.', 'night')
  return pick('The Steady Lifter', 'Not flashy, just consistent. That is what builds strength.', 'moss')
}

/** Months with at least one finished workout, newest first. */
export function wrappedMonths(workouts: Workout[]): number[] {
  return [...new Set(workouts.filter((w) => w.endedAt).map((w) => startOfMonth(w.startedAt)))].sort((a, b) => b - a)
}
