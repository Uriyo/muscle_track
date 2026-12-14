// The insight engine: plain-language findings about a week, month or year, worked out on the phone from what
// you've logged. Each check looks at one thing (a lift that's rising, a muscle you've skipped, your rest
// times…) and returns an insight with a score for how interesting it is; reports show the best few.
// Pure functions: no storage, no network. The AI coach only rewrites these, so its numbers are always right.

import type { Exercise } from '../data/exercises'
import { GROUP_OF } from '../data/cardio'
import { MUSCLES, type MuscleId, type RegionId } from '../data/muscles'
import type { CardioEntry, CardioType, MealEntry, SetEntry, WeightEntry, Workout } from '../db'
import { personalBests, streakRun } from './gamify'
import { DEFAULT_G_PER_KG, proteinTarget } from './protein'
import { setScore, setVolume } from './summary'
import { endOfWeek, shiftWeek, startOfWeek } from './time'
import { setsPerMuscle, setsPerRegion } from './volume'
import { dayKey, dayStart, trendPerWeek } from './weight'
import { likeLifting } from './compare'

export type InsightTone = 'win' | 'tip' | 'fact'
/** Insights in the same group are alternatives; a report shows at most one per group. */
export type InsightGroup = 'records' | 'progress' | 'balance' | 'habits' | 'body' | 'food' | 'cardio' | 'yoga'

export interface Insight {
  /** Stable for the same finding (kind and subject), so a report can avoid repeating last week's. */
  id: string
  group: InsightGroup
  tone: InsightTone
  title: string
  body: string
  /** 0–100: how interesting or useful it is. */
  score: number
  /** Where to see more. */
  link?: string
}

export interface InsightInput {
  workouts: Workout[]
  sets: SetEntry[]
  weights: WeightEntry[]
  cardio: CardioEntry[]
  meals: MealEntry[]
  exercises: Map<string, Exercise>
  gramsPerKg?: number
  now: number
}

export interface Period {
  kind: 'week' | 'month' | 'year'
  from: number
  /** End (exclusive). Can be in the future while the period is in progress. */
  to: number
}

const DAY = 86_400_000
const WEEK = 7 * DAY

// ---------- Wording ----------

