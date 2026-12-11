// Motivation layer: XP, levels, weekly streak, quests, personal bests and badges.
// Everything is derived from your history (nothing extra is stored), so it's the same on
// every device and can't drift.

import type { Exercise } from '../data/exercises'
import { MUSCLES, REGION_BY_ID, WEEKLY_TARGET, muscleOf, type RegionId } from '../data/muscles'
import type { SetEntry, WeightEntry, Workout } from '../db'
import { partTarget } from './heat'
import { setScore, setVolume } from './summary'
import { endOfWeek, shiftWeek, startOfWeek } from './time'
import { setsPerMuscle, setsPerRegion } from './volume'

export const XP = { workout: 50, set: 10, warmup: 2, pr: 100, weighIn: 15, quest: 150, badge: 200 }
export const WEEKLY_WORKOUT_GOAL = 3

/** Total XP needed to reach `level` (level 1 starts at 0): 0, 250, 750, 1500, 2500… */
export function levelThreshold(level: number): number {
  return (250 * level * (level - 1)) / 2
}

export function levelFor(xp: number): { level: number; from: number; to: number } {
  let level = 1
  while (levelThreshold(level + 1) <= xp) level++
  return { level, from: levelThreshold(level), to: levelThreshold(level + 1) }
}

export interface PersonalBest {
  exerciseId: string
  workoutId: number
  at: number
  weight: number
  reps: number
  score: number
  previous: number
}

/**
 * Sessions where an exercise beat its previous best (one per exercise per workout).
 * The first session of an exercise sets the baseline and isn't a record.
 */
export function personalBests(sets: SetEntry[], exercises: Map<string, Exercise>): PersonalBest[] {
  const byWorkout = new Map<number, SetEntry[]>()
  for (const s of [...sets].sort((a, b) => a.at - b.at)) {
    if (s.warmup) continue
    byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s])
  }
  const best = new Map<string, number>()
  const out: PersonalBest[] = []
  for (const [workoutId, list] of byWorkout) {
    const top = new Map<string, SetEntry>()
    for (const s of list) {
      const ex = exercises.get(s.exerciseId)
      const cur = top.get(s.exerciseId)
      if (!cur || setScore(ex, s.weight, s.reps) > setScore(ex, cur.weight, cur.reps)) top.set(s.exerciseId, s)
    }
    for (const [exerciseId, s] of top) {
      const score = setScore(exercises.get(exerciseId), s.weight, s.reps)
      const previous = best.get(exerciseId)
      if (previous !== undefined && score > previous + 1e-9) {
        out.push({ exerciseId, workoutId, at: s.at, weight: s.weight, reps: s.reps, score, previous })
      }
      if (previous === undefined || score > previous) best.set(exerciseId, score)
    }
  }
  return out
}

/** Best score for an exercise across the given sets (working sets only). */
export function bestScore(sets: SetEntry[], ex: Exercise): number | undefined {
  let best: number | undefined
  for (const s of sets) {
    if (s.warmup || s.exerciseId !== ex.id) continue
    const score = setScore(ex, s.weight, s.reps)
    if (best === undefined || score > best) best = score
  }
  return best
}

export interface Quest {
  id: string
  title: string
  detail: string
  value: number
  target: number
  done: boolean
}

/** The part with the least work over the 4 weeks before `weekStart`, relative to its target. */
export function weakSpot(sets: SetEntry[], exercises: Map<string, Exercise>, weekStart: number): RegionId {
  const from = shiftWeek(weekStart, -4)
  const prior = sets.filter((s) => s.at >= from && s.at < weekStart)
  if (prior.length === 0) return 'shoulders.rear' // "the one people forget the most"
  const regions = setsPerRegion(prior, exercises)
  let worst: RegionId = 'shoulders.rear'
  let worstRatio = Infinity
  for (const m of MUSCLES) {
    for (const r of m.regions) {
      const ratio = (regions[r.id] ?? 0) / 4 / partTarget(m.id === 'hamstrings' ? 'hamstrings' : r.id)
      if (ratio < worstRatio) {
        worstRatio = ratio
        worst = r.id
      }
    }
  }
  return worst
}

