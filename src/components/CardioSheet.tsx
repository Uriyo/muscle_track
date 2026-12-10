import { useState } from 'react'
import type { CardioType } from '../db'
import { useToast } from '../hooks/useToast'
import { GROUP_NAME, type CardioGroup } from '../data/cardio'
import { CARDIO_NAME, CARDIO_TYPES, formatMinutes, logCardio } from '../lib/cardio'
import { Sheet } from './Sheet'
import { Stepper } from './Stepper'

const DAY = 24 * 3600_000

const ALL: CardioGroup[] = ['cardio', 'sport', 'yoga']

/**
 * Log cardio, a sport or a yoga session. `groups` limits the choices (the Yoga section only offers yoga).
 * Inside a workout it's attached to it (a treadmill finisher, a stretch at the end).
 */
export function CardioSheet({ workoutUid, groups = ALL, onClose }: { workoutUid?: string; groups?: CardioGroup[]; onClose: () => void }) {
  const toast = useToast()
  const [type, setType] = useState<CardioType>(() => CARDIO_TYPES.find((t) => t.group === groups[0])!.id)
  const [minutes, setMinutes] = useState(20)
  const [km, setKm] = useState(0)
  const [when, setWhen] = useState<'today' | 'yesterday'>('today')
  const withDistance = CARDIO_TYPES.find((t) => t.id === type)!.distance

  const save = async () => {
    await logCardio({
      type,
      minutes,
      distanceKm: withDistance && km > 0 ? km : undefined,
      at: when === 'yesterday' ? Date.now() - DAY : Date.now() - minutes * 60_000,
      workoutUid,
    })
    toast({ text: `Logged ${formatMinutes(minutes)} of ${CARDIO_NAME[type].toLowerCase()}` })
    onClose()
  }

  return (
    <Sheet label={sheetTitle(groups)} onClose={onClose} className="form-sheet">
      <h2 className="sheet-title">{sheetTitle(groups)}</h2>
      {groups.map((group) => (
        <div key={group} className="chip-group">
          {groups.length > 1 && <p className="chip-group-title">{GROUP_NAME[group]}</p>}
          <div className="pills" role="group" aria-label={GROUP_NAME[group]}>
            {CARDIO_TYPES.filter((t) => t.group === group).map((t) => (
              <button key={t.id} type="button" className="pill" aria-pressed={type === t.id} onClick={() => setType(t.id)}>
                {t.name}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="sheet-fields">
        <div className="sheet-field">
          <span>Time</span>
          <Stepper label="Minutes" unit="min" value={minutes} step={5} min={1} onChange={(v) => setMinutes(Math.max(1, Math.min(600, v)))} />
        </div>
        {withDistance && (
          <div className="sheet-field">
            <span>Distance (optional)</span>
            <Stepper label="Distance" unit="km" value={km} step={0.5} min={0} display={(v) => (v ? String(v) : '–')} onChange={(v) => setKm(Math.min(500, v))} />
          </div>
        )}
      </div>
      {!workoutUid && (
        <div className="pills" role="group" aria-label="When">
          <button type="button" className="pill" aria-pressed={when === 'today'} onClick={() => setWhen('today')}>
            Today
          </button>
          <button type="button" className="pill" aria-pressed={when === 'yesterday'} onClick={() => setWhen('yesterday')}>
            Yesterday
          </button>
        </div>
      )}
      <button type="button" className="primary-btn block" onClick={() => void save()}>
        Save {formatMinutes(minutes)} of {CARDIO_NAME[type].toLowerCase()}
      </button>
    </Sheet>
  )
}

function sheetTitle(groups: CardioGroup[]): string {
  if (groups.length === 1 && groups[0] === 'yoga') return 'Log yoga'
  if (!groups.includes('yoga')) return 'Log cardio or a sport'
  return 'Log cardio, a sport or yoga'
}