const round1 = (n: number) => Math.round(n * 10) / 10
const kg = (n: number) => `${round1(n)} kg`
const pct = (r: number) => `${Math.round(r * 100)}%`
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`
const unitWord = (p: Period) => p.kind
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? ''))

function setText(ex: Exercise | undefined, weight: number, reps: number): string {
  if (ex?.unit === 'seconds') return weight > 0 ? `${round1(weight)} kg for ${reps} s` : `${reps} s`
  return weight > 0 ? `${round1(weight)} × ${reps}` : `${reps} reps`
}

// ---------- Shared working-out ----------

interface Session {
  workoutId: number
  at: number
  /** Best set's score (estimated max for weighted sets). */
  score: number
  weight: number
  reps: number
}

/** Per exercise, its best set in each workout, oldest first (working sets only). */
function sessionsByExercise(sets: SetEntry[], exercises: Map<string, Exercise>): Map<string, Session[]> {
  const best = new Map<string, Map<number, Session>>()
  for (const s of sets) {
    if (s.warmup) continue
    const ex = exercises.get(s.exerciseId)
    const score = setScore(ex, s.weight, s.reps)
    const per = best.get(s.exerciseId) ?? new Map<number, Session>()
    const cur = per.get(s.workoutId)
    if (!cur || score > cur.score) per.set(s.workoutId, { workoutId: s.workoutId, at: cur ? Math.min(cur.at, s.at) : s.at, score, weight: s.weight, reps: s.reps })
    best.set(s.exerciseId, per)
  }
  return new Map([...best].map(([id, per]) => [id, [...per.values()].sort((a, b) => a.at - b.at)]))
}

const isWeighted = (ex: Exercise | undefined, sessions: Session[]) => ex?.unit !== 'seconds' && sessions.every((s) => s.weight > 0)
const inRange = (at: number, from: number, to: number) => at >= from && at < to
const workoutsIn = (sets: SetEntry[], from: number, to: number) => new Set(sets.filter((s) => inRange(s.at, from, to)).map((s) => s.workoutId)).size

/** Regions that push and pull, for the balance check. */
const PUSH: RegionId[] = ['chest.upper', 'chest.mid', 'chest.lower', 'shoulders.front', 'shoulders.side', 'triceps.long', 'triceps.lateral']
const PULL: RegionId[] = ['back.lats', 'back.mid', 'shoulders.rear', 'biceps.curl', 'biceps.brachialis']
const sum = (totals: Partial<Record<RegionId, number>>, ids: RegionId[]) => ids.reduce((n, id) => n + (totals[id] ?? 0), 0)

/** Cardio that counts double towards WHO's weekly minutes (vigorous). */
const VIGOROUS: CardioType[] = ['run', 'hiit', 'skipping', 'stairs']

// ---------- The checks ----------

type Check = (c: Ctx) => Insight | Insight[] | null

interface Ctx {
  input: InsightInput
  period: Period
  /** The end that has actually happened (now, for a period in progress). */
  end: number
  /** Working sets before the end. */
  sets: SetEntry[]
  /** Working sets in the period. */
  inPeriod: SetEntry[]
  sessions: Map<string, Session[]>
  name: (id: string) => string
}

/** New personal bests in the period. */
const bests: Check = ({ input, period, end, name }) => {
  const prs = personalBests(input.sets, input.exercises).filter((p) => inRange(p.at, period.from, end))
  if (!prs.length) return null
  const top = [...prs].sort((a, b) => b.score / b.previous - a.score / a.previous)[0]
  const ex = input.exercises.get(top.exerciseId)
  const gain = top.score / top.previous - 1
  const what = setText(ex, top.weight, top.reps)
  const by = ex?.unit === 'seconds' || top.weight <= 0 ? `${Math.round(top.score - top.previous)} more than before` : `${pct(gain)} past your old best`
  return {
    id: `bests:${period.from}`,
    group: 'records',
    tone: 'win',
    title: prs.length === 1 ? `New best: ${name(top.exerciseId)} ${what}` : `${prs.length} new bests this ${unitWord(period)}`,
    body: prs.length === 1 ? `That's ${by}.` : `The biggest jump: ${lower(name(top.exerciseId))} ${what}, ${by}.`,
    score: Math.min(92, 70 + prs.length * 3 + Math.min(10, gain * 100)),
  }
}

/** The lift whose estimated max rose most (over the period, or the last 8 weeks for a week). */
const rising: Check = ({ input, period, end, sessions, name }) => {
  const from = period.kind === 'week' ? end - 8 * WEEK : period.from
  let best: { id: string; first: number; last: number; weeks: number } | null = null
  for (const [id, all] of sessions) {
    const list = all.filter((s) => inRange(s.at, from, end))
    const ex = input.exercises.get(id)
    if (list.length < 3 || !isWeighted(ex, list)) continue
    const spanWeeks = (list.at(-1)!.at - list[0].at) / WEEK
    if (spanWeeks < 2.5) continue
    const first = Math.max(...list.slice(0, 2).map((s) => s.score))
    const last = Math.max(...list.slice(-2).map((s) => s.score))
    if (last / first - 1 < 0.04) continue
    if (!best || last / first > best.last / best.first) best = { id, first, last, weeks: Math.max(3, Math.round(spanWeeks)) }
  }
  if (!best) return null
  const gain = best.last / best.first - 1
  return {
    id: `rising:${best.id}`,
    group: 'progress',
    tone: 'win',
    title: `${name(best.id)} up ${pct(gain)} in ${best.weeks} weeks`,
    body: `Estimated one-rep max went from ${kg(best.first)} to ${kg(best.last)}. Your fastest-rising lift.`,
    score: Math.min(85, 58 + gain * 100),
    link: '/summary',
  }
}

/**
 * A big lift that's still trained but hasn't gone up in 4+ weeks. Only big compound lifts (long rests): plenty
 * of people keep accessories at one weight on purpose. Only for the latest week.
 */
