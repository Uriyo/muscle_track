import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useElementWidth } from '../hooks/useElementWidth'
import { formatKg } from '../lib/format'
import { formatDay } from '../lib/time'
import { niceTicks } from '../lib/weight'

export interface ChartPoint {
  ts: number
  /** The dot: a daily weigh-in, or a session's best set. */
  kg: number
  /** The line: 7-day average, or best so far. */
  avg: number
}

interface Labels {
  unit: string
  dot: string
  line: string
  /** Short line name for the readout row. */
  lineShort: string
}

const WEIGHT_LABELS: Labels = { unit: 'kg', dot: 'Daily weigh-in', line: '7-day average', lineShort: 'avg' }

const HEIGHT = 210
const PAD = { left: 40, right: 14, top: 14, bottom: 26 }

/**
 * Daily weigh-ins as grey dots (context) and the 7-day average as the line (the point).
 * Tap or drag to move the crosshair; the legend row turns into a readout for that day.
 * Arrow keys work when the chart has focus.
 */
export function WeightChart({ points, labels = WEIGHT_LABELS }: { points: ChartPoint[]; labels?: Labels }) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)

  const from = points[0].ts
  const to = points[points.length - 1].ts
  const values = points.flatMap((p) => [p.kg, p.avg])
  const { lo, hi, ticks } = niceTicks(Math.min(...values), Math.max(...values))

  const plotW = Math.max(1, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (ts: number) => PAD.left + (to === from ? plotW / 2 : ((ts - from) / (to - from)) * plotW)
  const y = (kg: number) => PAD.top + (1 - (kg - lo) / (hi - lo)) * plotH

  const dense = points.length > 60
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.ts).toFixed(1)} ${y(p.avg).toFixed(1)}`).join(' ')

  const nearest = (clientX: number, rect: DOMRect) => {
    const ts = from + ((clientX - rect.left - PAD.left) / plotW) * (to - from)
    let best = 0
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].ts - ts) < Math.abs(points[best].ts - ts)) best = i
    }
    return best
  }
  const onPointer = (e: PointerEvent<SVGSVGElement>) => setActive(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const cur = active ?? points.length - 1
    setActive(Math.max(0, Math.min(points.length - 1, cur + (e.key === 'ArrowLeft' ? -1 : 1))))
  }

  const xLabels = width > 0 ? [points[0], ...(width > 300 && points.length > 2 ? [points[Math.floor(points.length / 2)]] : []), points[points.length - 1]] : []
  const a = active !== null ? points[active] : null

  return (
    <div className="weight-chart" ref={ref}>
      <div className="chart-head" aria-live="polite">
        {a ? (
          <p className="chart-readout">
            <span className="chart-readout-day">{formatDay(a.ts)}</span>
            <span>
              <span className="dot-key" aria-hidden="true" /> <span className="num chart-readout-value">{formatKg(Math.round(a.kg * 10) / 10)}</span> {labels.unit}
            </span>
            <span>
              <span className="line-key" aria-hidden="true" /> <span className="num chart-readout-value">{a.avg.toFixed(1)}</span>{' '}
              {labels.lineShort}
            </span>
          </p>
        ) : (
          <ul className="chart-legend" aria-label="Legend">
            <li>
              <span className="dot-key" aria-hidden="true" />
              {labels.dot}
            </li>
            <li>
              <span className="line-key" aria-hidden="true" />
              {labels.line}
            </li>
          </ul>
        )}
      </div>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          tabIndex={0}
          role="img"
          aria-label={`${labels.line} from ${formatDay(from)} to ${formatDay(to)}. Use arrow keys to read each point.`}
          onPointerDown={onPointer}
          onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons ? onPointer(e) : undefined)}
          onKeyDown={onKey}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line className="chart-grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
              <text className="chart-axis" x={PAD.left - 8} y={y(t)} dy="0.35em" textAnchor="end">
                {formatKg(t)}
              </text>
            </g>
          ))}
          {xLabels.map((p, i) => (
            <text
              key={p.ts}
              className="chart-axis"
              x={x(p.ts)}
              y={HEIGHT - 6}
              textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}
            >
              {new Date(p.ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
            </text>
          ))}

          {a && <line className="chart-crosshair" x1={x(a.ts)} x2={x(a.ts)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />}

          {points.map((p, i) => (
            <circle
              key={p.ts}
              className={`chart-dot ${dense ? 'dense' : ''} ${i === active ? 'active' : ''}`}
              cx={x(p.ts)}
              cy={y(p.kg)}
              r={dense && i !== active ? 2.5 : 4}
            />
          ))}
          <path className="chart-line" d={line} />
          {a && <circle className="chart-avg-dot" cx={x(a.ts)} cy={y(a.avg)} r={4.5} />}
        </svg>
      )}
    </div>
  )
}
