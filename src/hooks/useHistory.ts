import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, type SetEntry, type WeightEntry, type Workout } from '../db'
import { progress, type Progress } from '../lib/gamify'
import { useExerciseMap } from './useData'

export interface History {
  workouts: Workout[]
  sets: SetEntry[]
  weights: WeightEntry[]
}

/** Everything you've logged, live. `undefined` while loading. */
export function useHistory(): History | undefined {
  return useLiveQuery(async () => {
    const [workouts, sets, weights] = await Promise.all([
      db.workouts.orderBy('startedAt').toArray(),
      db.sets.orderBy('at').toArray(),
      db.weights.orderBy('day').toArray(),
    ])
    return { workouts, sets, weights }
  }, [])
}

/** XP, level, streak, quests and badges, recomputed when history changes. */
export function useProgress(now: number): Progress | undefined {
  const history = useHistory()
  const exercises = useExerciseMap()
  return useMemo(() => (history ? progress({ ...history, exercises, now }) : undefined), [history, exercises, now])
}