const stuck: Check = ({ input, period, end, sessions, name }) => {
  if (period.kind !== 'week') return null
  let worst: { id: string; weeks: number; max: number } | null = null
  for (const [id, all] of sessions) {
    const list = all.filter((s) => s.at < end)
    const ex = input.exercises.get(id)
    if ((ex?.restSec ?? 0) < 150 || list.length < 5 || !isWeighted(ex, list) || end - list.at(-1)!.at > 2 * WEEK) continue
    let max = -Infinity
    let lastRise = list[0].at
    for (const s of list) {
      if (s.score > max + 1e-9) {
        max = s.score
        lastRise = s.at
      }
    }
    const weeks = Math.floor((end - lastRise) / WEEK)
    const since = list.filter((s) => s.at > lastRise).length
    if (weeks < 4 || since < 3) continue
    if (!worst || weeks > worst.weeks) worst = { id, weeks, max }
  }
  if (!worst) return null
  return {
    id: `stuck:${worst.id}`,
    group: 'progress',
    tone: 'tip',
    title: `${name(worst.id)} hasn't gone up in ${worst.weeks} weeks`,
    body: `It's held at an estimated ${kg(worst.max)}. Try a lighter week, or a few weeks in a different rep range (say 4 × 8 instead of 4 × 5).`,
    score: Math.min(68, 50 + worst.weeks * 2),
  }
}

/** Pushing against pulling, and quads against hamstrings, over 4 weeks. */
const balance: Check = ({ input, end, sets }) => {
  const recent = sets.filter((s) => inRange(s.at, end - 4 * WEEK, end))
  const regions = setsPerRegion(recent, input.exercises)
  const push = sum(regions, PUSH)
  const pull = sum(regions, PULL)
  const out: Insight[] = []
  if (push + pull >= 24) {
    const r = push / Math.max(pull, 1)
    if (r >= 1.5 || r <= 1 / 1.5) {
      const more = r > 1 ? 'push' : 'pull'
      const ratio = r > 1 ? r : 1 / r
      out.push({
        id: `balance:${more}`,
        group: 'balance',
        tone: 'tip',
        title: `${more === 'push' ? 'Push' : 'Pull'} sets outnumber ${more === 'push' ? 'pull' : 'push'} ${round1(ratio)} to 1`,
        body: `${Math.round(push)} pushing and ${Math.round(pull)} pulling sets in 4 weeks. ${more === 'push' ? 'Add a row or pull-down to two of your days' : 'Add a press or dips to two of your days'} to even it out.`,
        score: Math.min(66, 46 + (ratio - 1.5) * 20),
      })
    }
  }
  const muscles = setsPerMuscle(recent, input.exercises)
  const quads = muscles.quads
  const hams = muscles.hamstrings
  if (quads >= 12 && quads / Math.max(hams, 1) >= 2) {
    out.push({
      id: 'balance:legs',
      group: 'balance',
      tone: 'tip',
      title: `Quads get ${hams < 1 ? 'all' : `${round1(quads / hams)}×`} the sets your hamstrings do`,
      body: `${Math.round(quads)} quad and ${Math.round(hams)} hamstring sets in 4 weeks. Leg curls or Romanian deadlifts even it out and look after your knees.`,
      score: 48,
    })
  }
  return out
}

/** Muscles with no sets for 3 weeks while you're training regularly. */
const skipped: Check = ({ input, end, sets }) => {
  const recent = sets.filter((s) => inRange(s.at, end - 3 * WEEK, end))
  if (workoutsIn(recent, end - 3 * WEEK, end) < 4) return null
  const totals = setsPerMuscle(recent, input.exercises)
  const none = MUSCLES.filter((m) => totals[m.id as MuscleId] < 0.5).map((m) => m.name)
  if (!none.length || none.length > 5) return null
  return {
    id: `skipped:${none.join(',')}`,
    group: 'balance',
    tone: 'tip',
    title: none.length === 1 ? `${none[0]}: no sets in 3 weeks` : `${list(none)}: no sets in 3 weeks`,
    body: `One exercise for ${none.length === 1 ? 'it' : 'each'} on any day is enough to get ${none.length === 1 ? 'it' : 'them'} back on the map.`,
    score: 44 + none.length * 3,
    link: '/summary',
  }
}

