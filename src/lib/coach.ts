// Calls the AI coach Edge Function (Gemini runs server-side; the key never reaches the app).

import type { Exercise } from '../data/exercises'
import { MUSCLES } from '../data/muscles'
import type { SetEntry, WeightEntry } from '../db'
import type { Insights, VoiceCommand, VoiceContext, WeekSummary } from '../../supabase/functions/_shared/coach.ts'
import { personalBests, weeklyStreak } from './gamify'
import { bodyHeat } from './heat'
import { weekStats } from './summary'
import { supabase } from './supabase'
import { endOfWeek, shiftWeek, weekLabel } from './time'
import { setsPerMuscle, setsPerRegion } from './volume'
import { dayStart, daysBetween, rollingAverage, trendPerWeek } from './weight'
import { formatSet } from './format'

export type { Insights, VoiceCommand, VoiceContext, WeekSummary }

async function call<T>(body: object): Promise<T> {
  if (!supabase) throw new Error('Cloud features are off in this build.')
  const { data, error } = await supabase.functions.invoke('coach', { body })
  if (error) {
    let message = 'The coach is unavailable right now.'
    try {
      const ctx = (error as { context?: Response }).context
      const j = ctx ? ((await ctx.json()) as { error?: string }) : undefined
      if (j?.error) message = j.error
    } catch {
      // keep the generic message
    }
    throw new Error(message)
  }
  return (data as { result: T }).result
}

export const getInsights = (summary: WeekSummary) => call<Insights>({ action: 'insights', summary })
export const parseWithCoach = (transcript: string, context: VoiceContext) =>
  call<VoiceCommand>({ action: 'voice', transcript, context })

/** What the coach sees about a week: numbers only, no names or account details. */
export function buildWeekSummary(
  weekStart: number,
  sets: SetEntry[],
  weights: WeightEntry[],
  exercises: Map<string, Exercise>,
  now: number,
  /** What the insight engine found this week (lib/insights.ts), for the coach to build on. */
  findings: string[] = [],
): WeekSummary {
  const end = endOfWeek(weekStart)
  const week = sets.filter((s) => s.at >= weekStart && s.at < end)
  const stats = weekStats(weekStart, sets, exercises)
  const prev = weekStats(shiftWeek(weekStart, -1), sets, exercises)
  const muscles = setsPerMuscle(week, exercises)
  const heat = bodyHeat(setsPerRegion(week, exercises), muscles)
  const prs = personalBests(sets, exercises).filter((p) => p.at >= weekStart && p.at < end)

  const upTo = weights.filter((w) => dayStart(w.day) < end)
  const avgs = rollingAverage(upTo)
  const latest = upTo.at(-1)
  const recent = upTo.filter((w) => latest && daysBetween(w.day, latest.day) < 28)

  return {
    week: weekLabel(weekStart, now),
    workouts: stats.workouts,
    workingSets: stats.workingSets,
    volumeKg: stats.volumeKg,
    muscles: Object.fromEntries(MUSCLES.map((m) => [m.id, Math.round(muscles[m.id] * 10) / 10])),
    untrainedParts: [...heat.values()].filter((h) => h.sets === 0).map((h) => h.name),
    prs: prs.map((p) => `${exercises.get(p.exerciseId)?.name ?? p.exerciseId} ${formatSet(exercises.get(p.exerciseId), p.weight, p.reps)}`),
    previousWeek: prev.workouts ? { workouts: prev.workouts, workingSets: prev.workingSets, volumeKg: prev.volumeKg } : undefined,
    weight: latest
      ? {
          latestKg: latest.kg,
          avg7Kg: Math.round((avgs.at(-1) ?? latest.kg) * 10) / 10,
          perWeekKg: (() => {
            const t = trendPerWeek(recent)
            return t === null ? null : Math.round(t * 100) / 100
          })(),
        }
      : undefined,
    streakWeeks: weeklyStreak(sets, now),
    ...(findings.length ? { findings } : {}),
  }
}
