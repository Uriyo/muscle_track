import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { DayCover } from '../components/Cover'
import { ExercisePicker } from '../components/ExercisePicker'
import { ExerciseThumb } from '../components/FormDemo'
import { Chevron } from '../components/FormGuide'
import { Sheet } from '../components/Sheet'
import { Stepper } from '../components/Stepper'
import { PLAN_TEMPLATES, TEMPLATE_DAYS, type PlanTemplate } from '../data/plans'
import { DAY_NAME_MAX, MAX_DAYS, NEW_ITEM_TARGET, dayLabel, formatTarget, type RoutineItem } from '../data/routines'
import { useActiveWorkout, useExerciseMap } from '../hooks/useData'
import { useToast } from '../hooks/useToast'
import { primeAudio } from '../lib/alerts'
import { addDay, applyTemplate, deleteDay, moveDay, renameDay, saveRoutine, useRoutines } from '../lib/routines'
import { startWorkout } from '../lib/workouts'

const totalSets = (items: RoutineItem[]) => items.reduce((n, i) => n + i.sets, 0)
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const dayMeta = (items: RoutineItem[]) => (items.length ? `${count(items.length, 'exercise')}, ${count(totalSets(items), 'set')}` : 'No exercises yet')

/** Library → Plan: your split. The days in the order they come round, each opening its editor. */
export function RoutineList() {
  const routines = useRoutines()
  const navigate = useNavigate()
  const toast = useToast()
  const [choosing, setChoosing] = useState(false)
  if (!routines) return null

  const add = async () => {
    const id = await addDay()
    navigate(`/routines/${id}`, { state: { naming: true } })
  }
  const move = (id: string, by: -1 | 1) => void moveDay(id, by)

  return (
    <>
      <p className="lib-note">
        Your split: the days you train, in the order they come round. Home starts the next one for you. Tap a day to change its exercises, sets
        and reps.
      </p>
      <ol className="plan-days">
        {routines.map((r, i) => (
          <li key={r.id} className="plan-day">
            <Link to={`/routines/${r.id}`} className="lib-row plan-day-link">
              <DayCover id={r.id} name={r.name} exerciseIds={r.items.map((it) => it.exerciseId)} />
              <span className="lib-text">
                <span className="lib-name">{r.name}</span>
                <span className="lib-meta">{dayMeta(r.items)}</span>
              </span>
            </Link>
            <span className="plan-day-move">
              <button type="button" className="icon-btn small" aria-label={`Move ${r.name} earlier`} disabled={i === 0} onClick={() => move(r.id, -1)}>
                <Arrow up />
              </button>
              <button
                type="button"
                className="icon-btn small"
                aria-label={`Move ${r.name} later`}
                disabled={i === routines.length - 1}
                onClick={() => move(r.id, 1)}
              >
                <Arrow />
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div className="plan-actions">
        <button type="button" className="secondary-btn" disabled={routines.length >= MAX_DAYS} onClick={() => void add()}>
          Add a day
        </button>
        <button type="button" className="secondary-btn" onClick={() => setChoosing(true)}>
          Use a template
        </button>
      </div>
      {routines.length >= MAX_DAYS && <p className="sheet-footnote">A plan can have up to {MAX_DAYS} days.</p>}
      {choosing && (
        <TemplateSheet
          current={routines.length}
          onClose={() => setChoosing(false)}
          onApplied={(t) => {
            setChoosing(false)
            toast({ text: `Your split is now ${t.name}` })
          }}
        />
      )}
    </>
  )
}

function Arrow({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="plan-arrow">
      <path d={up ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'} />
    </svg>
  )
}

/** Ready-made splits. Picking one replaces your days (after you confirm); logged workouts stay. */
function TemplateSheet({ current, onClose, onApplied }: { current: number; onClose: () => void; onApplied: (t: PlanTemplate) => void }) {
  const choose = async (t: PlanTemplate) => {
    const ok = window.confirm(
      `Switch to ${t.name}? Your ${current} ${current === 1 ? 'day is' : 'days are'} replaced by ${t.days.length === 1 ? 'one empty day' : `these ${t.days.length}`}. Workouts you've logged stay in your history.`,
    )
    if (!ok) return
    await applyTemplate(t)
    onApplied(t)
  }
  return (
    <Sheet label="Choose a split" onClose={onClose} className="form-sheet template-sheet">
      <h2 className="sheet-title">Choose a split</h2>
      <p className="sheet-footnote">You can change any day afterwards: rename it, swap exercises, add or remove days.</p>
      <ul className="template-list">
        {PLAN_TEMPLATES.map((t) => (
          <li key={t.id}>
            <button type="button" className="template-row" onClick={() => void choose(t)}>
              <span className="template-covers" aria-hidden="true">
                {t.days.slice(0, 5).map((d) => (
                  <DayCover key={d.id} id={d.id} name={d.name} exerciseIds={d.items.map((i) => i.exerciseId)} />
                ))}
              </span>
              <span className="template-name">{t.name}</span>
              <span className="template-blurb">{t.blurb}</span>
              {t.days.length > 1 && t.days.map((d) => d.name).join(', ') !== t.name && (
                <span className="template-days">{t.days.map((d) => d.name).join(', ')}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

/** One day's plan. Every change saves straight away. */
export function RoutineEditor() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const naming = !!(useLocation().state as { naming?: boolean } | null)?.naming
  const routines = useRoutines()
  const exercises = useExerciseMap()
  const active = useActiveWorkout()
  const [openId, setOpenId] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [renaming, setRenaming] = useState(naming)

  if (!routines || active === undefined) return null
  const routine = routines.find((r) => r.id === id)
  if (!routine) return <Navigate to="/library?tab=routines" replace />
  const items = routine.items
  const original = TEMPLATE_DAYS.get(id)
  const changed = !!original && JSON.stringify(original.items) !== JSON.stringify(items)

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
    if (!original || !window.confirm(`Put back the original exercises for ${dayLabel(routine.name)}? Your changes to its exercises are undone.`)) return
    setOpenId(null)
    await saveRoutine(id, original.items.map((i) => ({ ...i })))
  }
  const removeDay = async () => {
    if (!window.confirm(`Delete ${dayLabel(routine.name)} from your plan? Workouts you've logged on it stay in your history.`)) return
    await deleteDay(id)
    navigate('/library?tab=routines', { replace: true })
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
        Plan
      </Link>
      <header className="routine-head">
        <DayCover id={id} name={routine.name} exerciseIds={items.map((i) => i.exerciseId)} size="md" />
        {renaming ? (
          <DayName
            initial={routine.name}
            fresh={naming}
            onDone={async (name) => {
              // Saved first, so the old name doesn't flash back.
              if (name !== null) await renameDay(id, name)
              setRenaming(false)
            }}
          />
        ) : (
          <div className="routine-title">
            <h1 className="screen-title">{routine.name}</h1>
            <p className="screen-sub">
              {dayMeta(items)}
              <button type="button" className="link-btn rename-btn" onClick={() => setRenaming(true)}>
                Rename
              </button>
            </p>
          </div>
        )}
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
                {ex ? <ExerciseThumb exercise={ex} size={40} /> : <span />}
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
      {items.length === 0 && <p className="empty">No exercises in this day yet. Add the ones you'll do, in order.</p>}

      <div className="routine-foot">
        <button type="button" className="secondary-btn block" onClick={() => setPicking(true)}>
          Add exercise
        </button>
        {!active && items.length > 0 && (
          <button type="button" className="primary-btn block" onClick={() => void start()}>
            Start {dayLabel(routine.name)}
          </button>
        )}
        {changed && (
          <button type="button" className="text-btn" onClick={() => void reset()}>
            Put back the original exercises
          </button>
        )}
        {routines.length > 1 && (
          <button type="button" className="text-btn danger" onClick={() => void removeDay()}>
            Delete this day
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

/** The day's name, edited in place. Enter or Save keeps it; Escape or Cancel leaves it as it was. */
function DayName({ initial, fresh, onDone }: { initial: string; fresh: boolean; onDone: (name: string | null) => void | Promise<void> }) {
  const [name, setName] = useState(initial)
  const ok = name.trim().length > 0
  return (
    <form
      className="day-name"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) void onDone(name)
      }}
    >
      <label className="sheet-field">
        <span>{fresh ? 'Name your new day' : 'Day name'}</span>
        <input
          className="text-input"
          value={name}
          maxLength={DAY_NAME_MAX}
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- the field is what the user just asked to edit
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          placeholder="e.g. Chest & triceps"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && void onDone(null)}
        />
      </label>
      <div className="day-name-actions">
        <button type="submit" className="primary-btn small" disabled={!ok}>
          Save
        </button>
        <button type="button" className="text-btn" onClick={() => void onDone(null)}>
          Cancel
        </button>
      </div>
    </form>
  )
}
