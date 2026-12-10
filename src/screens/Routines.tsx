import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { Cover, coverFor } from '../components/Cover'
import { ExercisePicker } from '../components/ExercisePicker'
import { Chevron } from '../components/FormGuide'
import { Stepper } from '../components/Stepper'
import { NEW_ITEM_TARGET, formatTarget, isRoutineId, type RoutineItem } from '../data/routines'
import { useActiveWorkout, useExerciseMap } from '../hooks/useData'
import { primeAudio } from '../lib/alerts'
import { resetRoutine, saveRoutine, useRoutines } from '../lib/routines'
import { startWorkout } from '../lib/workouts'

const totalSets = (items: RoutineItem[]) => items.reduce((n, i) => n + i.sets, 0)

/** Library → Routines: your four days, each opening its editor. */
export function RoutineList() {
  const routines = useRoutines()
  if (!routines) return null
  return (
    <>
      <p className="lib-note">Your training days, in the order they come round. Tap one to add, remove or reorder exercises and set your own sets and reps.</p>
      <ul className="lib-list">
        {routines.map((r) => (
          <li key={r.id}>
            <Link to={`/routines/${r.id}`} className="lib-row">
              <Cover kind={coverFor(r.id)} />
              <span className="lib-text">
                <span className="lib-name">{r.name} day</span>
                <span className="lib-meta">
                  {r.items.length} exercises, {totalSets(r.items)} sets{r.edited ? ', edited by you' : ''}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

/** One day's plan. Every change saves straight away. */
export function RoutineEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const routines = useRoutines()
  const exercises = useExerciseMap()
  const active = useActiveWorkout()
  const [openId, setOpenId] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)

  if (!isRoutineId(id)) return <Navigate to="/library?tab=routines" replace />
  if (!routines || active === undefined) return null
  const routine = routines.find((r) => r.id === id)!
  const items = routine.items

  const save = (next: RoutineItem[]) => void saveRoutine(id, next)
  const update = (i: number, patch: Partial<RoutineItem>) => save(items.map((it, j) => (j === i ? { ...it, ...patch } : it)))
  const move = (i: number, by: -1 | 1) => {
    const next = [...items]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    save(next)
  }
  const remove = (i: number) => {
    setOpenId(null)
    save(items.filter((_, j) => j !== i))
  }
  const add = (exerciseId: string) => {
    const unit = exercises.get(exerciseId)?.unit ?? 'reps'
    save([...items, { exerciseId, ...NEW_ITEM_TARGET[unit] }])
    setOpenId(exerciseId)
  }
  const reset = async () => {
    if (!window.confirm(`Reset your ${routine.name} day to the starter plan? Your changes to this day will be removed.`)) return
    setOpenId(null)
    await resetRoutine(id)
  }
  const start = async () => {
    primeAudio()
    await startWorkout(id)
    navigate('/workout')
  }

  return (
    <div className="screen-pad routine-edit">
      <div className="screen-glow" style={{ ['--glow' as string]: '#24456b' }} />
      <Link to="/library?tab=routines" className="back-link">
        Routines
      </Link>
      <header className="routine-head">
        <Cover kind={coverFor(id)} size="md" />
        <div>
          <h1 className="screen-title">{routine.name} day</h1>
          <p className="screen-sub">
            {items.length} exercises, {totalSets(items)} sets{routine.edited ? ', edited by you' : ', starter plan'}
          </p>
        </div>
      </header>

      {/* Numbered: this is the order you'll do them in. */}
      <ol className="routine-items">
        {items.map((it, i) => {
          const ex = exercises.get(it.exerciseId)
          const alt = it.alt ? exercises.get(it.alt) : undefined
          const unit = ex?.unit ?? 'reps'
          const open = openId === it.exerciseId
          const panelId = `routine-item-${it.exerciseId}`
          return (
            <li key={it.exerciseId} className={`routine-item${open ? ' open' : ''}`}>
              <button
                type="button"
                className="routine-item-main"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenId(open ? null : it.exerciseId)}
              >
                <span className="routine-item-num num">{i + 1}</span>
                <span className="routine-item-text">
                  <span className="routine-item-name">{ex?.name ?? 'Deleted exercise'}</span>
                  <span className="routine-item-meta">
                    <span className="num">{formatTarget(it, unit)}</span>
                    {alt && <>, or {alt.name}</>}
                  </span>
                </span>
                <Chevron open={open} />
              </button>
              {open && (
                <div className="routine-item-edit" id={panelId}>
                  <div className="routine-steppers">
                    <div className="routine-field">
                      <span>Sets</span>
                      <Stepper label="sets" unit="" value={it.sets} step={1} min={1} onChange={(v) => update(i, { sets: Math.min(10, v) })} />
                    </div>
                    <div className="routine-field">
                      <span>{unit === 'seconds' ? 'Seconds, from' : 'Reps, from'}</span>
                      <Stepper
                        label={unit === 'seconds' ? 'seconds from' : 'reps from'}
                        unit=""
                        value={it.reps[0]}
                        step={unit === 'seconds' ? 5 : 1}
                        min={1}
                        onChange={(v) => update(i, { reps: [v, Math.max(v, it.reps[1])] })}
                      />
                    </div>
                    <div className="routine-field">
                      <span>to</span>
                      <Stepper
                        label={unit === 'seconds' ? 'seconds to' : 'reps to'}
                        unit=""
                        value={it.reps[1]}
                        step={unit === 'seconds' ? 5 : 1}
                        min={1}
                        onChange={(v) => update(i, { reps: [Math.min(it.reps[0], v), v] })}
                      />
                    </div>
                  </div>
                  <div className="routine-item-actions">
                    <button type="button" className="text-btn" disabled={i === 0} onClick={() => move(i, -1)}>
                      Move up
                    </button>
                    <button type="button" className="text-btn" disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                      Move down
                    </button>
                    <button type="button" className="text-btn danger" onClick={() => remove(i)}>
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {items.length === 0 && <p className="empty">No exercises in this day. Add some to plan it.</p>}

      <div className="routine-foot">
        <button type="button" className="secondary-btn block" onClick={() => setPicking(true)}>
          Add exercise
        </button>
        {!active && items.length > 0 && (
          <button type="button" className="primary-btn block" onClick={() => void start()}>
            Start {routine.name} day
          </button>
        )}
        {routine.edited && (
          <button type="button" className="text-btn" onClick={() => void reset()}>
            Reset to the starter plan
          </button>
        )}
      </div>

      {picking && (
        <ExercisePicker
          excludeIds={items.map((i) => i.exerciseId)}
          onClose={() => setPicking(false)}
          onPick={(exerciseId) => {
            add(exerciseId)
            setPicking(false)
          }}
        />
      )}
    </div>
  )
}
