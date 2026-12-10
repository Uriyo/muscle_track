import { useState } from 'react'

interface Props {
  label: string
  unit: string
  value: number
  step: number
  min?: number
  display?: (v: number) => string
  onChange: (v: number) => void
}

/** − value + with a tap-to-type fallback for big jumps. */
export function Stepper({ label, unit, value, step, min = 0, display = String, onChange }: Props) {
  const [typing, setTyping] = useState(false)
  const clamp = (v: number) => Math.max(min, Math.round(v * 100) / 100)

  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" className="stepper-btn" aria-label={`Less ${label}`} onClick={() => onChange(clamp(value - step))}>
        −
      </button>
      {typing ? (
        <input
          className="stepper-input"
          type="number"
          inputMode="decimal"
          step="any"
          aria-label={label}
          autoFocus
          defaultValue={value}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => {
            const v = parseFloat(e.currentTarget.value)
            if (!Number.isNaN(v)) onChange(clamp(v))
            setTyping(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      ) : (
        <button type="button" className="stepper-value" aria-label={`${label}: ${value}. Tap to type`} onClick={() => setTyping(true)}>
          <span className="num">{display(value)}</span>
          <span className="stepper-unit">{unit}</span>
        </button>
      )}
      <button type="button" className="stepper-btn" aria-label={`More ${label}`} onClick={() => onChange(clamp(value + step))}>
        +
      </button>
    </div>
  )
}
