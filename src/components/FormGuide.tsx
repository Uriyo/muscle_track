import { useId, useState } from 'react'
import { DEMOS, hasDemo } from '../data/demos'
import type { Exercise } from '../data/exercises'
import { REGION_BY_ID } from '../data/muscles'
import { FormDemo } from './FormDemo'

/** The demonstration, what the highlight means, and the cues. */
export function FormPanel({ exercise, id }: { exercise: Exercise; id?: string }) {
  const demo = DEMOS[exercise.id]
  if (!demo) return null
  const working = exercise.primary.map((r) => REGION_BY_ID.get(r)?.name).join(', ')
  return (
    <div className="form-panel" id={id}>
      <FormDemo demo={demo} regions={exercise.primary} name={exercise.name} />
      <p className="form-legend">
        <span className="form-swatch" aria-hidden="true" />
        Working: {working}
      </p>
      <ul className="form-cues">
        {demo.cues.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>
  )
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg className={`form-chevron${open ? ' open' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

/** "How to do it" dropdown for an exercise card. Built-in exercises only. */
export function FormGuide({ exercise, defaultOpen = false }: { exercise: Exercise; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  if (!hasDemo(exercise.id)) return null
  return (
    <div className="form-guide">
      <button type="button" className="form-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        How to do it
        <Chevron open={open} />
      </button>
      {open && <FormPanel exercise={exercise} id={id} />}
    </div>
  )
}