/** This period's sets against your usual (the 4 periods before), and all-time biggest weeks. */
const workload: Check = ({ input, period, end, sets, inPeriod }) => {
  if (period.kind !== 'week') return null
  const count = (from: number, to: number) => sets.filter((s) => inRange(s.at, from, to)).length
  const now = inPeriod.length
  if (now < 10) return null
  const before = [1, 2, 3, 4].map((i) => count(shiftWeek(period.from, -i), shiftWeek(period.from, -i + 1))).filter((n) => n > 0)
  const everyWeek = new Map<number, number>()
  for (const s of sets) everyWeek.set(startOfWeek(s.at), (everyWeek.get(startOfWeek(s.at)) ?? 0) + 1)
  const others = [...everyWeek].filter(([w]) => w !== period.from).map(([, n]) => n)
  const volume = Math.round(inPeriod.reduce((n, s) => n + setVolume(input.exercises.get(s.exerciseId), s), 0))
  if (others.length >= 3 && now > Math.max(...others)) {
    const like = likeLifting(volume)
    return {
      id: `workload:record:${period.from}`,
      group: 'records',
      tone: 'win',
      title: `Your biggest week yet: ${now} sets`,
      body: `${volume.toLocaleString('en-US')} kg lifted${like ? `, about as heavy as ${like}` : ''}.`,
      score: 74,
    }
  }
  if (before.length < 2) return null
  const usual = before.reduce((a, b) => a + b, 0) / before.length
  const change = now / usual - 1
  const finished = end >= period.to
  if (change >= 0.2)
    return { id: 'workload:up', group: 'habits', tone: 'win', title: `${now} sets, ${pct(change)} more than usual`, body: `Your usual week is about ${Math.round(usual)}.`, score: 40 }
  if (finished && change <= -0.25)
    return {
      id: 'workload:down',
      group: 'habits',
      tone: 'fact',
      title: `A lighter week: ${now} sets`,
      body: `About ${pct(-change)} under your usual ${Math.round(usual)}. Fine as a recovery week; get back to it next week.`,
      score: 30,
    }
  return null
}

/** Weekly streak: records and round numbers. */
const streak: Check = ({ input, end }) => {
  const run = streakRun(input.sets, Math.min(end, input.now))
  if (run.weeks < 2) return null
  // Longest ever: walk the weeks.
  const weeks = new Map<number, Set<number>>()
  for (const s of input.sets) {
    const w = startOfWeek(s.at)
    weeks.set(w, (weeks.get(w) ?? new Set()).add(s.workoutId))
  }
  let longest = 0
  let cur = 0
  const first = Math.min(...weeks.keys())
  for (let w = first; w <= startOfWeek(end); w = shiftWeek(w, 1)) {
    cur = (weeks.get(w)?.size ?? 0) >= 3 ? cur + 1 : 0
    longest = Math.max(longest, cur)
  }
  const record = run.weeks >= longest && run.weeks >= 3
  return {
    id: `streak:${run.weeks}`,
    group: 'records',
    tone: record ? 'win' : 'fact',
    title: record ? `Longest streak yet: ${run.weeks} weeks` : `${run.weeks}-week streak`,
    body: `${plural(run.weeks, 'week')} in a row with 3 or more workouts.${record ? '' : ` Your best is ${longest}.`}`,
    score: record ? 64 : 26,
  }
}

const WORKOUT_MARKS = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000]
const TONNE_MARKS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000]

/** Round numbers crossed in the period: total workouts, total tonnes. */
const milestones: Check = ({ input, period, end, sets }) => {
  const out: Insight[] = []
  const workoutsBefore = (t: number) => new Set(sets.filter((s) => s.at < t).map((s) => s.workoutId)).size
  const a = workoutsBefore(period.from)
  const b = workoutsBefore(end)
  const mark = [...WORKOUT_MARKS].reverse().find((m) => a < m && b >= m)
  if (mark) {
    const first = Math.min(...sets.map((s) => s.at))
    const since = new Date(first).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    out.push({ id: `milestone:workouts:${mark}`, group: 'records', tone: 'win', title: `Workout number ${mark}`, body: `${mark} workouts logged since ${since}.`, score: 80 })
  }
  const tonnes = (t: number) => sets.filter((s) => s.at < t).reduce((n, s) => n + setVolume(input.exercises.get(s.exerciseId), s), 0) / 1000
  const tA = tonnes(period.from)
  const tB = tonnes(end)
  const tMark = [...TONNE_MARKS].reverse().find((m) => tA < m && tB >= m)
  if (tMark) {
    const like = likeLifting(tMark * 1000)
    out.push({
      id: `milestone:tonnes:${tMark}`,
      group: 'records',
      tone: 'win',
      title: `${tMark.toLocaleString('en-US')} tonnes lifted, all time`,
      body: like ? `That's about as heavy as ${like}.` : 'Every set adds up.',
      score: 62,
    })
  }
  return out
}

