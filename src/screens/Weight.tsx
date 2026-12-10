import { useState } from 'react'
import { Stepper } from '../components/Stepper'
import { WeightChart, type ChartPoint } from '../components/WeightChart'
import { WeightLogger } from '../components/WeightLogger'
import type { WeightEntry } from '../db'
import { useNow } from '../hooks/useData'
import { formatKg } from '../lib/format'
import { formatDay } from '../lib/time'
import {
  RANGE_DAYS,
  dayKey,
  dayStart,
  daysBetween,
  formatDelta,
  rollingAverage,
  trendPerWeek,
  type WeightRange,
} from '../lib/weight'
import { deleteWeight, saveWeight, useWeights } from '../lib/weightLog'

const RANGES: WeightRange[] = ['1M', '3M', '1Y', 'All']
const RANGE_TEXT: Record<WeightRange, string> = {
  '1M': 'the last month',
  '3M': 'the last 3 months',
  '1Y': 'the last year',
  All: 'all time',
}

export function Weight() {
  const entries = useWeights()
  const now = useNow(60_000)
  const [range, setRange] = useState<WeightRange>('3M')

  if (!entries) return null

  const today = dayKey(now)
  const avgs = rollingAverage(entries)
  const latest = entries.at(-1)
  const latestAvg = avgs.at(-1)

  const inRange = entries
    .map((e, i) => ({ e, avg: avgs[i] }))
    .filter(({ e }) => daysBetween(e.day, today) < RANGE_DAYS[range])
  const points: ChartPoint[] = inRange.map(({ e, avg }) => ({ ts: dayStart(e.day), kg: e.kg, avg }))
  const trend = trendPerWeek(inRange.map(({ e }) => e))
  const change = points.length >= 2 ? points[points.length - 1].avg - points[0].avg : null

  return (
    <div className="screen-pad weight-screen">
      <h1 className="screen-title">Weight</h1>

      {latest ? (
        <div className="weight-hero">
          <p className="weight-hero-value">
            <span className="num">{formatKg(latest.kg)}</span>
            <span className="weight-hero-unit">kg</span>
          </p>
          <p className="weight-hero-meta">
            {latest.day === today ? 'Today' : formatDay(dayStart(latest.day))}
            {latestAvg !== undefined && entries.length > 1 && (
              <>
                . 7-day average <span className="num">{latestAvg.toFixed(1)}</span> kg
              </>
            )}
          </p>
        </div>
      ) : (
        <p className="weight-empty">Weigh yourself first thing in the morning, before eating, for numbers you can compare.</p>
      )}

      <WeightLogger key={entries.length} entries={entries} withDate />

      {entries.length > 0 && (
        <>
          <div className="segmented four" role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
                {r}
              </button>
            ))}
          </div>

          <section className="panel weight-panel" aria-label={`Weight over ${RANGE_TEXT[range]}`}>
            {points.length >= 2 ? (
              <>
                <WeightChart points={points} />
                <dl className="weight-stats">
                  <div>
                    <dt>Change</dt>
                    <dd>
                      <span className="num">{change === null ? '–' : formatDelta(change)}</span> kg
                    </dd>
                  </div>
                  <div>
                    <dt>Per week</dt>
                    <dd>
                      {trend === null ? (
                        <span className="weight-stats-note">Needs a week of data</span>
                      ) : (
                        <>
                          <span className="num">{formatDelta(trend)}</span> kg
                        </>
                      )}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="weight-empty">Log a few more days to see your trend over {RANGE_TEXT[range]}.</p>
            )}
          </section>

          <h2 className="group-title">History</h2>
          <WeightHistory entries={entries} />
        </>
      )}
    </div>
  )
}

/** Newest first, with the change from the previous weigh-in. Tap a row to fix or delete it. */
function WeightHistory({ entries }: { entries: WeightEntry[] }) {
  const [editing, setEditing] = useState<number | null>(null)
  const rows = entries.map((e, i) => ({ e, prev: entries[i - 1] })).reverse()

  return (
    <ul className="panel list weight-history">
      {rows.map(({ e, prev }) =>
        editing === e.id ? (
          <li key={e.id} className="weight-edit">
            <span className="weight-row-day">{formatDay(dayStart(e.day))}</span>
            <EditWeight
              entry={e}
              onDone={() => setEditing(null)}
            />
          </li>
        ) : (
          <li key={e.id}>
            <button type="button" className="weight-row" onClick={() => setEditing(e.id)}>
              <span className="weight-row-day">{formatDay(dayStart(e.day))}</span>
              <span className="weight-row-kg num">{formatKg(e.kg)} kg</span>
              <span className="weight-row-delta num">{prev ? formatDelta(e.kg - prev.kg) : ''}</span>
            </button>
          </li>
        ),
      )}
    </ul>
  )
}

function EditWeight({ entry, onDone }: { entry: WeightEntry; onDone: () => void }) {
  const [kg, setKg] = useState(entry.kg)
  return (
    <div className="weight-edit-body">
      <Stepper label="Body weight" unit="kg" value={kg} step={0.1} min={20} display={(v) => v.toFixed(1)} onChange={setKg} />
      <div className="set-editor-actions">
        <button
          type="button"
          className="save-btn"
          onClick={async () => {
            await saveWeight(entry.day, Math.round(kg * 10) / 10)
            onDone()
          }}
        >
          Save
        </button>
        <button
          type="button"
          className="text-btn danger"
          onClick={async () => {
            await deleteWeight(entry.id)
            onDone()
          }}
        >
          Delete
        </button>
        <button type="button" className="text-btn" onClick={onDone}>
          Cancel
        </button>
      </div>
    </div>
  )
}
