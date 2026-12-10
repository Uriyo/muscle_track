import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Stepper } from '../components/Stepper'
import type { Equipment, Exercise, SetUnit } from '../data/exercises'
import { MUSCLES, type RegionId } from '../data/muscles'
import { db } from '../db'
import { requestSync } from '../lib/sync'
import { addExerciseToWorkout, getActiveWorkout } from '../lib/workouts'

const EQUIPMENT: { id: Equipment; name: string }[] = [
  { id: 'barbell', name: 'Barbell' },
  { id: 'dumbbell', name: 'Dumbbell' },
  { id: 'cable', name: 'Cable' },
  { id: 'machine', name: 'Machine' },
  { id: 'bodyweight', name: 'Bodyweight' },
]

type Role = 'main' | 'helper' | null

export function NewExercise() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const addToWorkout = params.get('add') === '1'

  const [name, setName] = useState('')
  const [equipment, setEquipment] = useState<Equipment>('dumbbell')
  const [unit, setUnit] = useState<SetUnit>('reps')
  const [restSec, setRestSec] = useState(90)
  const [roles, setRoles] = useState<Partial<Record<RegionId, Role>>>({})
  const [error, setError] = useState('')

  // Tap once for main muscle, again for helper, a third time to clear.
  const cycle = (r: RegionId) =>
    setRoles((prev) => {
      const next: Role = prev[r] === 'main' ? 'helper' : prev[r] === 'helper' ? null : 'main'
      return { ...prev, [r]: next }
    })

  const primary = (Object.keys(roles) as RegionId[]).filter((r) => roles[r] === 'main')
  const secondary = (Object.keys(roles) as RegionId[]).filter((r) => roles[r] === 'helper')

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('Give the exercise a name.')
    if (primary.length === 0) return setError('Pick at least one main muscle so its sets get counted.')

    const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const exercise: Exercise = {
      id: `custom-${slug}-${Date.now().toString(36)}`,
      name: trimmed,
      equipment,
      primary,
      secondary,
      restSec,
      unit,
      custom: true,
      dirty: 1,
    }
    await db.exercises.add(exercise)
    requestSync()

    const active = addToWorkout ? await getActiveWorkout() : undefined
    if (active) {
      await addExerciseToWorkout(active.id, exercise.id)
      navigate('/workout', { replace: true })
    } else {
      navigate('/exercises', { replace: true })
    }
  }

  return (
    <form className="screen-pad new-exercise" onSubmit={(e) => void save(e)}>
      <h1 className="screen-title">New exercise</h1>

      <label className="field">
        <span className="field-label">Name</span>
        <input className="text-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Cable Y-raise" />
      </label>

      <fieldset className="field">
        <legend className="field-label">Equipment</legend>
        <div className="chip-row">
          {EQUIPMENT.map((eq) => (
            <button
              key={eq.id}
              type="button"
              className={`chip ${equipment === eq.id ? 'on' : ''}`}
              aria-pressed={equipment === eq.id}
              onClick={() => setEquipment(eq.id)}
            >
              {eq.name}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend className="field-label">Muscles</legend>
        <p className="field-help">Tap once for main muscle (counts as 1 set), twice for helper (counts as ½).</p>
        {MUSCLES.map((m) => (
          <div key={m.id} className="muscle-pick">
            <span className="muscle-pick-name">{m.name}</span>
            <div className="chip-row">
              {m.regions.map((r) => {
                const role = roles[r.id]
                return (
                  <button
                    key={r.id}
                    type="button"
                    className={`chip ${role === 'main' ? 'on' : role === 'helper' ? 'half' : ''}`}
                    onClick={() => cycle(r.id)}
                  >
                    {m.regions.length === 1 ? m.name : r.name}
                    {role === 'helper' && ' (helper)'}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset className="field">
        <legend className="field-label">Measured in</legend>
        <div className="chip-row">
          <button type="button" className={`chip ${unit === 'reps' ? 'on' : ''}`} onClick={() => setUnit('reps')}>
            Reps
          </button>
          <button type="button" className={`chip ${unit === 'seconds' ? 'on' : ''}`} onClick={() => setUnit('seconds')}>
            Seconds (holds)
          </button>
        </div>
      </fieldset>

      <div className="field">
        <span className="field-label">Rest between sets</span>
        <Stepper label="Rest" unit="sec" value={restSec} step={15} min={15} onChange={setRestSec} />
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="primary-btn block">
        {addToWorkout ? 'Create and add to workout' : 'Create exercise'}
      </button>
    </form>
  )
}
