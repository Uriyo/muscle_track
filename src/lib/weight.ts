// Body-weight maths. All pure, so it's unit-tested.

const DAY_MS = 24 * 60 * 60 * 1000

export interface DayWeight {
  day: string
  kg: number
}

/** Local calendar day for a timestamp, as YYYY-MM-DD. */
export function dayKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Local midnight of a YYYY-MM-DD day. */
export function dayStart(day: string): number {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

/** Whole days from `a` to `b` (safe across daylight-saving changes). */
export function daysBetween(a: string, b: string): number {
  return Math.round((dayStart(b) - dayStart(a)) / DAY_MS)
}

/**
 * Average of the weigh-ins in the `windowDays` days ending on each entry's day.
 * `entries` must be sorted by day, oldest first.
 */
export function rollingAverage(entries: DayWeight[], windowDays = 7): number[] {
  return entries.map((e, i) => {
    let sum = 0
    let n = 0
    for (let j = i; j >= 0 && daysBetween(entries[j].day, e.day) < windowDays; j--) {
      sum += entries[j].kg
      n++
    }
    return sum / n
  })
}

/**
 * Least-squares slope in kg per week. Null until the entries span at least a week,
 * because day-to-day water swings make shorter trends meaningless.
 */
export function trendPerWeek(entries: DayWeight[]): number | null {
  if (entries.length < 2) return null
  const first = entries[0].day
  const xs = entries.map((e) => daysBetween(first, e.day))
  if (xs[xs.length - 1] < 7) return null
  const n = entries.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = entries.reduce((a, e) => a + e.kg, 0) / n
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (entries[i].kg - my)
    den += (xs[i] - mx) ** 2
  }
  return den === 0 ? null : (num / den) * 7
}

/** Round axis ticks covering [min, max], at most `maxTicks` + 1 lines. */
export function niceTicks(min: number, max: number, maxTicks = 4): { lo: number; hi: number; ticks: number[] } {
  if (min === max) {
    min -= 0.5
    max += 0.5
  }
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]
  const step = steps.find((s) => Math.ceil(max / s) - Math.floor(min / s) <= maxTicks) ?? 100
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 10) / 10)
  return { lo, hi, ticks }
}

export type WeightRange = '1M' | '3M' | '1Y' | 'All'

export const RANGE_DAYS: Record<WeightRange, number> = { '1M': 30, '3M': 91, '1Y': 365, All: Infinity }

/** "−0.4", "+1.2", "0.0" */
export function formatDelta(kg: number): string {
  const v = Math.round(kg * 10) / 10
  if (v === 0) return '0.0'
  return `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`
}
