import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { BodyPartKey } from '../data/bodyMap'
import { hasDemo } from '../data/demos'
import type { RegionId } from '../data/muscles'
import { useActiveWorkout, useExerciseMap } from '../hooks/useData'
import { primeAudio } from '../lib/alerts'
import { addExerciseToWorkout, startWorkout } from '../lib/workouts'
import { ExerciseThumb } from './FormDemo'
import { Chevron, FormPanel } from './FormGuide'

const regionsOf = (part: BodyPartKey): RegionId[] => (part === 'hamstrings' ? ['hamstrings.curl', 'hamstrings.hinge'] : [part])

/** Under the body map: exercises that train the part you tapped, each with its form guide and a one-tap add. */
export function TrainPart({ part, name }: { part: BodyPartKey; name: string }) {
  const exercises = useExerciseMap()
  const active = useActiveWorkout()
  const navigate = useNavigate()
  const [openId, setOpenId] = useState<string | null>(null)
  const regions = regionsOf(part)
  const list = [...exercises.values()].filter((e) => e.primary.some((r) => regions.includes(r)))
  if (list.length === 0 || active === undefined) return null

  const add = async (exerciseId: string) => {
    primeAudio()
    const workoutId = active?.id ?? (await startWorkout())
    await addExerciseToWorkout(workoutId, exerciseId)
    navigate('/workout', { state: { focus: exerciseId } })
  }

  return (
    <div className="train-part">
      <p className="train-part-title">Exercises for {name.toLowerCase()}</p>
      <ul className="train-list">
        {list.map((e) => {
          const open = openId === e.id
          const inWorkout = !!active?.exerciseIds.includes(e.id)
          return (
            <li key={e.id} className="train-row">
              <div className="train-row-head">
                <ExerciseThumb exercise={e} size={40} />
                {hasDemo(e.id) ? (
                  <button
                    type="button"
                    className="train-row-name"
                    aria-expanded={open}
                    aria-controls={`train-${e.id}`}
                    onClick={() => setOpenId(open ? null : e.id)}
                  >
                    {e.name}
                    <Chevron open={open} />
                  </button>
                ) : (
                  <span className="train-row-name">{e.name}</span>
                )}
                <button type="button" className="train-add" onClick={() => void add(e.id)}>
                  {inWorkout ? 'Go to it' : active ? 'Add to workout' : 'Start with it'}
                </button>
              </div>
              {open && <FormPanel exercise={e} id={`train-${e.id}`} />}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