export function weeklyQuests(sets: SetEntry[], exercises: Map<string, Exercise>, weekStart: number): Quest[] {
  const end = endOfWeek(weekStart)
  const week = sets.filter((s) => s.at >= weekStart && s.at < end)
  const workouts = new Set(week.map((s) => s.workoutId)).size
  const muscles = setsPerMuscle(week, exercises)
  const hit = MUSCLES.filter((m) => muscles[m.id] > 0).length
  const spot = weakSpot(sets, exercises, weekStart)
  const region = REGION_BY_ID.get(spot)
  const spotTarget = Math.max(3, Math.ceil(spot.startsWith('hamstrings') ? WEEKLY_TARGET.min / 2 : partTarget(spot)))
  const spotSets = spot.startsWith('hamstrings') ? muscles.hamstrings : (setsPerRegion(week, exercises)[spot] ?? 0)

  return [
    {
      id: 'train-3',
      title: `Train ${WEEKLY_WORKOUT_GOAL} times`,
      detail: 'Keeps your weekly streak going',
      value: Math.min(workouts, WEEKLY_WORKOUT_GOAL),
      target: WEEKLY_WORKOUT_GOAL,
      done: workouts >= WEEKLY_WORKOUT_GOAL,
    },
    {
      id: 'all-11',
      title: 'Hit all 11 muscles',
      detail: 'At least one set each',
      value: hit,
      target: MUSCLES.length,
      done: hit === MUSCLES.length,
    },
    {
      id: `weak-${spot}`,
      title: `${region?.name ?? 'Weak spot'}: ${spotTarget} sets`,
      detail: `Your least-trained part lately. ${region?.hint ?? ''}`.trim(),
      value: Math.min(spotSets, spotTarget),
      target: spotTarget,
      done: spotSets >= spotTarget,
    },
  ]
}

/**
 * Weeks in a row (counting back from now) with at least the weekly workout goal, and the start of the latest
 * week that counted (this week once it has, otherwise last week; null with no streak).
 */
export function streakRun(sets: Pick<SetEntry, 'at' | 'workoutId'>[], now: number): { weeks: number; lastWeek: number | null } {
  const workoutsIn = (start: number) =>
    new Set(sets.filter((s) => s.at >= start && s.at < endOfWeek(start)).map((s) => s.workoutId)).size
  let week = startOfWeek(now)
  // This week still counts as alive until it's over.
  if (workoutsIn(week) < WEEKLY_WORKOUT_GOAL) week = shiftWeek(week, -1)
  const lastWeek = week
  let streak = 0
  while (workoutsIn(week) >= WEEKLY_WORKOUT_GOAL) {
    streak++
    week = shiftWeek(week, -1)
  }
  return { weeks: streak, lastWeek: streak ? lastWeek : null }
}

/** Weeks in a row (counting back from now) with at least the weekly workout goal. */
export function weeklyStreak(sets: SetEntry[], now: number): number {
  return streakRun(sets, now).weeks
}

export interface Badge {
  id: string
  name: string
  detail: string
  value: number
  target: number
  earned: boolean
}

export interface Progress {
  xp: number
  level: number
  levelFrom: number
  levelTo: number
  streakWeeks: number
  quests: Quest[]
  badges: Badge[]
  bests: PersonalBest[]
  workouts: number
  volumeKg: number
}

interface Input {
  workouts: Workout[]
  sets: SetEntry[]
  weights: WeightEntry[]
  exercises: Map<string, Exercise>
  now: number
}

function regionSets(sets: SetEntry[], exercises: Map<string, Exercise>, test: (r: RegionId) => boolean): number {
  return sets.filter((s) => !s.warmup && exercises.get(s.exerciseId)?.primary.some(test)).length
}

function longestWeighInRun(weights: WeightEntry[]): number {
  const days = new Set(weights.map((w) => w.day))
  let best = 0
  for (const day of days) {
    const [y, m, d] = day.split('-').map(Number)
    const prev = new Date(y, m - 1, d - 1)
    const prevKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(prev.getDate()).padStart(2, '0')}`
    if (days.has(prevKey)) continue // not the start of a run
    let run = 0
    const cur = new Date(y, m - 1, d)
    for (;;) {
      const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`
      if (!days.has(key)) break
      run++
      cur.setDate(cur.getDate() + 1)
    }
    best = Math.max(best, run)
  }
  return best
}

