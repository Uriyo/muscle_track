import type { Exercise } from '../data/exercises'
import { MUSCLES, muscleOf, type MuscleId, type RegionId } from '../data/muscles'

export interface CountableSet {
  exerciseId: string
  warmup: boolean
}

export type MuscleTotals = Record<MuscleId, number>
export type RegionTotals = Partial<Record<RegionId, number>>

/**
 * How much one working set of this exercise counts toward each muscle:
 * 1 for a main muscle, 0.5 for a helper muscle. A muscle never gets more than 1
 * from a single set, even if the exercise hits two of its parts.
 */
export function muscleCredit(ex: Exercise): Partial<MuscleTotals> {
  const out: Partial<MuscleTotals> = {}
  for (const r of ex.secondary) out[muscleOf(r)] = 0.5
  for (const r of ex.primary) out[muscleOf(r)] = 1
  return out
}

export function regionCredit(ex: Exercise): RegionTotals {
  const out: RegionTotals = {}
  for (const r of ex.secondary) out[r] = 0.5
  for (const r of ex.primary) out[r] = 1
  return out
}

export function emptyMuscleTotals(): MuscleTotals {
  return Object.fromEntries(MUSCLES.map((m) => [m.id, 0])) as MuscleTotals
}

/** Working sets per muscle. Warm-ups and unknown exercises don't count. */
export function setsPerMuscle(sets: CountableSet[], exercises: Map<string, Exercise>): MuscleTotals {
  const totals = emptyMuscleTotals()
  for (const s of sets) {
    if (s.warmup) continue
    const ex = exercises.get(s.exerciseId)
    if (!ex) continue
    for (const [m, credit] of Object.entries(muscleCredit(ex))) {
      totals[m as MuscleId] += credit
    }
  }
  return totals
}

export function setsPerRegion(sets: CountableSet[], exercises: Map<string, Exercise>): RegionTotals {
  const totals: RegionTotals = {}
  for (const s of sets) {
    if (s.warmup) continue
    const ex = exercises.get(s.exerciseId)
    if (!ex) continue
    for (const [r, credit] of Object.entries(regionCredit(ex))) {
      const id = r as RegionId
      totals[id] = (totals[id] ?? 0) + credit
    }
  }
  return totals
}

/** Totals divided by a number of weeks (for "average week" views). */
export function perWeek<T extends Partial<Record<string, number>>>(totals: T, weeks: number): T {
  if (weeks <= 1) return totals
  const out: Partial<Record<string, number>> = {}
  for (const [k, v] of Object.entries(totals)) out[k] = (v ?? 0) / weeks
  return out as T
}
