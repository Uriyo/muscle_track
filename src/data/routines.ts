export type RoutineId = 'push' | 'pull' | 'legs'

export interface Routine {
  id: RoutineId
  name: string
  /** Used the first time. After that, a routine starts with the exercises you did last time. */
  exerciseIds: string[]
}

export const ROUTINES: Routine[] = [
  {
    id: 'push',
    name: 'Push',
    exerciseIds: [
      'bench-press',
      'incline-db-press',
      'overhead-press',
      'lateral-raise',
      'dips',
      'overhead-triceps-extension',
    ],
  },
  {
    id: 'pull',
    name: 'Pull',
    exerciseIds: [
      'lat-pulldown',
      'cable-row',
      'reverse-fly',
      'barbell-curl',
      'hammer-curl',
      'wrist-curl',
      'reverse-curl',
    ],
  },
  {
    id: 'legs',
    name: 'Legs',
    exerciseIds: [
      'squat',
      'romanian-deadlift',
      'leg-curl',
      'hip-thrust',
      'standing-calf-raise',
      'seated-calf-raise',
      'hanging-leg-raise',
    ],
  },
]

export const ROUTINE_BY_ID = new Map(ROUTINES.map((r) => [r.id, r]))

/** Push → Pull → Legs → Push … based on the last routine you finished. */
export function nextRoutineId(lastFinished: RoutineId | undefined): RoutineId {
  if (!lastFinished) return 'push'
  const i = ROUTINES.findIndex((r) => r.id === lastFinished)
  return ROUTINES[(i + 1) % ROUTINES.length].id
}
