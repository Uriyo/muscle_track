const DAY = 24 * 60 * 60 * 1000

/** Monday 00:00 local time of the week containing `ts`. */
export function startOfWeek(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  const daysSinceMonday = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - daysSinceMonday)
  return d.getTime()
}

/** Start of the week `offset` weeks away from the week containing `ts`. */
export function shiftWeek(weekStart: number, offset: number): number {
  const d = new Date(weekStart)
  d.setDate(d.getDate() + offset * 7)
  return d.getTime()
}

export function endOfWeek(weekStart: number): number {
  return shiftWeek(weekStart, 1)
}

export function weekLabel(weekStart: number, now = Date.now()): string {
  const thisWeek = startOfWeek(now)
  if (weekStart === thisWeek) return 'This week'
  if (weekStart === shiftWeek(thisWeek, -1)) return 'Last week'
  const end = new Date(endOfWeek(weekStart) - DAY)
  const start = new Date(weekStart)
  const sameMonth = start.getMonth() === end.getMonth()
  const startText = start.toLocaleDateString(undefined, { day: 'numeric', month: sameMonth ? undefined : 'short' })
  const endText = end.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return `${startText}–${endText}`
}

export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h > 0 ? `${h} h ${m} min` : `${m} min`
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function formatDay(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}
