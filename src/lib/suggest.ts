import type { Exercise } from '../data/exercises'

export interface SetValues {
  weight: number
  reps: number
  warmup: boolean
}

/**
 * What to pre-fill for the next set of an exercise.
 *
 * - First set: the first set from last time.
 * - While you're following last time's weights (or just did a warm-up): last time's next set.
 * - Once you change weight, or go past last time's set count: repeat your last working values.
 */
export function suggestNextSet(current: SetValues[], previous: SetValues[], fallback: SetValues): SetValues {
  const n = current.length
  const prev = previous[n]
  if (n === 0) return valuesOf(prev ?? fallback)

  const last = current[n - 1]
  const followingLastTime = current.every((s, i) => previous[i] !== undefined && previous[i].weight === s.weight)
  if (prev && (last.warmup || followingLastTime)) return valuesOf(prev)

  return { weight: last.weight, reps: last.reps, warmup: false }
}


/** Just the editable values; logged sets also carry ids and timestamps that must not be copied. */
function valuesOf({ weight, reps, warmup }: SetValues): SetValues {
  return { weight, reps, warmup }
}

/** Starting values the first time you do an exercise: an empty bar, light dumbbells, etc. */
/** Starting values the first time. With a routine target, aim for the top of its range with a light weight. */
export function firstTimeDefaults(ex: Exercise, targetReps?: readonly [number, number]): SetValues {
  const weight = { barbell: 20, dumbbell: 10, cable: 20, machine: 20, bodyweight: 0 }[ex.equipment]
  return { weight, reps: targetReps?.[1] ?? (ex.unit === 'seconds' ? 30 : 10), warmup: false }
}
