import { useState } from 'react'
import type { WeightEntry } from '../db'
import { tapFeedback } from '../lib/alerts'
import { dayKey } from '../lib/weight'
import { saveWeight } from '../lib/weightLog'
import { Stepper } from './Stepper'

interface Props {
  entries: WeightEntry[]
  /** Show a date field for logging a missed day. */
  withDate?: boolean
  onSaved?: () => void
}

const kg1 = (v: number) => v.toFixed(1)

/** Weight stepper pre-filled with your last weigh-in: usually one tap to save. */
export function WeightLogger({ entries, withDate = false, onSaved }: Props) {
  const [today] = useState(() => dayKey(Date.now()))
  const [day, setDay] = useState(today)
  const existing = entries.find((e) => e.day === day)
  const [kg, setKg] = useState(() => existing?.kg ?? entries.at(-1)?.kg ?? 70)

  const save = async () => {
    tapFeedback()
    await saveWeight(day, Math.round(kg * 10) / 10)
    onSaved?.()
  }

  return (
    <div className="weight-logger">
      <Stepper label="Body weight" unit="kg" value={kg} step={0.1} min={20} display={kg1} onChange={setKg} />
      {withDate && (
        <input
          className="date-input"
          type="date"
          aria-label="Day"
          value={day}
          max={today}
          onChange={(e) => {
            const d = e.target.value || today
            setDay(d)
            const onDay = entries.find((x) => x.day === d)
            if (onDay) setKg(onDay.kg)
          }}
        />
      )}
      <button type="button" className="log-btn weight-save" onClick={() => void save()}>
        {existing ? 'Update' : 'Save'}
      </button>
    </div>
  )
}
