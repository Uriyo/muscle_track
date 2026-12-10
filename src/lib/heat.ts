import type { BodyPartKey } from '../data/bodyMap'
import { MUSCLES, MUSCLE_BY_ID, REGION_BY_ID, WEEKLY_TARGET, muscleOf } from '../data/muscles'
import type { MuscleTotals, RegionTotals } from './volume'

export type HeatLevel = 0 | 1 | 2 | 3 | 4

export const HEAT_LABELS: Record<HeatLevel, string> = {
  0: 'None',
  1: 'Light',
  2: 'Building',
  3: 'On target',
  4: 'Lots',
}

export interface PartHeat {
  part: BodyPartKey
  name: string
  hint: string
  /** Working sets per week. */
  sets: number
  /** This part's share of the weekly muscle target. */
  target: number
  level: HeatLevel
}

/**
 * Each part is held to its share of the muscle's weekly target, so a muscle split
 * into three parts (chest) isn't drowned out by a one-part muscle (quads).
 */
export function partTarget(part: BodyPartKey): number {
  if (part === 'hamstrings') return WEEKLY_TARGET.min
  const muscle = MUSCLE_BY_ID.get(muscleOf(part))
  return WEEKLY_TARGET.min / (muscle?.regions.length ?? 1)
}

export function heatLevel(sets: number, target: number): HeatLevel {
  if (sets <= 0) return 0
  const ratio = sets / target
  if (ratio < 0.5) return 1
  if (ratio < 1) return 2
  if (ratio < 2) return 3
  return 4
}

/** Heat for every part on the body map. */
export function bodyHeat(regions: RegionTotals, muscles: MuscleTotals): Map<BodyPartKey, PartHeat> {
  const out = new Map<BodyPartKey, PartHeat>()
  for (const m of MUSCLES) {
    if (m.id === 'hamstrings') {
      const target = partTarget('hamstrings')
      out.set('hamstrings', {
        part: 'hamstrings',
        name: 'Hamstrings',
        hint: 'Leg curls and Romanian deadlifts',
        sets: muscles.hamstrings,
        target,
        level: heatLevel(muscles.hamstrings, target),
      })
      continue
    }
    for (const r of m.regions) {
      const sets = regions[r.id] ?? 0
      const target = partTarget(r.id)
      const region = REGION_BY_ID.get(r.id)
      out.set(r.id, {
        part: r.id,
        name: region?.name ?? r.id,
        hint: region?.hint ?? '',
        sets,
        target,
        level: heatLevel(sets, target),
      })
    }
  }
  return out
}
