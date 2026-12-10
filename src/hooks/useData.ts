import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { BUILTIN_EXERCISES, type Exercise } from '../data/exercises'
import { db, type Workout } from '../db'
import { getActiveWorkout } from '../lib/workouts'

/** Built-in exercises plus the ones you created. */
export function useExerciseMap(): Map<string, Exercise> {
  const custom = useLiveQuery(() => db.exercises.toArray(), [], [] as Exercise[])
  return useMemo(() => new Map([...BUILTIN_EXERCISES, ...custom].map((e) => [e.id, e])), [custom])
}

/** The workout in progress: `undefined` while loading, `null` if none. */
export function useActiveWorkout(): Workout | null | undefined {
  return useLiveQuery(async () => (await getActiveWorkout()) ?? null, [])
}

/** Current time, refreshed every `intervalMs`. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}
