import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import type { SetEntry } from '../db'
import { bodyHeat } from '../lib/heat'
import { endOfWeek, shiftWeek } from '../lib/time'
import { perWeek, setsPerMuscle, setsPerRegion } from '../lib/volume'
import { setsBetween } from '../lib/workouts'
import { useExerciseMap } from './useData'

/**
 * Sets per muscle and per body part for the week starting `weekStart`, or, with
 * `weeks` > 1, the average week across that many weeks ending with it.
 */
export function useWeekVolume(weekStart: number, weeks = 1) {
  const exercises = useExerciseMap()
  const from = shiftWeek(weekStart, -(weeks - 1))
  const to = endOfWeek(weekStart)
  const sets = useLiveQuery(() => setsBetween(from, to), [from, to])

  return useMemo(() => {
    const list: SetEntry[] = sets ?? []
    const muscles = perWeek(setsPerMuscle(list, exercises), weeks)
    const regions = perWeek(setsPerRegion(list, exercises), weeks)
    return {
      loaded: sets !== undefined,
      muscles,
      regions,
      heat: bodyHeat(regions, muscles),
      workingSets: list.filter((s) => !s.warmup).length / weeks,
      workouts: new Set(list.map((s) => s.workoutId)).size,
    }
  }, [sets, exercises, weeks])
}
