import { useState } from 'react'
import { MUSCLES, WEEKLY_TARGET, volumeStatus, type MuscleId } from '../data/muscles'
import { formatSetCount } from '../lib/format'
import type { MuscleTotals, RegionTotals } from '../lib/volume'

const STATUS_TEXT = {
  zero: 'Not trained',
  low: 'Under target',
  good: 'On target',
  high: 'Over target',
} as const

/** Full list with target bars; tap a muscle to see its parts. */
export function MuscleBars({ totals, regions }: { totals: MuscleTotals; regions: RegionTotals }) {
  const [open, setOpen] = useState<MuscleId | null>(null)
  const scale = Math.max(WEEKLY_TARGET.max + 5, ...Object.values(totals))
  const pct = (n: number) => `${(n / scale) * 100}%`

  return (
    <ul className="muscle-bars">
      {MUSCLES.map((m) => {
        const n = totals[m.id]
        const status = volumeStatus(n)
        const isOpen = open === m.id
        return (
          <li key={m.id} className={`muscle-bar status-${status}`}>
            <button
              type="button"
              className="muscle-bar-head"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : m.id)}
            >
              <span className="muscle-bar-name">{m.name}</span>
              <span className="muscle-bar-status">{STATUS_TEXT[status]}</span>
              <span className="muscle-bar-count num">{formatSetCount(n)}</span>
            </button>
            <div className="bar-track" aria-hidden="true">
              <div className="bar-target" style={{ left: pct(WEEKLY_TARGET.min), width: pct(WEEKLY_TARGET.max - WEEKLY_TARGET.min) }} />
              <div className="bar-fill" style={{ width: pct(n) }} />
            </div>
            {isOpen && (
              <ul className="region-list">
                {m.regions.map((r) => {
                  const rn = regions[r.id] ?? 0
                  return (
                    <li key={r.id} className={rn === 0 ? 'region-zero' : ''}>
                      <span className="region-name">{r.name}</span>
                      <span className="region-hint">{r.hint}</span>
                      <span className="region-count num">{formatSetCount(rn)}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}