/** Time between sets of the same exercise (from when each set was logged). */
const rest: Check = ({ input, period, end, sets }) => {
  const from = period.kind === 'week' ? end - 4 * WEEK : period.from
  const byWorkout = new Map<number, SetEntry[]>()
  for (const s of sets) if (inRange(s.at, from, end)) byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s])
  const all: number[] = []
  const big: number[] = []
  for (const list of byWorkout.values()) {
    list.sort((a, b) => a.at - b.at)
    for (let i = 1; i < list.length; i++) {
      if (list[i].exerciseId !== list[i - 1].exerciseId) continue
      const gap = (list[i].at - list[i - 1].at) / 1000
      if (gap < 20 || gap > 600) continue
      all.push(gap)
      if ((input.exercises.get(list[i].exerciseId)?.restSec ?? 0) >= 150) big.push(gap)
    }
  }
  if (all.length < 15) return null
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
  const m = median(all)
  const mb = big.length >= 6 ? median(big) : null
  if (mb !== null && mb < 100)
    return {
      id: 'rest:short',
      group: 'habits',
      tone: 'tip',
      title: `${clock(mb)} between sets on your big lifts`,
      body: 'Resting 2–3 minutes on squats, presses and deadlifts lets you keep more reps in later sets, which tends to build more strength and muscle.',
      score: 52,
    }
  return {
    id: 'rest:usual',
    group: 'habits',
    tone: 'fact',
    title: `You rest about ${clock(m)} between sets`,
    body: mb !== null ? `${clock(mb)} on the big lifts. Timed from when you log each set.` : 'Timed from when you log each set.',
    score: 22,
  }
}

/** How long sessions take, against the month before. */
const duration: Check = ({ input, period, end }) => {
  const len = (w: Workout) => (w.endedAt ? (w.endedAt - w.startedAt) / 60_000 : null)
  const lens = (from: number, to: number) =>
    input.workouts.filter((w) => inRange(w.startedAt, from, to)).map(len).filter((m): m is number => m !== null && m >= 10 && m <= 240)
  const now = lens(period.from, end)
  const before = lens(period.from - 4 * WEEK, period.from)
  if (now.length < 2 || before.length < 4) return null
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  const a = avg(now)
  const b = avg(before)
  if (Math.abs(a - b) < 8 || Math.abs(a / b - 1) < 0.15) return null
  const shorter = a < b
  return {
    id: `duration:${shorter ? 'down' : 'up'}`,
    group: 'habits',
    tone: 'fact',
    title: `Sessions ran ${Math.round(Math.abs(a - b))} minutes ${shorter ? 'shorter' : 'longer'}`,
    body: `${Math.round(a)} minutes on average, against ${Math.round(b)} over the 4 weeks before.`,
    score: 24,
  }
}

