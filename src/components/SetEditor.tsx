import { useState } from 'react'
import { SECONDS_STEP, WEIGHT_STEP_KG, type Exercise } from '../data/exercises'
import { formatKg, formatSet } from '../lib/format'
import type { SetValues } from '../lib/suggest'
import { Stepper } from './Stepper'

interface Props {
  exercise: Exercise
  initial: SetValues
  mode: 'next' | 'edit'
  onSubmit: (values: SetValues) => void
  onDelete?: () => void
  onCancel?: () => void
}

export function SetEditor({ exercise, initial, mode, onSubmit, onDelete, onCancel }: Props) {
  const [values, setValues] = useState(initial)
  const timed = exercise.unit === 'seconds'
  const bodyweight = exercise.equipment === 'bodyweight'

  return (
    <div className={`set-editor set-editor-${mode}`}>
      <div className="steppers">
        <Stepper
          label={bodyweight ? 'Added weight' : 'Weight'}
          unit={bodyweight ? 'kg added' : 'kg'}
          value={values.weight}
          step={WEIGHT_STEP_KG}
          display={formatKg}
          onChange={(weight) => setValues((v) => ({ ...v, weight }))}
        />
        <Stepper
          label={timed ? 'Seconds' : 'Reps'}
          unit={timed ? 'sec' : 'reps'}
          value={values.reps}
          step={timed ? SECONDS_STEP : 1}
          min={timed ? 5 : 1}
          onChange={(reps) => setValues((v) => ({ ...v, reps }))}
        />
      </div>

      <div className="set-editor-actions">
        <button
          type="button"
          className={`chip warmup-toggle ${values.warmup ? 'on' : ''}`}
          aria-pressed={values.warmup}
          onClick={() => setValues((v) => ({ ...v, warmup: !v.warmup }))}
        >
          Warm-up
        </button>
        {mode === 'edit' && onDelete && (
          <button type="button" className="text-btn danger" onClick={onDelete}>
            Delete
          </button>
        )}
        {mode === 'edit' && onCancel && (
          <button type="button" className="text-btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>

      <button type="button" className={mode === 'next' ? 'log-btn' : 'save-btn'} onClick={() => onSubmit(values)}>
        {mode === 'next' ? 'Log' : 'Save'} <span className="num">{formatSet(exercise, values.weight, values.reps)}</span>
        {values.warmup && <span className="log-btn-tag">warm-up</span>}
      </button>
    </div>
  )
}
