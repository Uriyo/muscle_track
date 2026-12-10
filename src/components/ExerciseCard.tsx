import { useLiveQuery } from 'dexie-react-hooks'
import type { Exercise } from '../data/exercises'
import { REGION_BY_ID } from '../data/muscles'
import type { SetEntry } from '../db'
import { db } from '../db'
import { useRestTimer } from '../hooks/useRestTimer'
import { useToast } from '../hooks/useToast'
import { bestScore } from '../lib/gamify'
import { setScore } from '../lib/summary'
import { primeAudio, tapFeedback } from '../lib/alerts'
import { formatSet } from '../lib/format'
import { firstTimeDefaults, suggestNextSet, type SetValues } from '../lib/suggest'
import { formatDay } from '../lib/time'
import { logSet, previousSessionSets, removeExerciseFromWorkout } from '../lib/workouts'
import { FormGuide } from './FormGuide'
import { SetEditor } from './SetEditor'
import { SetList } from './SetList'

interface Props {
  workoutId: number
  exercise: Exercise
  sets: SetEntry[]
  expanded: boolean
  onExpand: () => void
}

export function ExerciseCard({ workoutId, exercise, sets, expanded, onExpand }: Props) {
  const rest = useRestTimer()
  const toast = useToast()
  // undefined = still loading, null = never done before
  const previous = useLiveQuery(() => previousSessionSets(exercise.id, workoutId), [exercise.id, workoutId])
  const previousSets = previous?.sets ?? []
  const suggestion = suggestNextSet(sets, previousSets, firstTimeDefaults(exercise))
  const workingCount = sets.filter((s) => !s.warmup).length
  const regions = exercise.primary.map((r) => REGION_BY_ID.get(r)?.name).join(', ')

  const lastTime =
    previous === undefined
      ? ''
      : previous === null
        ? sets.length === 0
          ? 'First time. Set your starting weight.'
          : ''
        : `Last time, ${formatDay(previous.at)}: ${previousSets
            .filter((s) => !s.warmup)
            .map((s) => formatSet(exercise, s.weight, s.reps))
            .join(', ')}`

  const log = async (values: SetValues) => {
    primeAudio()
    tapFeedback()
    // Personal best? Compare with every earlier workout and the sets already done today.
    const earlier = await db.sets.where('exerciseId').equals(exercise.id).filter((s) => s.workoutId !== workoutId).toArray()
    const before = bestScore(earlier, exercise)
    const today = bestScore(sets, exercise) ?? 0
    await logSet(workoutId, exercise.id, values)
    rest.start(values.warmup ? 60 : exercise.restSec, exercise.name)
    if (!values.warmup && before !== undefined && setScore(exercise, values.weight, values.reps) > Math.max(before, today) + 1e-9) {
      navigator.vibrate?.([40, 60, 40, 60, 120])
      toast({ text: `New best: ${exercise.name} ${formatSet(exercise, values.weight, values.reps)}`, tone: 'record' })
    }
  }

  if (!expanded) {
    return (
      <button type="button" className="ex-card collapsed" onClick={onExpand}>
        <span className="ex-card-title">{exercise.name}</span>
        <span className="ex-card-summary">
          {workingCount > 0
            ? sets
                .filter((s) => !s.warmup)
                .map((s) => formatSet(exercise, s.weight, s.reps))
                .join(', ')
            : regions}
        </span>
        <span className={`ex-card-count ${workingCount > 0 ? 'has-sets' : ''}`}>{workingCount}</span>
      </button>
    )
  }

  return (
    <section className="ex-card expanded" aria-label={exercise.name}>
      <header className="ex-card-head">
        <div>
          <h2 className="ex-card-title">{exercise.name}</h2>
          <p className="ex-card-muscles">{regions}</p>
        </div>
        {sets.length === 0 && (
          <button type="button" className="text-btn" onClick={() => void removeExerciseFromWorkout(workoutId, exercise.id)}>
            Remove
          </button>
        )}
      </header>

      {/* Opens by itself the first time you do an exercise. */}
      {previous !== undefined && <FormGuide exercise={exercise} defaultOpen={previous === null && sets.length === 0} />}

      {lastTime && <p className="ex-card-last">{lastTime}</p>}

      <SetList exercise={exercise} sets={sets} />

      <SetEditor
        key={`${sets.length}-${previous === undefined ? 'loading' : 'ready'}`}
        exercise={exercise}
        mode="next"
        initial={suggestion}
        onSubmit={log}
      />
    </section>
  )
}