/** When you usually train. */
const timing: Check = ({ input, end }) => {
  const recent = input.workouts.filter((w) => inRange(w.startedAt, end - 8 * WEEK, end))
  if (recent.length < 8) return null
  const hour = (w: Workout) => new Date(w.startedAt).getHours()
  const buckets = [
    { label: 'Early bird', test: (h: number) => h < 9, when: 'before 9 am' },
    { label: 'Morning lifter', test: (h: number) => h >= 9 && h < 12, when: 'between 9 and noon' },
    { label: 'Afternoon lifter', test: (h: number) => h >= 12 && h < 17, when: 'between noon and 5 pm' },
    { label: 'Evening lifter', test: (h: number) => h >= 17, when: 'after 5 pm' },
  ]
  const top = buckets.map((b) => ({ ...b, n: recent.filter((w) => b.test(hour(w))).length })).sort((a, b) => b.n - a.n)[0]
  if (top.n / recent.length < 0.65) return null
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const byDay = days.map((d, i) => ({ d, n: recent.filter((w) => new Date(w.startedAt).getDay() === i).length })).sort((a, b) => b.n - a.n)[0]
  return {
    id: `timing:${top.label}`,
    group: 'habits',
    tone: 'fact',
    title: `${top.label}: ${top.n} of your last ${recent.length} sessions`,
    body: `They started ${top.when}. ${byDay.d} is your most regular day.`,
    score: 16,
  }
}

/** Body weight over the last 4 weeks (7-day trend), and how fast it's changing. */
const weight: Check = ({ input, end }) => {
  const recent = input.weights.filter((w) => inRange(dayStart(w.day), end - 28 * DAY, end)).sort((a, b) => a.day.localeCompare(b.day))
  if (recent.length < 6) return null
  const slope = trendPerWeek(recent)
  if (slope === null) return null
  const latest = recent.at(-1)!.kg
  const share = Math.abs(slope) / latest
  if (Math.abs(slope) < 0.1)
    return { id: 'weight:steady', group: 'body', tone: 'fact', title: `Weight steady around ${kg(latest)}`, body: 'Less than 0.1 kg a week either way over 4 weeks.', score: 22, link: '/body' }
  const down = slope < 0
  if (down && share > 0.01)
    return {
      id: 'weight:fast',
      group: 'body',
      tone: 'tip',
      title: `Down ${kg(-slope)} a week`,
      body: `That's over 1% of your weight a week, faster than the 0.5–1% usually advised. Keep protein high so the weight lost is fat, not muscle.`,
      score: 54,
      link: '/body',
    }
  return {
    id: `weight:${down ? 'down' : 'up'}`,
    group: 'body',
    tone: 'fact',
    title: `${down ? 'Down' : 'Up'} ${kg(Math.abs(slope))} a week`,
    body: `Over the last 4 weeks of weigh-ins; you're at ${kg(latest)} now.`,
    score: 34,
    link: '/body',
  }
}

/** Losing weight while lifts go up (or gaining both). */
const recomp: Check = ({ input, end, sessions, name }) => {
  const recent = input.weights.filter((w) => inRange(dayStart(w.day), end - 42 * DAY, end)).sort((a, b) => a.day.localeCompare(b.day))
  if (recent.length < 8) return null
  const slope = trendPerWeek(recent)
  if (slope === null || Math.abs(slope) < 0.15) return null
  const up: string[] = []
  for (const [id, all] of sessions) {
    const list = all.filter((s) => inRange(s.at, end - 6 * WEEK, end))
    if (list.length < 3 || !isWeighted(input.exercises.get(id), list)) continue
    const first = Math.max(...list.slice(0, 2).map((s) => s.score))
    const last = Math.max(...list.slice(-2).map((s) => s.score))
    if (last / first - 1 >= 0.03) up.push(id)
  }
  if (up.length < 2) return null
  const change = (recent.at(-1)!.kg - recent[0].kg)
  const lifts = up.slice(0, 2).map((id) => lower(name(id)))
  if (slope < 0)
    return {
      id: 'recomp:cut',
      group: 'body',
      tone: 'win',
      title: 'Losing weight, getting stronger',
      body: `${kg(Math.abs(change))} down in 6 weeks while your ${list(lifts)} went up. That's what keeping your muscle looks like.`,
      score: 78,
    }
  return {
    id: 'recomp:gain',
    group: 'body',
    tone: 'fact',
    title: 'Gaining weight and strength',
    body: `Up ${kg(change)} in 6 weeks, with your ${list(lifts)} rising too.`,
    score: 46,
  }
}

