import { useState } from 'react'
import { useElementWidth } from '../hooks/useElementWidth'
import { niceTicks } from '../lib/weight'

export interface Column {
  label: string
  value: number
  /** Current period: drawn in the data hue, the rest recede. */
  current?: boolean
}

const HEIGHT = 180
const PAD = { left: 36, right: 6, top: 10, bottom: 24 }

/** Columns from one baseline, ≤ 24 px wide, with a tap readout. */
export function ColumnChart({ data, format, unit }: { data: Column[]; format: (v: number) => string; unit: string }) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.value))
  const { hi, ticks } = niceTicks(0, max, 3)
  const plotW = Math.max(1, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const band = plotW / data.length
  const barW = Math.min(24, band * 0.6)
  const y = (v: number) => PAD.top + (1 - v / hi) * plotH
  const shown = active ?? data.findIndex((d) => d.current)
  const a = shown >= 0 ? data[shown] : undefined

  return (
    <div className="column-chart" ref={ref}>
      <p className="chart-readout" aria-live="polite">
        {a && (
          <>
            <span className="chart-readout-day">{a.label}</span>
            <span>
              <span className="num chart-readout-value">{format(a.value)}</span> {unit}
            </span>
          </>
        )}
      </p>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`${unit} per week: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}`}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="chart-grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
              <text className="chart-axis" x={PAD.left - 8} y={y(t)} dy="0.35em" textAnchor="end">
                {format(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = PAD.left + band * i + (band - barW) / 2
            const h = Math.max(0, y(0) - y(d.value))
            const r = Math.min(4, h, barW / 2)
            return (
              <g key={d.label + i}>
                {h > 0 && (
                  <path
                    className={`col ${d.current ? 'current' : ''} ${i === shown ? 'active' : ''}`}
                    d={`M${x} ${y(0)} V${y(d.value) + r} Q${x} ${y(d.value)} ${x + r} ${y(d.value)} H${x + barW - r} Q${x + barW} ${y(d.value)} ${x + barW} ${y(d.value) + r} V${y(0)} Z`}
                  />
                )}
                <text className="chart-axis" x={x + barW / 2} y={HEIGHT - 6} textAnchor="middle">
                  {d.label}
                </text>
                <rect
                  className="col-hit"
                  x={PAD.left + band * i}
                  y={PAD.top}
                  width={band}
                  height={plotH + PAD.bottom}
                  onPointerDown={() => setActive(i)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                />
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