export function progress({ workouts, sets, weights, exercises, now }: Input): Progress {
  const finished = workouts.filter((w) => w.endedAt)
  const working = sets.filter((s) => !s.warmup)
  const bests = personalBests(sets, exercises)
  const volumeKg = Math.round(sets.reduce((sum, s) => sum + setVolume(exercises.get(s.exerciseId), s), 0))

  // Per-week facts for quests and week badges.
  const weekStarts = [...new Set(sets.map((s) => startOfWeek(s.at)))].sort((a, b) => a - b)
  let questsDone = 0
  let fullBodyWeeks = 0
  let balancedWeeks = 0
  let calfWeeks = 0
  for (const start of weekStarts) {
    if (start < startOfWeek(now)) questsDone += weeklyQuests(sets, exercises, start).filter((q) => q.done).length
    const week = sets.filter((s) => s.at >= start && s.at < endOfWeek(start))
    const m = setsPerMuscle(week, exercises)
    if (MUSCLES.every((x) => m[x.id] > 0)) fullBodyWeeks++
    if (MUSCLES.every((x) => m[x.id] >= WEEKLY_TARGET.min)) balancedWeeks++
    const calfDays = new Set(
      week.filter((s) => !s.warmup && exercises.get(s.exerciseId)?.primary.some((r) => muscleOf(r) === 'calves')).map((s) => new Date(s.at).toDateString()),
    ).size
    if (calfDays >= 3) calfWeeks++
  }

  const streakWeeks = weeklyStreak(sets, now)
  let bestStreak = 0
  for (let i = 0, run = 0; i < weekStarts.length; i++) {
    const start = weekStarts[i]
    const n = new Set(sets.filter((s) => s.at >= start && s.at < endOfWeek(start)).map((s) => s.workoutId)).size
    const consecutive = i > 0 && shiftWeek(weekStarts[i - 1], 1) === start
    run = n >= WEEKLY_WORKOUT_GOAL ? (consecutive ? run + 1 : 1) : 0
    bestStreak = Math.max(bestStreak, run)
  }

  const badgeDefs: [string, string, string, number, number][] = [
    ['first', 'First rep', 'Finish your first workout', finished.length, 1],
    ['regular', 'Regular', 'Finish 10 workouts', finished.length, 10],
    ['committed', 'Committed', 'Finish 50 workouts', finished.length, 50],
    ['centurion', 'Centurion', 'Finish 100 workouts', finished.length, 100],
    ['ton', 'One tonne', 'Lift 1,000 kg in total', volumeKg, 1_000],
    ['ten-tonnes', 'Ten tonnes', 'Lift 10,000 kg in total', volumeKg, 10_000],
    ['hundred-tonnes', 'Hundred tonnes', 'Lift 100,000 kg in total', volumeKg, 100_000],
    ['new-best', 'New best', 'Beat a personal best', bests.length, 1],
    ['record-breaker', 'Record breaker', 'Beat 10 personal bests', bests.length, 10],
    ['full-body', 'Full body', 'Train all 11 muscles in one week', fullBodyWeeks, 1],
    ['balanced', 'Balanced', 'Get every muscle to 10 sets in one week', balancedWeeks, 1],
    ['rear-guard', 'Rear guard', '10 sets of rear-delt work, the part people forget', regionSets(sets, exercises, (r) => r === 'shoulders.rear'), 10],
    ['long-head', 'Long head', '10 sets of overhead triceps work', regionSets(sets, exercises, (r) => r === 'triceps.long'), 10],
    ['calf-week', 'Calf week', 'Train calves on 3 days in one week', calfWeeks, 1],
    ['streak-4', 'Four-week streak', `${WEEKLY_WORKOUT_GOAL}+ workouts a week, 4 weeks running`, bestStreak, 4],
    ['streak-12', 'Twelve-week streak', `${WEEKLY_WORKOUT_GOAL}+ workouts a week, 12 weeks running`, bestStreak, 12],
    ['weigh-week', 'Steady scale', 'Weigh in 7 days in a row', longestWeighInRun(weights), 7],
  ]
  const badges = badgeDefs.map(([id, name, detail, value, target]) => ({
    id,
    name,
    detail,
    value: Math.min(value, target),
    target,
    earned: value >= target,
  }))

  const xp =
    finished.length * XP.workout +
    working.length * XP.set +
    (sets.length - working.length) * XP.warmup +
    bests.length * XP.pr +
    new Set(weights.map((w) => w.day)).size * XP.weighIn +
    questsDone * XP.quest +
    badges.filter((b) => b.earned).length * XP.badge
  const { level, from, to } = levelFor(xp)

  return {
    xp,
    level,
    levelFrom: from,
    levelTo: to,
    streakWeeks,
    quests: weeklyQuests(sets, exercises, startOfWeek(now)),
    badges,
    bests,
    workouts: finished.length,
    volumeKg,
  }
}