/** Protein: days on target, and rest days against training days. */
const protein: Check = ({ input, period, end }) => {
  const meals = input.meals.filter((m) => inRange(dayStart(m.day), period.from, end))
  const byDay = new Map<string, number>()
  for (const m of meals) byDay.set(m.day, (byDay.get(m.day) ?? 0) + m.protein)
  // Today is still going.
  byDay.delete(dayKey(input.now))
  if (byDay.size < 3) return null
  const latest = input.weights.filter((w) => dayStart(w.day) < end).sort((a, b) => a.day.localeCompare(b.day)).at(-1)?.kg
  const target = proteinTarget(latest, input.gramsPerKg ?? DEFAULT_G_PER_KG)
  const days = [...byDay]
  const onTarget = days.filter(([, g]) => g >= target).length
  const trainedDays = new Set(input.sets.filter((s) => inRange(s.at, period.from, end)).map((s) => dayKey(s.at)))
  const train = days.filter(([d]) => trainedDays.has(d)).map(([, g]) => g)
  const restDays = days.filter(([d]) => !trainedDays.has(d)).map(([, g]) => g)
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  if (train.length >= 2 && restDays.length >= 2 && avg(restDays) < avg(train) * 0.8)
    return {
      id: 'protein:rest-days',
      group: 'food',
      tone: 'tip',
      title: `Protein drops ${Math.round(avg(train) - avg(restDays))} g on rest days`,
      body: `${Math.round(avg(restDays))} g on rest days against ${Math.round(avg(train))} g when you train. Muscles rebuild on rest days too, so aim for your ${target} g every day.`,
      score: 50,
      link: '/body?tab=food',
    }
  const all = onTarget === days.length
  return {
    id: `protein:${all ? 'all' : 'some'}`,
    group: 'food',
    tone: all && days.length >= 5 ? 'win' : 'fact',
    title: `Protein on target ${onTarget} of ${days.length} days`,
    body: `Your target is ${target} g a day; you averaged ${Math.round(avg(days.map(([, g]) => g)))} g on the days you logged.`,
    score: all && days.length >= 5 ? 48 : 30,
    link: '/body?tab=food',
  }
}

/** Active minutes against WHO's 150 a week (only for people who log cardio or sport). */
const activeMinutes: Check = ({ input, period, end }) => {
  if (period.kind !== 'week') return null
  const active = input.cardio.filter((c) => (GROUP_OF[c.type] ?? 'sport') !== 'yoga')
  if (!active.some((c) => inRange(c.at, end - 4 * WEEK, end))) return null
  const week = active.filter((c) => inRange(c.at, period.from, end))
  const minutes = Math.round(week.reduce((n, c) => n + c.minutes * (VIGOROUS.includes(c.type) ? 2 : 1), 0))
  if (minutes >= 150)
    return {
      id: 'active:met',
      group: 'cardio',
      tone: 'win',
      title: `${minutes} active minutes: WHO's 150 done`,
      body: 'WHO recommends 150–300 minutes of moderate activity a week; a vigorous minute (running, HIIT) counts double.',
      score: minutes >= 300 ? 46 : 40,
      link: '/body?tab=cardio',
    }
  if (end < period.to && minutes >= 60)
    return {
      id: 'active:close',
      group: 'cardio',
      tone: 'tip',
      title: `${minutes} of 150 active minutes so far`,
      body: `${150 - minutes} more this week, a brisk walk or two, gets you to WHO's weekly amount. Running minutes count double.`,
      score: 42,
      link: '/body?tab=cardio',
    }
  return null
}

/** Running pace over the last 8 weeks (runs of 3 km or more). */
const pace: Check = ({ input, end }) => {
  const runs = input.cardio
    .filter((c) => c.type === 'run' && (c.distanceKm ?? 0) >= 3 && inRange(c.at, end - 8 * WEEK, end))
    .sort((a, b) => a.at - b.at)
  if (runs.length < 3) return null
  const secPerKm = (c: CardioEntry) => (c.minutes * 60) / c.distanceKm!
  const first = Math.min(...runs.slice(0, 2).map(secPerKm))
  const last = Math.min(...runs.slice(-2).map(secPerKm))
  if (first / last - 1 < 0.03) return null
  const weeks = Math.max(2, Math.round((runs.at(-1)!.at - runs[0].at) / WEEK))
  return {
    id: 'pace:faster',
    group: 'cardio',
    tone: 'win',
    title: `Running pace down to ${clock(last)} per km`,
    body: `From ${clock(first)} per km ${weeks} weeks ago: ${Math.round(first - last)} seconds faster for every kilometre.`,
    score: 56,
    link: '/body?tab=cardio',
  }
}

/** Yoga this period: a record week, or what you did. */
const yoga: Check = ({ input, period, end }) => {
  const isYoga = (c: CardioEntry) => (GROUP_OF[c.type] ?? 'sport') === 'yoga'
  const now = input.cardio.filter((c) => isYoga(c) && inRange(c.at, period.from, end))
  if (!now.length) return null
  const minutes = Math.round(now.reduce((n, c) => n + c.minutes, 0))
  if (period.kind === 'week') {
    const weeks = new Map<number, number>()
    for (const c of input.cardio) if (isYoga(c) && c.at < period.from) weeks.set(startOfWeek(c.at), (weeks.get(startOfWeek(c.at)) ?? 0) + c.minutes)
    if (weeks.size >= 2 && minutes > Math.max(...weeks.values()))
      return { id: `yoga:record:${period.from}`, group: 'yoga', tone: 'win', title: `Your most yoga in a week: ${minutes} min`, body: `Across ${plural(now.length, 'session')}.`, score: 44, link: '/body?tab=yoga' }
  }
  const flows = [...new Set(now.map((c) => c.title).filter(Boolean))]
  return {
    id: 'yoga:done',
    group: 'yoga',
    tone: 'fact',
    title: `${minutes} minutes of yoga`,
    body: `${plural(now.length, 'session')}${flows.length ? `, including ${list(flows.slice(0, 2) as string[])}` : ''}.`,
    score: 18,
    link: '/body?tab=yoga',
  }
}

const CHECKS: Check[] = [bests, rising, stuck, balance, skipped, workload, streak, milestones, rest, duration, timing, weight, recomp, protein, activeMinutes, pace, yoga]

/** Every insight for a period, most interesting first. */
export function insightsFor(input: InsightInput, period: Period): Insight[] {
  const end = Math.min(period.to, input.now)
  if (end <= period.from) return []
  const sets = input.sets.filter((s) => !s.warmup && s.at < end)
  const ctx: Ctx = {
    input,
    period,
    end,
    sets,
    inPeriod: sets.filter((s) => s.at >= period.from),
    sessions: sessionsByExercise(sets, input.exercises),
    name: (id) => input.exercises.get(id)?.name ?? id,
  }
  const out: Insight[] = []
  for (const check of CHECKS) {
    const r = check(ctx)
    if (r) out.push(...(Array.isArray(r) ? r : [r]))
  }
  return out.sort((a, b) => b.score - a.score)
}

/**
 * The best `n`: one per group, with a win among them when there is one, and (when given) last report's picks
 * pushed down so the same finding doesn't headline two weeks running.
 */
export function pickTop(all: Insight[], n = 3, shownBefore: ReadonlySet<string> = new Set()): Insight[] {
  const ranked = all.map((i) => ({ i, s: i.score - (shownBefore.has(i.id) ? 25 : 0) })).sort((a, b) => b.s - a.s)
  const out: Insight[] = []
  const groups = new Set<InsightGroup>()
  for (const { i } of ranked) {
    if (out.length >= n) break
    if (groups.has(i.group)) continue
    out.push(i)
    groups.add(i.group)
  }
  const win = ranked.find(({ i }) => i.tone === 'win')?.i
  if (win && !out.some((i) => i.tone === 'win') && out.length === n) out[n - 1] = win
  return out
}

export interface WeekReport {
  top: Insight[]
  all: Insight[]
}

/** A week's report: its top insights (not repeating last week's headliners) and the rest. */
export function weekReport(input: InsightInput, weekStart: number): WeekReport {
  const all = insightsFor(input, { kind: 'week', from: weekStart, to: endOfWeek(weekStart) })
  const prevStart = shiftWeek(weekStart, -1)
  const before = new Set(pickTop(insightsFor(input, { kind: 'week', from: prevStart, to: weekStart })).map((i) => i.id))
  const top = pickTop(all, 3, before)
  return { top, all: [...top, ...all.filter((i) => !top.includes(i))] }
}
